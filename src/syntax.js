// Questions about the syntax tree that acorn makes.

const FUNCTIONS = new Set(["FunctionDeclaration", "FunctionExpression", "ArrowFunctionExpression"]);
const IMPORTS = new Set(["ImportSpecifier", "ImportDefaultSpecifier", "ImportNamespaceSpecifier"]);

export const isFunction = (node) => FUNCTIONS.has(node.type);
const isNode = (value) => typeof value?.type === "string";

// The same nodes are visited many times, and looking for what they have inside is slow.
const knownChildren = new WeakMap();

export function children(node) {
  const known = knownChildren.get(node);
  if (known) return known;
  const found = Object.values(node).flat().filter(isNode);
  knownChildren.set(node, found);
  return found;
}

// Calls `visit` with everything inside a node, and goes on inside those for which it does not return false.
export function walk(node, visit) {
  for (const child of children(node)) {
    if (visit(child) !== false) walk(child, visit);
  }
}

// Whether a function is an arrow without braces, such as `(price) => price * 2`.
export const isShortArrow = (node) => isFunction(node) && node.body.type !== "BlockStatement";

// The same as walk() for the content of a function, which can be a single expression.
const walkBody = (root, visit) => walk({ content: root.body }, visit);

export function contains(node, type) {
  let isFound = false;
  walk(node, (child) => {
    isFound ||= child.type === type;
    return !isFound;
  });
  return isFound;
}

// The variables in { a, b: [c = 1, ...d] } and similar.
export function patternNames(pattern) {
  switch (pattern?.type) {
    case "Identifier":
      return [pattern.name];
    case "ObjectPattern":
      return pattern.properties.flatMap((property) => patternNames(property.value ?? property.argument));
    case "ArrayPattern":
      return pattern.elements.flatMap(patternNames);
    case "AssignmentPattern":
      return patternNames(pattern.left);
    case "RestElement":
      return patternNames(pattern.argument);
    default:
      return [];
  }
}

export const paramNames = (node) => node.params.flatMap(patternNames);
export const declarationNames = (node) => node.declarations.flatMap(({ id }) => patternNames(id));

export const isLexical = (node) => node.type === "VariableDeclaration" && node.kind !== "var";

// What `let`, `const`, `class` and `function` declare directly in a list of statements.
export function lexicalNames(statements) {
  return statements.flatMap((statement) => {
    if (isLexical(statement)) return declarationNames(statement);
    const isNamed = statement.type === "FunctionDeclaration" || statement.type === "ClassDeclaration";
    return isNamed ? [statement.id.name] : [];
  });
}

// The names that a node declares itself, and not the ones inside it.
function ownNames(node) {
  if (node.type === "VariableDeclaration") return declarationNames(node);
  if (node.type === "CatchClause") return patternNames(node.param);
  if (IMPORTS.has(node.type)) return [node.local.name];
  const isNamed = node.type === "FunctionDeclaration" || node.type === "ClassDeclaration";
  // `export default function () {}` has no name.
  return isNamed && node.id ? [node.id.name] : [];
}

// All the names that a function or a file declares, but not the ones of the functions inside.
export function declaredNames(root) {
  const names = new Set(isFunction(root) ? paramNames(root) : []);
  walk(root, (node) => {
    for (const name of ownNames(node)) names.add(name);
    return !isFunction(node);
  });
  return names;
}

// The same, with the ones of the functions inside.
export function allDeclaredNames(root) {
  const names = declaredNames(root);
  walk(root, (node) => {
    if (!isFunction(node)) return;
    for (const name of declaredNames(node)) names.add(name);
  });
  return names;
}

// What `var` declares in a function.
export function varNames(root) {
  const names = new Set();
  walkBody(root, (node) => {
    if (node.type === "VariableDeclaration" && node.kind === "var") {
      for (const name of declarationNames(node)) names.add(name);
    }
    return !isFunction(node) && node.type !== "StaticBlock";
  });
  return names;
}

// The functions that are declared directly in a function.
export function directFunctionNames(root) {
  if (isShortArrow(root)) return [];
  return lexicalNames(root.body.body.filter(({ type }) => type === "FunctionDeclaration"));
}

// The functions that are declared in the blocks of a function, and not directly in it.
export function blockFunctionNames(root) {
  const direct = new Set(root.body.body);
  const names = [];
  walkBody(root, (node) => {
    if (node.type === "FunctionDeclaration" && !direct.has(node)) names.push(node.id.name);
    return !isFunction(node);
  });
  return names;
}

// The variables that a function assigns to, and the ones that hold the objects whose properties it assigns or deletes.
export function assignedNames(root) {
  const names = new Set();
  walkBody(root, (node) => {
    for (const name of assignedByNode(node)) names.add(name);
  });
  return [...names];
}

function assignedByNode(node) {
  const isDelete = node.type === "UnaryExpression" && node.operator === "delete";
  const target = isDelete ? node.argument : assignedTarget(node);
  return target ? targetNames(target) : [];
}

