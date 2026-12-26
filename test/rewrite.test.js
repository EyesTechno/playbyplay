import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { rewrite } from "../src/core.js";

const change = (source, options) => rewrite(source, { file: "app.js", addSite: () => 0, ...options });

test("does not change a file without the directive", () => {
  assert.equal(change("const text = 'use trace'; function f() { text; 'use trace' }").code, undefined);
});

test("only changes the function with the directive", () => {
  const { code } = change("function a() { b() }\nfunction b() { 'use trace' }");
  assert.ok(code.startsWith("function a() { b() }\nfunction b() { 'use trace';const "));
});

test("keeps each line and each statement in its place", () => {
  const source = `function f(list) {
  'use trace'
  let sum = 0
  while (sum < 5) {
    sum += list.length
  }
  return sum
}`;
  const lines = change(source).code.split("\n");
  assert.equal(lines.length, 8);
  assert.ok(lines[2].startsWith("  let sum = 0;"));
  assert.ok(lines[4].startsWith("    sum += list.length"));
  assert.equal(lines[6].indexOf("sum"), "  return ".length);
});

test("uses names that the program does not have", () => {
  const { code } = change("function f($$) { 'use trace'; return $$ }");
  assert.match(code, /;const \$_=__playbyplay__\(/);
});

test("shows the lines of the original, and none for code that is not there", () => {
  const sites = [];
  change("function f() {\n'use trace'\n_added();\nreturn 1\n}", {
    original: "function f(): number {\n\n  // One.\n  'use trace'; return 1 }",
    findPlace: ({ line }) => (line === 3 ? { line: 4, isExact: false } : { line: line === 4 ? 4 : 1, isExact: true }),
    addSite: (site) => sites.push(site) - 1,
  });
  const shown = sites.filter(({ isShown }) => isShown).map(({ line, text }) => ({ line, text }));
  assert.deepEqual(shown, [{ line: 4, text: "  'use trace'; return 1 }" }]);
});

test("adds code after the directives of the file", () => {
  const { code } = change("#!/usr/bin/env node\n'use client'\nlet a = () => { 'use trace' }", { start: ";start();" });
  assert.ok(code.startsWith("#!/usr/bin/env node\n'use client'\n;start();let a = "));
});

test("says that it cannot trace a function with `with`", () => {
  const source = "function f(object) {\n  'use trace'\n  with (object) name\n}";
  assert.deepEqual(change(source, { sourceTypes: ["commonjs"] }), {
    code: undefined,
    problems: ['app.js:1: cannot trace f, because it uses "with"'],
  });
});

test("says that a directive after other code does nothing", () => {
  const source = "let a = 1\n'use trace'\nfunction f() {\n  a++\n  'use trace: a'\n}\nfunction g() {\n  'use trace'\n}";
  const { problems } = change(source);
  const reason = "this 'use trace' does nothing. It goes before all the code of a function or a file";
  assert.deepEqual(problems, [`app.js:2: ${reason}`, `app.js:5: ${reason}`]);
});

test("says that a file cannot have a condition, and traces it", () => {
  const { code, problems } = change("'use trace if a'\nfunction f(a) {}");
  assert.deepEqual(problems, ["app.js:1: a file can only have 'use trace', without conditions or expressions"]);
  assert.match(code, /__playbyplay__/);
});

test("the core does not need Node.js", () => {
  const folder = join(import.meta.dirname, "..", "src");
  const files = new Set(["core.js"]);
  // Files that are added here are also visited.
  for (const file of files) {
    const imports = readFileSync(join(folder, file), "utf8").matchAll(/ from "(.*)";/g);
    for (const [, name] of imports) {
      if (name.startsWith("./")) files.add(name.slice(2));
      else assert.equal(name, "acorn", `${file} imports ${name}`);
    }
  }
  assert.ok(files.size > 5);
});

test("a call that is not shown does not collect the variables", () => {
  const { code } = change(`function f(list) {
  'use trace: list.length'
  let sum = 0
  for (const item of list) { const twice = item * 2; sum += twice }
  while (sum > 100) sum--
  if (sum < 0) return
  return sum
}
result = f([1, 2])`);
  // It has no line(), look() or result(), so using one of them fails.
  const hidden = { on: false, exit() {}, fail: (error) => error };
  const run = new Function("__playbyplay__", `let result; ${code}; return result`);
  assert.equal(run(() => hidden), 6);
});
