import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const REGISTER = join(import.meta.dirname, "..", "src", "register.js");

// Without what the tests around, or the person who runs them, could have set.
const { NODE_OPTIONS, NODE_TEST_CONTEXT, NO_COLOR, FORCE_COLOR, ...clean } = process.env;

export function run(args, { isTraced = true, env = {}, cwd } = {}) {
  return spawnSync(process.execPath, [...(isTraced ? ["--require", REGISTER] : []), ...args], {
    cwd,
    env: { ...clean, ...env },
    encoding: "utf8",
    maxBuffer: 1e9,
  });
}

export function temporaryFolder(t) {
  const folder = mkdtempSync(join(tmpdir(), "playbyplay-"));
  t.after(() => rmSync(folder, { recursive: true, force: true, maxRetries: 5 }));
  return folder;
}

// Any line can be slow on a busy computer, and then the trace says so in a line of its own.
const SLOW_LINE = /^ {8}took \d[\d.]* m?s\r?\n/gm;

export function withoutTimes(trace) {
  return trace.replace(SLOW_LINE, "").replace(/\(\d[\d.]* m?s\)/g, "(time)");
}

// Runs a program and returns its trace, without the times.
export function trace(t, source, { name = "app.mjs", args = [], ...options } = {}) {
  const folder = temporaryFolder(t);
  writeFileSync(join(folder, name), source);
  const result = run([...args, name], { cwd: folder, ...options });
  return { ...result, trace: withoutTimes(result.stderr) };
}
