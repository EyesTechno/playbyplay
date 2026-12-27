import { parseExpressionAt } from "acorn";
import { children, walk } from "./syntax.js";
import { LINE_BREAK } from "./text.js";

const TRACE = /^use trace\b/;
const IF = /^\s+if\b/;
const COLON = /^\s*:/;

// What the expressions can have. These only read, so the program does the same. A call could do anything.
const READING = new Set([
  "BinaryExpression",
  "ChainExpression",
  "ConditionalExpression",
  "Identifier",
  "Literal",
  "LogicalExpression",
  "MemberExpression",
  "PrivateIdentifier",
  "TemplateElement",
  "TemplateLiteral",
  "ThisExpression",
  "UnaryExpression",
]);

// Reads the 'use trace' at the start of a function or a file, such as
// 'use trace if user.id === 3: user.city, list.length'.
// Returns undefined if there is none, and if not:
//
//   condition  the expression after `if`: { text, names, privateNames }, with the variables that it reads
//   watches    the ones after the colon
//   problem    why it cannot use them
export function readDirective({ body: statements }) {
  const texts = statements.filter(({ directive }) => directive).map(({ expression }) => expression.value);
  const text = texts.find((candidate) => TRACE.test(candidate));
  if (text === undefined) return undefined;
  try {
    return parseDirective(text);
  } catch (error) {
    return { watches: [], problem: error.message };
  }
}

// The 'use trace' that do nothing, because there is code before them. JavaScript takes them for texts without a use.
export function findLostDirectives(tree) {
  const lost = [];
  walk(tree, (node) => {
    const isText = node.type === "ExpressionStatement" && typeof node.expression.value === "string";
    if (isText && !node.directive && TRACE.test(node.expression.value)) lost.push(node);
  });
  return lost;
}

function parseDirective(text) {
  // The code goes in one line.
  if (LINE_BREAK.test(text)) throw new Error("it has more than one line");
  const reader = new Reader(text);
  reader.skip(TRACE);
  const [condition, ...others] = reader.skip(IF) ? reader.expressions() : [];
  if (others.length > 0) throw new Error("it can only have one condition");
  const watches = reader.skip(COLON) ? reader.expressions() : [];
  if (reader.rest.trim()) throw new Error(`it cannot read "${reader.rest.trim()}"`);
  return { condition, watches };
}

// Goes through a text from the start to the end.
class Reader {
  position = 0;

  constructor(text) {
    this.text = text;
  }

  get rest() {
    return this.text.slice(this.position);
  }

  // Returns if the pattern was there.
  skip(pattern) {
    const found = this.rest.match(pattern);
    if (found) this.position += found[0].length;
    return found !== null;
  }

  // The ones that are separated by commas.
  expressions() {
    // As a module, so that it cannot have `await` or `yield`.
    const options = { ecmaVersion: "latest", sourceType: "module", checkPrivateFields: false };
    const tree = parseExpressionAt(this.text, this.position, options);
    const expressions = tree.type === "SequenceExpression" ? tree.expressions : [tree];
    if (!expressions.every(onlyReads)) throw new Error("it can only have variables, properties and operators");
    this.position = tree.end;
    return expressions.map((expression) => describeExpression(expression, this.text));
  }
}

const describeExpression = (expression, text) => ({
  text: text.slice(expression.start, expression.end),
  names: namesIn(expression, "Identifier"),
  privateNames: namesIn(expression, "PrivateIdentifier"),
});

function onlyReads(node) {
  if (!READING.has(node.type) || node.operator === "delete") return false;
  // An arrow function in a class field cannot have it.
  if (node.name === "arguments") return false;
  return children(node).every(onlyReads);
}

// The names of one type in an expression, without the ones of its properties.
function namesIn(node, type) {
  if (node.type === type) return [node.name];
  const isPlainProperty = node.type === "MemberExpression" && !node.computed && node.property.type === "Identifier";
  const inside = isPlainProperty ? [node.object] : children(node);
  return inside.flatMap((child) => namesIn(child, type));
}
