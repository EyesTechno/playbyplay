import { createScope, describeScope, withDeclaration, withNames, withoutNames } from "./scope.js";
import {
  allDeclaredNames,
  assignedNames,
  blockFunctionNames,
  declarationNames,
  directFunctionNames,
  exposedNames,
  isLexical,
  isShortArrow,
  lexicalNames,
  paramNames,
  patternNames,
  privateNamesOfThis,
  usedNames,
  usesThis,
  varNames,
} from "./syntax.js";
import { Watches } from "./watches.js";

// Nothing runs at their own line. What they have inside has its own lines.
const WITHOUT_LINE = new Set([
  "FunctionDeclaration",
  "EmptyStatement",
  "BlockStatement",
  "LabeledStatement",
  "TryStatement",
  "DoWhileStatement",
]);
const LOOPS = new Set(["ForStatement", "ForInStatement", "ForOfStatement", "WhileStatement"]);
const JUMPS = new Set(["ReturnStatement", "ThrowStatement", "BreakStatement", "ContinueStatement"]);
const WITHOUT_BLOCK = new Set(["ExpressionStatement", "VariableDeclaration", "ReturnStatement", "ThrowStatement"]);

// Node.js prints the line of an error that ends the program, unless it has this text. Here it would be our code.
const HIDE_LINE = "/* node-do-not-add-exception-line */";

// Adds the calls to one function. For example, `let a = 1` and `return a` become:
//
//   const $$=__playbyplay__(0,[],()=>[]);try{;$$.on&&$$.line(1,[]);
//   let a = 1;$$.on&&$$.line(2,[a]);
//   $$.r = a;$$.on&&$$.result(3,[a]);return $$.r;
//
// The first argument is the number of the site, which has what the tracer needs to know about the place. The second one
// has the values of the variables. Most calls of a function that runs often are not shown, and `on` saves them from
// making those lists. The new code goes at the end of the line before, so that each statement stays in its
// column and the positions in errors are still right.
export class FunctionRewriter {
  lastLine;
  lastSite;
  // What to add where the function ends, if there is no `finally` for it.
  leave;
  watches;

  constructor(node, { editor, frame, enter, findPlace, addSite }) {
    this.node = node;
    this.editor = editor;
    this.frame = frame;
    this.enter = enter;
    this.findPlace = findPlace;
    this.addSite = addSite;
  }

  // `around` is what rewrite.js knows about the code around the function, and the expressions of its directive. It
  // returns the text of the ones that it cannot read.
  run(name, around) {
    const { node } = this;
    const outerNames = this.outerNames(around);
    this.watches = new Watches(node, { ...around, outerNames });
    const scope = createScope({ params: paramNames(node), vars: varNames(node) });
    const quietNames = this.quietNames(around, outerNames);
    const enter = this.enterCall(scope, { name, outerNames, quietNames });
    if (isShortArrow(node)) this.shortArrow(enter, scope);
    else this.functionBody(enter, scope);
    return { unreadable: this.watches.unreadable() };
  }

  // The functions that read the variables from outside are in another one, so that a call that is not shown makes only
  // one.
  enterCall(scope, { name, outerNames, quietNames }) {
    const readers = [...outerNames, ...quietNames].map((outerName) => `()=>${outerName}`);
    const site = this.site(this.node.loc.start, scope, { name, outerNames, quietNames });
    const condition = this.watches.readCondition(scope);
    return `const ${this.frame}=${this.enter}(${site},${this.read(scope)},()=>[${readers}]${condition});`;
  }

  // The line with the error can have changed variables before. Here only the ones of the whole function can be read.
  catchAndLeave(scope) {
    const { node, frame } = this;
    const error = `${frame}e`;
    const fail = `${frame}.fail(${error},${this.site(node.loc.end, scope)},${this.read(scope)})`;
    return `}catch(${error}){${HIDE_LINE}throw ${fail}}finally{${frame}.exit()}`;
  }

  functionBody(enter, scope) {
    const { node, editor, frame } = this;
    const statements = node.body.body.filter(({ directive }) => directive === undefined);
    const directives = node.body.body.filter(({ directive }) => directive !== undefined);
    const start = directives.at(-1)?.end ?? node.body.start + 1;
    const end = node.body.end - 1;
    const canCatch = this.canCatch();
    this.leave = canCatch ? "" : `${frame}.exit();`;

    editor.insert(start, `;${enter}`);
    if (canCatch) editor.insert(start, "try{");
    const lastScope = this.statements(statements, scope);
    editor.insert(end, `;${this.call("end", node.loc.end, lastScope)};`);
    editor.insert(end, this.leave);
    if (canCatch) editor.insert(end, this.catchAndLeave(scope));
  }

