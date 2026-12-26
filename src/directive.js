import { parseExpressionAt } from "acorn";
import { children } from "./syntax.js";
import { LINE_BREAK } from "./text.js";

const TRACE = "use trace";
// 'use trace: user.city, list.length'
const WATCH = /^use trace\s*:/;

// What a watched expression can have. These only read, so the program does the same. A call could do anything.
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

// Reads the 'use trace' of a function. Returns undefined if it has none, and if not:
//
//   watches   the expressions after the colon: { text, names, privateNames }, with the variables that each one reads
//   problem   why they cannot be watched
export function readDirective(node) {
  const texts = node.body.body.filter(({ directive }) => directive).map(({ expression }) => expression.value);
  const text = texts.find((candidate) => candidate === TRACE || WATCH.test(candidate));
  if (text === undefined) return undefined;
  if (text === TRACE) return { watches: [] };
  try {
    return { watches: parseWatches(text) };
  } catch (error) {
    return { watches: [], problem: error.message };
  }
}

function parseWatches(text) {
  const [start] = text.match(WATCH);
  return parseReading(text, start.length).map((expression) => ({
    text: text.slice(expression.start, expression.end),
    names: namesIn(expression, "Identifier"),
    privateNames: namesIn(expression, "PrivateIdentifier"),
  }));
}

// The expressions that start at a place of the text, separated by commas.
function parseReading(text, start) {
  // The code goes in one line.
  if (LINE_BREAK.test(text)) throw new Error("it has more than one line");
  // As a module, so that it cannot have `await` or `yield`.
  const tree = parseExpressionAt(text, start, {
    ecmaVersion: "latest",
    sourceType: "module",
    checkPrivateFields: false,
  });
  const rest = text.slice(tree.end).trim();
  if (rest) throw new Error(`it cannot read "${rest}"`);
  const expressions = tree.type === "SequenceExpression" ? tree.expressions : [tree];
  if (!expressions.every(onlyReads)) throw new Error("it can only have variables, properties and operators");
  return expressions;
}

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
