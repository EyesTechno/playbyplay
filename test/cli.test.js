import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { isSupported } from "../src/node.js";
import { REGISTER, run, temporaryFolder } from "./helpers.js";

const PROGRAM = join(import.meta.dirname, "..", "bin", "playbyplay.js");
const playbyplay = (args, options) => run([PROGRAM, ...args], { isTraced: false, ...options });

function writeProgram(t, source, name = "app.mjs") {
  const cwd = temporaryFolder(t);
  writeFileSync(join(cwd, name), source);
  return cwd;
}

test("runs a program with its arguments, output and status", (t) => {
  const cwd = writeProgram(t, "(() => { 'use trace' })(); console.log(process.argv.slice(2)); process.exitCode = 3");
  const { status, stdout, stderr } = playbyplay(["app.mjs", "--calls", "x"], { cwd });
  assert.equal(status, 3);
  assert.equal(stdout, "[ '--calls', 'x' ]\n");
  assert.match(stderr, /^\(anonymous\) #1 app\.mjs:1\n/);
});

test("gives the options before the file to the trace", (t) => {
  const cwd = writeProgram(t, "((token) => { 'use trace'; for (;;) if (token++ > 3) break })(1)");
  const { stderr } = playbyplay(["--show-secrets", "--repeat", "2", "app.mjs"], { cwd });
  assert.match(stderr, /token = 1\n/);
  assert.match(stderr, /more times/);
});

test("takes the value of an option after a space or an equals sign", (t) => {
  const cwd = writeProgram(t, "const f = () => { 'use trace' }; f(); f(); f()");
  for (const option of [["--calls", "2"], ["--calls=2"]]) {
    assert.match(playbyplay([...option, "app.mjs"], { cwd }).stderr, /f ran 2 times/);
  }
  assert.match(playbyplay(["--calls=", "app.mjs"], { cwd }).stderr, /--calls needs a number/);
});

test("writes a trace for other programs, with the one of its processes", (t) => {
  const source = `import { fork } from 'node:child_process'
const twice = (n) => { 'use trace'; return n * 2 }
twice(2)
process.chdir('/')
if (!process.argv[2]) fork(process.argv[1], ['child'])`;
  const cwd = writeProgram(t, source);
  const file = join(cwd, "trace.jsonl");
  writeFileSync(file, "old");
  const { stderr, status } = playbyplay(["--json", "trace.jsonl", "app.mjs"], { cwd });
  assert.deepEqual({ stderr, status }, { stderr: "", status: 0 });

  const lines = readFileSync(file, "utf8").trim().split("\n");
  // Any line can be slow on a busy computer.
  const events = lines.map((line) => JSON.parse(line)).filter(({ type }) => type !== "slow");
  assert.deepEqual(events.slice(0, 4).map(({ type }) => type), ["call", "variable", "line", "return"]);
  const [{ process: parent, ...call }] = events;
  assert.deepEqual(call, { thread: 0, type: "call", call: { name: "twice", number: 1, file: "app.mjs", line: 2 } });
  assert.equal(events.filter(({ process }) => process !== parent).length, 4);
});

test("explains what is wrong", () => {
  assert.match(playbyplay([]).stderr, /which file\?/);
  assert.match(playbyplay(["--repeat", "app.js"]).stderr, /--repeat needs a number/);
  assert.equal(playbyplay(["--calls", "0", "app.js"]).status, 2);
  assert.match(playbyplay(["--json"]).stderr, /--json needs a file/);
  assert.match(playbyplay(["--json", "no/folder/trace.jsonl", "app.js"]).stderr, /no such file or directory/);
  assert.match(playbyplay(["--help"]).stdout, /--show-secrets/);
  assert.match(playbyplay(["--version"]).stdout, /^\d+\.\d+\.\d+\n$/);
});

test("works with --import and the name of the package", (t) => {
  const cwd = writeProgram(t, "(() => { 'use trace' })()");
  mkdirSync(join(cwd, "node_modules"));
  symlinkSync(join(import.meta.dirname, ".."), join(cwd, "node_modules", "playbyplay"), "junction");
  const { stderr } = run(["--import", "playbyplay", "app.mjs"], { cwd, isTraced: false });
  assert.match(stderr, /returns undefined/);
});

test("works with node --test", (t) => {
  const source = `import { test } from 'node:test'
test('adds', () => {
  'use trace'
  const sum = 1 + 1
})`;
  const cwd = writeProgram(t, source, "sum.test.mjs");
  const { status, stdout, stderr } = playbyplay(["--test"], { cwd });
  assert.equal(status, 0);
  assert.match(stdout + stderr, /sum = 2/);
});

test("without playbyplay the directive does nothing", (t) => {
  const cwd = writeProgram(t, "(() => { 'use trace'; console.log(1) })()");
  assert.deepEqual({ ...run(["app.mjs"], { cwd, isTraced: false }), pid: 0, output: 0 }, {
    status: 0,
    signal: null,
    stdout: "1\n",
    stderr: "",
    pid: 0,
    output: 0,
  });
});

test("also works in workers and other processes, and if it is there twice", (t) => {
  const source = `import { fork } from 'node:child_process'
import { isMainThread, Worker } from 'node:worker_threads'
function hello() { 'use trace' }
hello()
if (isMainThread && process.argv[2] !== 'child') {
  new Worker(new URL(import.meta.url)).on('exit', () => fork(process.argv[1], ['child']))
}`;
  const cwd = writeProgram(t, source);
  const { stderr } = run(["--import", pathToFileURL(REGISTER).href, "app.mjs"], { cwd });
  assert.equal(stderr.match(/hello #1 app\.mjs:3/g).length, 2);
  assert.equal(stderr.match(/hello #1 worker 1, app\.mjs:3/g).length, 1);
});

test("a file with a mistake fails as without playbyplay", (t) => {
  const cwd = writeProgram(t, "function f() { 'use trace'; let a; let a }");
  const { status, stderr } = run(["app.mjs"], { cwd });
  assert.equal(status, 1);
  assert.match(stderr, /^playbyplay: app\.mjs: cannot trace this file: /);
  assert.match(stderr, /SyntaxError: Identifier 'a' has already been declared/);
});

test("the program goes on if nobody reads the trace", async (t) => {
  const source = "for (let i = 0; i < 3000; i++) (() => { 'use trace' })(); console.log('end')";
  const cwd = writeProgram(t, source);
  const env = { ...process.env, PLAYBYPLAY_CALLS: "3000" };
  const child = spawn(process.execPath, ["--require", REGISTER, "app.mjs"], { cwd, env });
  child.stderr.destroy();
  const [[output], [status]] = await Promise.all([once(child.stdout, "data"), once(child, "exit")]);
  assert.equal(String(output), "end\n");
  assert.equal(status, 0);
});

test("ends with the signal of the program", { skip: process.platform === "win32" }, (t) => {
  const cwd = writeProgram(t, "process.kill(process.pid, 'SIGKILL')");
  assert.equal(spawnSync(process.execPath, [PROGRAM, "app.mjs"], { cwd }).status, 137);
});

test("knows which versions of Node.js have what it needs", () => {
  assert.deepEqual(["20.19.0", "22.14.0", "23.4.0"].map(isSupported), [false, false, false]);
  assert.deepEqual(["22.15.0", "23.5.0", "24.0.0"].map(isSupported), [true, true, true]);
});
