import { parse } from "acorn";
import { Editor } from "./editor.js";
import { FunctionRewriter } from "./function-rewriter.js";
import { ENTER, findFrameName } from "./names.js";
import { children, contains, declaredNames, functionName, isFunction } from "./syntax.js";

export { ENTER };

const DIRECTIVE = "use trace";
const ANY_TYPE = ["module", "commonjs"];
const LINE_BREAK = /\r\n|[\n\r\u2028\u2029]/;

// Adds calls to the tracer to the functions that start with 'use trace'. See core.js for the result.
//
//   file         the name to show
//   addSite      the one of the tracer
//   original     the text to show, if the source was made from another one with the same lines
//   sourceTypes  the ways to read the file, in the order to try them: "module" or "commonjs"
//   all          trace all the functions, for tests
export function rewrite(source, { file, addSite, original = source, sourceTypes = ANY_TYPE, all = false }) {
  const tokens = [];
  const tree = parseAny(source, sourceTypes, tokens);
  const editor = new Editor(source, tokens);
  const lines = original.split(LINE_BREAK);
  const addFileSite = (site) => addSite({ file, lines, ...site });
  const problems = [];

  for (const { node, name, outsideNames, isInWith } of findFunctions(tree)) {
    if (!all && !hasDirective(node)) continue;
    if (isInWith || contains(node.body, "WithStatement")) {
      problems.push(`${file}:${node.loc.start.line}: cannot trace ${name}, because it uses "with"`);
      continue;
    }
    const frame = findFrameName(source);
    new FunctionRewriter(node, { editor, frame, addSite: addFileSite }).run(name, outsideNames);
  }
  return { code: editor.edits.length ? editor.apply() : undefined, problems };
}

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
