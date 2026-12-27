import { parse } from "acorn";
import { findLostDirectives, readDirective } from "./directive.js";
import { Editor } from "./editor.js";
import { FunctionRewriter } from "./function-rewriter.js";
import { ENTER, findFrameName } from "./names.js";
import { makeSourceMap } from "./source-map.js";
import {
  children,
  contains,
  declaredNames,
  functionName,
  isFunction,
  isShortArrow,
  NO_NAME,
  packageNames,
  privateFieldNames,
  privateNames,
  reassignedNames,
} from "./syntax.js";
import { LINE_BREAK } from "./text.js";

export { ENTER };

const ANY_TYPE = ["module", "commonjs"];

// Adds calls to the tracer to the functions that start with 'use trace', or to all if the file does.
// See core.js for the result.
//
//   file         the name to show
//   addSite      the one of the tracer
//   original     the text to show, if the source was made from another one
//   findPlace    where a { line, column } of the source is in the original, if they do not have the same lines. It
//                returns { line, isExact }, and isExact is false for code that is not in the original
//   sourceTypes  the ways to read the file, in the order to try them: "module" or "commonjs"
//   enter        the code of the function to call, if it is not the global one
//   start        code to add before the first statement of the file
//   hasMap       if the result needs a source map, as `map`
//   all          trace all the functions, for tests
export function rewrite(source, options) {
  const { file, addSite, original = source, findPlace = samePlace, sourceTypes = ANY_TYPE } = options;
  const { enter = ENTER, start = "", hasMap = false, all = false } = options;
  const tokens = [];
  const tree = parseAny(source, sourceTypes, tokens);
  const editor = new Editor(source, tokens);
  const lines = original.split(LINE_BREAK);
  const addFileSite = (site) => addSite({ file, text: lines[site.line - 1] ?? "", ...site });
  const placeOf = (node) => `${file}:${findPlace(node.loc.start).line}`;
  const problems = findMistakes(tree, placeOf);
  const isForAll = readDirective(tree) !== undefined;
  const aroundFile = { packageNames: packageNames(tree), reassignedNames: reassignedNames(tree) };

  for (const { node, name, isInWith, ...around } of findFunctions(tree)) {
    const ownDirective = isShortArrow(node) ? undefined : readDirective(node.body);
    // A short function without a name is often just a part of a line, such as the one in `list.map((item) => item.id)`.
    const isIncluded = all || (isForAll && !(isShortArrow(node) && name === NO_NAME));
    if (!ownDirective && !isIncluded) continue;
    const directive = ownDirective ?? { watches: [] };
    const place = placeOf(node);
    if (isInWith || contains(node.body, "WithStatement")) {
      problems.push(`${place}: cannot trace ${name}, because it uses "with"`);
      continue;
    }
    if (directive.problem) problems.push(`${place}: cannot read the 'use trace' of ${name}: ${directive.problem}`);
    const frame = findFrameName(source);
    const rewriter = new FunctionRewriter(node, { editor, frame, enter, findPlace, addSite: addFileSite });
    const { unreadable } = rewriter.run(name, { ...aroundFile, ...around, ...directive });
    for (const text of unreadable) problems.push(`${place}: cannot read ${text} in ${name}: it is not there`);
  }
  if (editor.edits.length === 0) return { code: undefined, problems };
  if (start) editor.insert(startOfCode(tree), start);
  return { code: editor.apply(), problems, map: hasMap ? makeSourceMap(file, editor) : undefined };
}

// What the person has to know about the directives that are not the ones of a function.
function findMistakes(tree, placeOf) {
  const reason = "this 'use trace' does nothing. It goes before all the code of a function or a file";
  const mistakes = findLostDirectives(tree).map((node) => `${placeOf(node)}: ${reason}`);
  const { condition, watches, problem } = readDirective(tree) ?? { watches: [] };
  if (condition || watches.length > 0 || problem) {
    mistakes.push(`${placeOf(tree.body[0])}: a file can only have 'use trace', without conditions or expressions`);
  }
  return mistakes;
}

const samePlace = ({ line }) => ({ line, isExact: true });

// Directives such as 'use client' only work before all the other code.
const startOfCode = (tree) => tree.body.find(({ directive }) => directive === undefined).start;

function parseAny(source, sourceTypes, tokens) {
  const problems = [];
  for (const sourceType of sourceTypes) {
    tokens.length = 0;
    try {
      return parse(source, {
        ecmaVersion: "latest",
        sourceType,
        locations: true,
        allowHashBang: true,
        onToken: tokens,
      });
    } catch (problem) {
      problems.push(problem);
    }
  }
  throw problems[0];
}

const OUTSIDE = {
  outsideNames: new Set(),
  privateNames: [],
  // Only the ones of the class whose object is `this`.
  privateFieldNames: [],
  className: undefined,
  isInWith: false,
};

// All the functions, with what they need to know about the code around them.
function* findFunctions(node, parent, around = OUTSIDE) {
  const inside = { ...around };
  if (node.type === "ClassDeclaration" || node.type === "ClassExpression") {
    inside.className = node.id?.name ?? "class";
    inside.privateNames = [...around.privateNames, ...privateNames(node)];
    inside.privateFieldNames = privateFieldNames(node);
  }
  if (node.type === "WithStatement") inside.isInWith = true;
  if (isFunction(node)) {
    yield { node, name: functionName(node, parent, around.className), ...around };
  }
  if (isFunction(node) || node.type === "Program") {
    inside.outsideNames = new Set([...around.outsideNames, ...declaredNames(node)]);
  }
  for (const child of children(node)) yield* findFunctions(child, node, inside);
}
