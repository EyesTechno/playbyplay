// The programs in test/programs do the same with and without a trace.
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { run } from "./helpers.js";

const folder = join(import.meta.dirname, "programs");
// Node.js 22 needs it before 22.18.
const types = process.features.typescript ? [] : ["--experimental-strip-types"];

// The steps inside Node.js are others if there is any hook, also without playbyplay.
const withoutNodeSteps = (text) => text.replaceAll(/^.*\bat .*node:.*\n/gm, "");

for (const name of readdirSync(folder).filter((name) => name.includes("."))) {
  const flags = name.endsWith("ts") ? types : [];
  const results = [];
  for (const isTraced of [false, true]) results.push(run([...flags, join(folder, name)], { isTraced }));
  const [plain, traced] = results;

  test(`${name} does the same with a trace`, () => {
    assert.equal(withoutNodeSteps(traced.stdout), withoutNodeSteps(plain.stdout));
    assert.equal(traced.status, plain.status);
    // No messages of playbyplay, and none of its files in a stack. The folder around can have the same name.
    assert.doesNotMatch(traced.stderr, /playbyplay: |\bsrc[\\/][\w-]+\.js:\d|cannot be shown/);
    assert.match(traced.stderr, /returns|throws|stops early|\d \|/);
  });
}

test("an error that ends the program has the same stack", () => {
  const [plain, traced] = [false, true].map((isTraced) => {
    return withoutNodeSteps(run([join(folder, "crash.js")], { isTraced }).stderr);
  });
  const stack = plain.slice(plain.indexOf("TypeError:"));
  assert.ok(stack.includes("crash.js:5:15"));
  assert.ok(traced.endsWith(stack));
});
