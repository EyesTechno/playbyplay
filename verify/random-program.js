import { Random } from "./random.js";

// Few names, so that the variables often hide each other.
const NAMES = ["a", "b", "c", "d"];
const PARAMETER_NAMES = [
  ["a", "b"],
  ["c", "a"],
  ["d", "c"],
];
const KEYWORDS = ["let", "const", "var"];
const DIRECTIVES = [
  "'some directive';",
  "'use trace: a.length, b?.[c], typeof d, a + b, v0.x, c.missing.x'\n",
  "'use trace if a > 4 || d.missing.x: a.length';",
];
const STATEMENT_ENDS = [";", ";", "\n", ";\n", "; // comment\n"];

const MAX_STATEMENTS = 80;
const MAX_EXPRESSION_DEPTH = 2;
const MAX_FUNCTION_DEPTH = 3;
const MAX_BLOCK_DEPTH = 3;

// Makes a program from a number, always the same one for the same number. It only uses the function `say`, which it
// calls with everything that it does. Some programs are not valid, for example if they declare a variable twice.
export const makeProgram = (seed) => new ProgramWriter(seed).program();

// A context is the place of a statement:
//
//   depth       how many functions are around it
//   level       how many blocks are around it
//   labels      the ones that `break` can use
//   loops       the ones that `continue` can use
//   isArrow, isAsync, isGenerator   the kind of the function
const functionContext = (depth, kind = {}) => ({ depth, level: 0, labels: [], loops: [], ...kind });

class ProgramWriter {
  statementCount = 0;

  constructor(seed) {
    this.random = new Random(seed);
  }

  program() {
    const directive = this.random.chance(50) ? '"use strict";' : "";
    const calls = [this.call(0), this.call(0), this.call(0)];
    return [directive, "var a = 1, b = [1, 2, 3], c = { x: 1 }, d = () => 4;", ...calls].join("\n");
  }

  name() {
    return this.random.pick(NAMES);
  }

  digit() {
    return String(this.random.number(9));
  }

  end() {
    return this.random.pick(STATEMENT_ENDS);
  }

  isFull() {
    return this.statementCount > MAX_STATEMENTS;
  }

  // Makes one of the choices, which are functions so that it does not make the others.
  choose(choices) {
    return this.random.pick(choices)();
  }

  expression(context, depth = 0) {
    const { random } = this;
    if (depth > MAX_EXPRESSION_DEPTH || this.isFull()) {
      return random.pick([this.name(), this.digit(), "undefined", "'text'"]);
    }
    const next = () => this.expression(context, depth + 1);
    const inArrow = () => this.expression({ ...context, isGenerator: false, isAsync: false }, depth + 1);
    return this.choose([
      () => this.name(),
      () => this.name(),
      () => this.digit(),
      () => `say(${next()})`,
      () => `(${next()} - ${next()})`,
      () => `(${this.name()} = ${next()})`,
      () => `${this.name()}++`,
      () => `(${next()} ? ${next()} : ${next()})`,
      () => `(${next()}, ${next()})`,
      () => `(${next()} ?? ${next()})`,
      () => `typeof ${this.name()}`,
      () => "typeof this",
      () => `[${next()}, ${next()}].length`,
      () => `${this.name()}?.missing?.(${next()})`,
      () => `${this.name()}.missing`,
      () => `(() => ${inArrow()})`,
      () => `(${this.functionExpression(context.depth + 1)})`,
      () => (context.isArrow ? this.digit() : "arguments.length"),
      () => (context.isArrow ? this.digit() : "(arguments[0] = 5)"),
      () => (context.isGenerator ? `(yield ${next()})` : this.name()),
      () => (context.isAsync ? `(await ${next()})` : this.name()),
      () => this.callOfVariable(next),
    ]);
  }

  callOfVariable(next) {
    const name = this.name();
    return `(typeof ${name} === "function" ? ${name}(${next()}) : ${next()})`;
  }

  // `declared` has the names that the block already has, because twice is not valid.
  statements(context, declared = new Set()) {
    const count = 1 + this.random.number(4);
    const statements = Array.from({ length: count }, () => this.statement(context, declared));
    return statements.join(this.random.pick(["\n", "\n", " "]));
  }

  block(context, declared) {
    return `{${this.statements(context, declared)}}`;
  }

  // The content of an `if` or a loop, sometimes without a block.
  body(context) {
    return this.random.chance(70) ? this.block(context) : this.simpleStatement(context);
  }

  statement(context, declared) {
    this.statementCount++;
    if (this.isFull()) return `say(${this.name()});`;
    if (context.level > MAX_BLOCK_DEPTH || this.random.chance(45)) return this.simpleStatement(context);
    const inside = { ...context, level: context.level + 1 };
    return this.choose([
      () => this.declaration("let", context, declared),
      () => this.declaration("const", context, declared),
      () => this.declaration("class", context, declared),
      () => `var v${this.random.number(3)} = ${this.expression(context)}${this.end()}`,
      () => this.functionDeclaration(context, declared),
      () => this.block(inside),
      () => this.labeledBlock(inside),
      () => this.ifStatement(inside),
      () => this.loop(inside),
      () => this.loop(inside),
      () => this.tryStatement(inside),
      () => this.switchStatement(inside, declared),
      () => this.call(context.depth),
    ]);
  }