function assignedTarget(node) {
  switch (node.type) {
    case "AssignmentExpression":
    case "ForInStatement":
    case "ForOfStatement":
      return node.left;
    case "UpdateExpression":
      return node.argument;
    default:
      return undefined;
  }
}

// The variables that get another value somewhere in a file, after the first one.
export function reassignedNames(tree) {
  const names = new Set();
  walk(tree, (node) => {
    for (const name of patternNames(assignedTarget(node))) names.add(name);
  });
  return names;
}

// `state` for state.user.name = 1 and delete state.user?.name.
function targetNames(target) {
  let object = target;
  while (object.type === "MemberExpression" || object.type === "ChainExpression") {
    object = object.object ?? object.expression;
  }
  return patternNames(object);
}

function namesInside(root, childrenOf) {
  const names = new Set();
  const visit = (node) => {
    if (node.type === "Identifier") names.add(node.name);
    childrenOf(node).forEach(visit);
  };
  visit(root);
  return [...names];
}

// The variables that a function uses, with the ones of the functions inside.
export const usedNames = (root) => namesInside(root, variableChildren);

// The ones whose objects it could change. It cannot if it only calculates with them, as in `size > limits.max`, and
// following a long table that never changes would be slow.
export const exposedNames = (root) =>
  namesInside(root, (node) =>
    CALCULATIONS.has(node.type) ? children(node).flatMap(withoutReading) : variableChildren(node),
  );

const CALCULATIONS = new Set(["BinaryExpression", "TemplateLiteral", "UnaryExpression"]);

// Nothing for `limits` or `limits.max`, and `getId()` for limits[getId()].
function withoutReading(node) {
  switch (node.type) {
    case "Identifier":
      return [];
    case "ChainExpression":
      return withoutReading(node.expression);
    case "MemberExpression":
      return [node.object, ...(node.computed ? [node.property] : [])].flatMap(withoutReading);
    default:
      return [node];
  }
}

function variableChildren(node) {
  const { computed, property, key, label } = node;
  // `name` in user.name, { name: 1 } and `break name`.
  const notVariable = computed ? undefined : (property ?? key ?? label);
  return children(node).filter((child) => child !== notVariable);
}

// What a file gets from others that are not of the program, such as `fs` in `import fs from "node:fs"`, or all of
// another file, as in `import * as names`.
export function packageNames(tree) {
  return tree.body.flatMap((node) => {
    if (node.type === "ImportDeclaration") {
      const isAll = node.specifiers.some(({ type }) => type === "ImportNamespaceSpecifier");
      return isAll || isPackage(node.source) ? node.specifiers.map(({ local }) => local.name) : [];
    }
    if (node.type !== "VariableDeclaration") return [];
    return node.declarations.filter(({ init }) => isRequire(init)).flatMap(({ id }) => patternNames(id));
  });
}

const isPackage = ({ value }) => !/^[./]/.test(value);
const isRequire = (node) =>
  node?.type === "CallExpression" && node.callee.name === "require" && isPackage(node.arguments[0] ?? {});

// The names with `#` that a class declares, without it.
export const privateNames = ({ body }) =>
  body.body.filter(({ key }) => key?.type === "PrivateIdentifier").map(({ key }) => key.name);

// The ones that hold a value. Reading a private getter would run it.
export const privateFieldNames = ({ body }) =>
  privateNames({ body: { body: body.body.filter(({ type }) => type === "PropertyDefinition") } });

// The same as walk() for what has the `this` of a function. The ones in functions and classes inside are others.
const walkSameThis = (root, visit) =>
  walkBody(root, (node) => {
    visit(node);
    const hasOwnThis = node.type === "ClassBody" || (isFunction(node) && node.type !== "ArrowFunctionExpression");
    return !hasOwnThis;
  });

// If it uses its own `this`.
export function usesThis(root) {
  let isFound = false;
  walkSameThis(root, ({ type }) => {
    isFound ||= type === "ThisExpression";
  });
  return isFound;
}

// `balance` if it has this.#balance.
export function privateNamesOfThis(root) {
  const names = new Set();
  walkSameThis(root, ({ type, object, property }) => {
    const isPrivate = type === "MemberExpression" && property.type === "PrivateIdentifier";
    if (isPrivate && object.type === "ThisExpression") names.add(property.name);
  });
  return [...names];
}

// For functions without one.
export const NO_NAME = "(anonymous)";

// The name that a person would call a function by. `parent` is the node around it.
export function functionName(node, parent, className) {
  if (node.id) return node.id.name;
  switch (parent?.type) {
    case "MethodDefinition":
    case "PropertyDefinition":
      return parent.kind === "constructor" ? `new ${className}` : `${className}.${keyName(parent)}`;
    case "Property":
      return keyName(parent);
    case "VariableDeclarator":
      return parent.id.name ?? NO_NAME;
    case "AssignmentPattern":
    case "AssignmentExpression":
      return parent.left.name ?? parent.left.property?.name ?? NO_NAME;
    default:
      return NO_NAME;
  }
}

function keyName({ key, computed }) {
  if (computed) return "[computed]";
  if (key.type === "PrivateIdentifier") return `#${key.name}`;
  return key.name ?? String(key.value);
}
