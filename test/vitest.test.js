// Runs the tests of test/vitest with the real Vitest.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { run, temporaryFolder } from "./helpers.js";

const VITEST = join(import.meta.dirname, "..", "node_modules", "vitest", "vitest.mjs");

function runVitest(env) {
  const { stdout, stderr } = run([VITEST, "run", "--reporter=default"], {
    isTraced: false,
    cwd: join(import.meta.dirname, "vitest"),
    env: { NO_COLOR: "1", CI: "1", ...env },
  });
  return { stdout, stderr: stderr.replaceAll(/\(\d[\d.]* m?s\)/g, "(time)").replaceAll("\r\n", "\n") };
}

test("writes a trace for other programs", (t) => {
  const file = join(temporaryFolder(t), "trace.jsonl");
  const { stderr } = runVitest({ PLAYBYPLAY_JSON: file });
  assert.doesNotMatch(stderr, /total #1/);
  const events = readFileSync(file, "utf8").trim().split("\n").map(JSON.parse);
  assert.ok(events.some(({ type, call, text }) => type === "return" && call.name === "total" && text === "16"));
});

const plain = runVitest({ WITHOUT_TRACE: "1" });
const traced = runVitest({});
// Vitest keeps the files of the run before.
const short = runVitest({ PLAYBYPLAY_CALLS: "1" });

test("shows the lines of a TypeScript file", () => {
  const expected = `
total #1 cart.tsx:15
        items = [{ kind: 0, price: 5 }, { kind: 1, price: 10 }]
   17 |   let sum: number = 0;
        sum = 0
   20 |   for (const { kind, price } of items) {
        kind = 0
        price = 5
   21 |     if (kind === Kind.Book) sum += price;
        sum = 5 (was 0)
   20 |   for (const { kind, price } of items) {
        kind = 1 (was 0)
        price = 10 (was 5)
   21 |     if (kind === Kind.Book) sum += price;
   22 |     else sum += price + taxOf(price);

taxOf #1 cart.test.ts:10
   12 |     return one;
        returns 1 (time)

total #1 goes on
        sum = 16 (was 5)
   24 |   return sum as number;
        returns 16 (time)
`;
  assert.ok(traced.stderr.includes(expected), traced.stderr);
});

test("shows JSX as it is in the file, and watches an import", () => {
  assert.match(traced.stderr, /\nTotal #1 cart\.tsx:27\n {8}items = \[\]\n(.*\n){2,3} {3}29 \| {3}return \( \.\.\.\n/);
  assert.match(traced.stderr, /\n {8}typeof taxOf = 'function'\n {8}items\.length = 0\n/);
});

test("shows the code of vi.hoisted, which runs first", () => {
  assert.ok(traced.stderr.includes("cart.test.ts:5\n    7 |   return 1;\n        returns 1 (time)\n"));
});

test("says that a loop is still running before the test ends", () => {
  assert.match(traced.stderr, /waitFor #1 goes on\n {8}\.\.\. lines 44 to 45, [\d,]+ more times and still running\n/);
});

test("the tests have the same results and errors", () => {
  const withoutTimes = (text) => text.replaceAll(/\s*\(?\d[\d.]*m?s\b.*|^\s*(Start at|Duration).*/gm, "");
  const failure = (text) => text.slice(text.indexOf("Failed Tests")).replaceAll("\r\n", "\n");
  assert.match(plain.stdout, /1 failed \| 4 passed/);
  assert.match(plain.stderr, /cart\.tsx:38:40/);
  assert.equal(withoutTimes(failure(traced.stderr)), withoutTimes(failure(plain.stderr)));
  assert.equal(withoutTimes(failure(traced.stdout)), withoutTimes(failure(plain.stdout)));
});

test("follows the options also if Vitest already knows the files", () => {
  assert.match(short.stderr, /total ran 1 times\. From now on it only shows errors\./);
});