  simpleStatement(context) {
    const choices = [
      () => `say(${this.expression(context)})${this.end()}`,
      () => `${this.name()} = ${this.expression(context)}${this.end()}`,
      () => "return;",
      () => `return ${this.expression(context)};`,
      () => `return ${this.expression(context)};`,
      () => `return ${this.expression(context)}, ${this.expression(context)};`,
      () => `throw new Error("${this.digit()}");`,
      () => `throw ${this.expression(context)};`,
    ];
    if (context.loops.length) {
      choices.push(
        () => "break;",
        () => "continue;",
        () => `continue ${this.random.pick(context.loops)};`,
      );
    }
    if (context.labels.length) choices.push(() => `break ${this.random.pick(context.labels)};`);
    return this.choose(choices);
  }

  declaration(keyword, context, declared) {
    const free = NAMES.filter((name) => !declared.has(name));
    if (!free.length) return this.simpleStatement(context);
    const name = this.random.pick(free);
    declared.add(name);
    if (keyword === "class") return `class ${name} {}`;
    return `${keyword} ${name} = ${this.expression(context)}${this.end()}`;
  }

  functionDeclaration(context, declared) {
    const name = `f${this.random.number(3)}`;
    if (declared.has(name)) return this.simpleStatement(context);
    declared.add(name);
    const content = this.statements(functionContext(context.depth + 1), new Set(["a"]));
    return `function ${name}(a) {say("in ${name}");${content}}\nsay(typeof f${this.random.number(3)});`;
  }

  labeledBlock(context) {
    const label = `block${context.labels.length}`;
    return `${label}: ${this.block({ ...context, labels: [...context.labels, label] })}`;
  }

  ifStatement(context) {
    const start = `if (${this.expression(context)}) ${this.body(context)}`;
    return this.random.chance(50) ? `${start} else ${this.body(context)}` : start;
  }

  // Every loop calls `say` in each round, which stops the ones without an end.
  loop(context) {
    const label = `loop${context.labels.length}`;
    const inside = { ...context, labels: [...context.labels, label], loops: [...context.loops, label] };
    const keyword = this.random.pick(KEYWORDS);
    const test = `say(${this.expression(context)})`;
    const body = this.body(inside);
    const next = this.expression(context);
    const loop = this.choose([
      () => `for (${this.random.pick(["let", "var"])} ${this.name()} = 0; ${test}; ${next}) ${body}`,
      () => `for (; ${test};) ${body}`,
      () => `for (;; say("round")) ${body}`,
      () => `while (${test}) ${body}`,
      () => `do ${body} while (${test})${this.end()}`,
      () => `for (${keyword} ${this.name()} of [1, "two", [3, 4]]) ${body}`,
      () => `for (${keyword} ${this.pattern()} of [[1, 2], [3]]) ${body}`,
      () => `for (${this.name()} of [1, 2]) ${body}`,
      () => `for (${keyword} ${this.name()} in { p: 1, q: 2 }) ${body}`,
    ]);
    return `${label}: ${loop}`;
  }

  pattern() {
    const name = this.name();
    return this.random.pick([`{ ${name} }`, `{ x: ${name} = 5 }`, "[a, ...c]", "[d, ...b]", "[, a]"]);
  }

  tryStatement(context) {
    const caught = this.random.pick(["", `(${this.name()})`, "({ message })", "(error)"]);
    const names = new Set(NAMES.filter((name) => caught === `(${name})`));
    const start = `try ${this.block(context)}`;
    const handler = `catch ${caught} ${this.block(context, names)}`;
    const finalizer = `finally ${this.block(context)}`;
    return this.random.pick([`${start} ${handler}`, `${start} ${finalizer}`, `${start} ${handler} ${finalizer}`]);
  }

  switchStatement(context, declared) {
    const caseContext = { ...context, level: MAX_BLOCK_DEPTH + 1 };
    const cases = ["case 1", "case 2", "default"].map((label) => {
      return `${label}: ${this.declaration("let", caseContext, declared)} ${this.statement(caseContext, declared)}`;
    });
    return `switch (${this.expression(context)}) {${cases.join("\n")}}`;
  }

  functionExpression(depth) {
    if (depth > MAX_FUNCTION_DEPTH) return "(() => {})";
    const names = this.random.pick(PARAMETER_NAMES);
    const parameters = this.parameters(names);
    const directive = this.random.chance(30) ? this.random.pick(DIRECTIVES) : "";
    const content = (kind) => {
      return `(${parameters}) {${directive}say("in");${this.statements(functionContext(depth, kind), new Set(names))}}`;
    };
    const arrow = (kind) => content({ isArrow: true, ...kind }).replace(") {", ") => {");
    return this.choose([
      () => `function f${content()}`,
      () => `function* f${content({ isGenerator: true })}`,
      () => `async function f${content({ isAsync: true })}`,
      () => `async function* f${content({ isAsync: true, isGenerator: true })}`,
      () => `(${arrow()})`,
      () => `(async ${arrow({ isAsync: true })})`,
      () => `new (class { method${content()} })().method`,
    ]);
  }

  parameters([first, second]) {
    return this.random.pick([
      "",
      first,
      `${first}, ${second}`,
      `${first} = say("default"), ${second}`,
      `{ ${first} } = {}, ...${second}`,
    ]);
  }

  // Calls a function, and uses what it returns if it is a generator or a promise.
  call(depth) {
    return `try {
  const f = ${this.functionExpression(depth + 1)};
  const result = f(${this.digit()}, [1, 2]);
  say(typeof result);
  if (result?.next) {
    for (let i = 0; i < 4; i++) {
      const step = result.next(i);
      if (step.then) step.then((step) => say(step.value), (error) => say("rejected " + error));
      else say(step.value);
    }
    result.return("closed");
  } else if (result?.then) {
    result.then((value) => say(value), (error) => say("rejected " + error));
  }
} catch (error) {
  say("caught " + error);
}`;
  }
}