  // `(a) => a * 2` becomes
  // `(a) => {const $$=...;try{$$.line(1,[a]);$$.r= a * 2;$$.result(2,[a]);return $$.r}catch...}`.
  shortArrow(enter, scope) {
    const { node, editor, frame } = this;
    const { start, end } = node.body.loc;
    const isCut = this.findPlace(end).line > this.findPlace(start).line;
    const line = this.lineCall(node.body, scope, { isCut });
    const result = this.call("result", end, scope);
    // The body can be in parentheses, which its node does not have.
    editor.insert(editor.arrowBefore(node.body.start).end, `{${enter}try{${line};${frame}.r=`);
    // Another short arrow, or the statement around, can end at the same place, after this one.
    editor.insertFirst(node.end, `;${result};return ${frame}.r;${this.catchAndLeave(scope)}}`);
  }

  // The functions of a function can go in the block of a `try`, unless they share their name with something else. Then
  // the trace does not show the errors.
  canCatch() {
    const { node } = this;
    const names = directFunctionNames(node);
    const others = new Set([...varNames(node), ...paramNames(node), ...blockFunctionNames(node), "arguments"]);
    const areUnique = new Set(names).size === names.length;
    return areUnique && !names.some((name) => others.has(name));
  }

  // `this` and its private fields, the variables from outside that the function changes, and the ones that it uses and
  // others change. The tracer reads them with care, because they may not be ready, as `this` before super().
  outerNames({ outsideNames, reassignedNames, privateFieldNames }) {
    const { node } = this;
    const ownNames = allDeclaredNames(node);
    const changing = usedNames(node).filter((name) => reassignedNames.has(name));
    const names = new Set([...assignedNames(node), ...changing]);
    const outerNames = [...names].filter((name) => outsideNames.has(name) && !ownNames.has(name));
    if (!usesThis(node)) return outerNames;
    const fields = privateNamesOfThis(node).filter((name) => privateFieldNames.includes(name));
    return ["this", ...fields.map((name) => `this.#${name}`), ...outerNames];
  }

  // The other variables from outside that the function uses and could change inside, as in `seen.add(id)`.
  quietNames({ outsideNames, packageNames, watches }, outerNames) {
    const known = new Set([
      ...allDeclaredNames(this.node),
      ...packageNames,
      ...outerNames,
      ...watches.map(({ text }) => text),
    ]);
    return exposedNames(this.node).filter((name) => outsideNames.has(name) && !known.has(name));
  }

  site(position, scope, more) {
    const { line } = this.findPlace(position);
    this.lastSite = this.addSite({ line, variables: this.describe(scope), ...more });
    return this.lastSite;
  }

  // What a place tells the tracer about its variables and the watched expressions, in the order of their values.
  describe(scope) {
    return [...describeScope(scope), ...this.watches.describe(scope)];
  }

  read(scope) {
    return `[${[...scope.keys(), ...this.watches.read(scope)]}]`;
  }

  call(method, position, scope, more) {
    const { frame } = this;
    return `${frame}.on&&${frame}.${method}(${this.site(position, scope, more)},${this.read(scope)})`;
  }

  // The call for the line where a node starts. A loop shows its line in each round, and others only once if there are
  // several in the same line. Code that other tools added has no line to show.
  lineCall(node, scope, { method = "line", isLoop = false, ...more } = {}) {
    const { start, end } = node.loc;
    const { line, isExact } = this.findPlace(start);
    const isShown = isExact && (isLoop || line !== this.lastLine);
    const isCut = WITHOUT_BLOCK.has(node.type) && this.findPlace(end).line > line;
    if (isExact) this.lastLine = line;
    return this.call(method, start, scope, { isShown, isCut, ...more });
  }

  insertBefore(node, text) {
    this.editor.insert(this.editor.tokenBefore(node.start).end, text);
  }

  // Returns the scope after the last one.
  statements(statements, outerScope) {
    let scope = withoutNames(outerScope, lexicalNames(statements));
    for (const statement of statements) {
      this.statement(statement, scope);
      if (statement.type === "VariableDeclaration") scope = withDeclaration(scope, statement);
    }
    return scope;
  }

  // `isLastChance` says that the function can end after the block.
  block(node, outerScope, { isLastChance = false } = {}) {
    const scope = this.statements(node.body, outerScope);
    const last = node.body.at(-1);
    if (!last || JUMPS.has(last.type)) return;
    // The variables of the block end with it, so this is the last time to see them.
    if (!isLastChance && !node.body.some(isLexical)) return;
    this.editor.insert(last.end, `;${this.call("look", last.loc.end, scope)};`);
  }

