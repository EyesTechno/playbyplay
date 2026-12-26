import { parse } from "acorn";
import { Editor } from "./editor.js";
import { FunctionRewriter } from "./function-rewriter.js";
import { ENTER, findFrameName } from "./names.js";
import { makeSourceMap } from "./source-map.js";
import { children, contains, declaredNames, functionName, isFunction } from "./syntax.js";
import { LINE_BREAK } from "./text.js";

export { ENTER };

const DIRECTIVE = "use trace";
const ANY_TYPE = ["module", "commonjs"];

// Adds calls to the tracer to the functions that start with 'use trace'. See core.js for the result.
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
  const problems = [];

  for (const { node, name, outsideNames, isInWith } of findFunctions(tree)) {
    if (!all && !hasDirective(node)) continue;
    if (isInWith || contains(node.body, "WithStatement")) {
      problems.push(`${file}:${findPlace(node.loc.start).line}: cannot trace ${name}, because it uses "with"`);
      continue;
    }
    const frame = findFrameName(source);
    new FunctionRewriter(node, { editor, frame, enter, findPlace, addSite: addFileSite }).run(name, outsideNames);
  }
  if (editor.edits.length === 0) return { code: undefined, problems };
  if (start) editor.insert(startOfCode(tree), start);
  return { code: editor.apply(), problems, map: hasMap ? makeSourceMap(file, editor) : undefined };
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

const hasDirective = (node) => node.body.body.some(({ directive }) => directive === DIRECTIVE);

// All the functions with a block, with what they need to know about the code around them.
function* findFunctions(node, parent, around = { outsideNames: new Set(), className: undefined, isInWith: false }) {
  const inside = { ...around };
  if (node.type === "ClassDeclaration" || node.type === "ClassExpression") inside.className = node.id?.name ?? "class";
  if (node.type === "WithStatement") inside.isInWith = true;
  if (isFunction(node) && node.body.type === "BlockStatement") {
    yield { node, name: functionName(node, parent, around.className), ...around };
  }
  if (isFunction(node) || node.type === "Program") {
    inside.outsideNames = new Set([...around.outsideNames, ...declaredNames(node)]);
  }
  for (const child of children(node)) yield* findFunctions(child, node, inside);
}