  // The content of an `if` or a loop, which can be a statement without a block. `start` is code to run first.
  body(node, scope, start = "") {
    if (node.type === "BlockStatement") {
      this.editor.insert(node.start + 1, start);
      this.block(node, scope);
      return;
    }
    this.insertBefore(node, `{${start}`);
    this.statement(node, scope);
    this.editor.insert(node.end, "}");
  }

  // `first` is the node where the statement starts, which is another one if it has labels.
  statement(node, scope, first = node) {
    if (!WITHOUT_LINE.has(node.type)) {
      const isLoop = LOOPS.has(node.type);
      this.insertBefore(first, `;${this.lineCall(node, scope, { isLoop })};`);
    }
    this[node.type]?.(node, scope, first);
  }

  BlockStatement(node, scope) {
    this.block(node, scope);
  }

  LabeledStatement(node, scope, first) {
    this.statement(node.body, scope, first);
  }

  // `$$.r =` is as long as `return`, so the value stays in its column. It is a property because a variable would give
  // its name to a function without one.
  ReturnStatement(node, scope) {
    const { editor, frame } = this;
    if (!node.argument) {
      this.insertBefore(node, `${this.call("end", node.loc.start, scope)};${this.leave}`);
      return;
    }
    if (node.argument.type === "SequenceExpression") {
      editor.replace(node.start, "return".length, `${frame}.r=(`);
      editor.insert(node.argument.end, ")");
    } else {
      editor.replace(node.start, "return".length, `${frame}.r =`);
    }
    const result = this.call("result", node.loc.end, scope);
    editor.insert(node.end, `;${result};${this.leave}return ${frame}.r;`);
  }

  IfStatement(node, scope) {
    this.body(node.consequent, scope);
    if (node.alternate) this.body(node.alternate, scope);
  }

  ForStatement(node, outerScope) {
    const { editor } = this;
    const hasDeclaration = node.init?.type === "VariableDeclaration";
    const scope = hasDeclaration ? withDeclaration(outerScope, node.init) : outerScope;
    const nextRound = this.lineCall(node, scope, { isLoop: true });
    if (node.update) {
      editor.insert(node.update.start, `${nextRound},`);
    } else {
      const closing = editor.tokenBefore(node.body.start);
      editor.insert(closing.start, nextRound);
    }
    this.body(node.body, scope);
  }

  // `while (x)` is the same as `for(; (x);)`, which has a place for code between the rounds and is as long.
  WhileStatement(node, scope) {
    this.editor.replace(node.start, "while".length, "for(;");
    this.insertBefore(node.body, `;${this.lineCall(node, scope, { isLoop: true })})`);
    this.body(node.body, scope);
  }

  DoWhileStatement(node, scope) {
    // Each round shows the line where the body starts, also if it is the one before the loop.
    this.lastLine = undefined;
    this.body(node.body, scope);
    this.editor.insert(node.test.start, `${this.lineCall(node.test, scope)},`);
  }

  ForInStatement(node, scope) {
    this.forEach(node, scope);
  }

  ForOfStatement(node, scope) {
    this.forEach(node, scope);
  }

  forEach(node, scope) {
    const firstRound = this.lastSite;
    const hasDeclaration = node.left.type === "VariableDeclaration";
    const names = hasDeclaration ? declarationNames(node.left) : patternNames(node.left);
    // The variables of the loop already have their next value here, so they are for the next line.
    const lineScope = withoutNames(scope, [...names, ...hiddenNames(node.body)]);
    const nextRound = this.lineCall(node, lineScope, { method: "nextRound", isLoop: true, firstRound });
    const bodyScope = hasDeclaration ? withDeclaration(scope, node.left) : scope;
    this.body(node.body, bodyScope, `;${nextRound};`);
  }

  TryStatement({ block, handler, finalizer }, scope) {
    this.block(block, scope);
    if (handler) {
      const names = patternNames(handler.param);
      const lineScope = withoutNames(scope, [...names, ...hiddenNames(handler.body)]);
      const line = this.lineCall(handler, lineScope);
      this.body(handler.body, withNames(scope, names, handler.start), `;${line};`);
    }
    if (finalizer) this.block(finalizer, scope, { isLastChance: true });
  }

  // The program can jump to any case, so none can read what the ones before it declare.
  SwitchStatement({ cases }, scope) {
    const names = cases.flatMap(({ consequent }) => lexicalNames(consequent));
    const caseScope = withoutNames(scope, names);
    for (const { consequent } of cases) this.statements(consequent, caseScope);
  }
}

// What a block declares, which hides the variables outside with the same names from its start.
const hiddenNames = (body) => (body.type === "BlockStatement" ? lexicalNames(body.body) : []);
