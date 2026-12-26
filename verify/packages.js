// Runs the tests of well-known packages with and without a trace of all their functions, and compares the results.
// It runs code of other people, so it is for a container. The first step needs internet, and the second one does not:
//
//   node verify/packages.js install <folder>
//   node verify/packages.js test <folder>
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { PACKAGES } from "./package-list.js";

const REGISTER = join(import.meta.dirname, "register-all.js");
const MAX_BYTES = 1e9;

function run(command, args, options) {
  return spawnSync(command, args, { encoding: "utf8", maxBuffer: MAX_BYTES, ...options });
}

function runOrStop(command, args, options) {
  const { status, stderr } = run(command, args, options);
  if (status !== 0) throw new Error(`${command} ${args.join(" ")} failed: ${stderr}`);
}

function install({ name, repository, tag, manager, hasBuild }, folder) {
  const target = join(folder, name);
  if (existsSync(target)) return;
  runOrStop("git", ["clone", "-q", "--depth", "1", "--branch", tag, `https://github.com/${repository}`, target]);
  if (manager) runOrStop("npx", ["--yes", manager, "install", "--ignore-scripts"], { cwd: target });
  else runOrStop("npm", ["install", "--ignore-scripts", "--no-audit", "--no-fund"], { cwd: target });
  if (hasBuild) runOrStop("npm", ["run", "build"], { cwd: target });
}

function test({ name, folders, args, settings, summary }, folder) {
  const cwd = join(folder, name);
  const countsFile = join(folder, `${name}.counts`);
  rmSync(countsFile, { force: true });

  const plainEnv = { ...process.env, NO_COLOR: "1" };
  const plain = runTests(args, { cwd, env: plainEnv });
  const env = {
    ...plainEnv,
    ...settings,
    NODE_OPTIONS: `--import=${REGISTER}`,
    TRACED_FOLDERS: folders.map((traced) => join(cwd, traced)).join(),
    TRACED_COUNTS: countsFile,
  };
  const traced = runTests(args, { cwd, env });

  console.log(`\n${name}`);
  console.log("  without", describe(plain, summary));
  console.log("  with   ", describe(traced, summary));
  console.log("         ", addCounts(countsFile));
  if (process.env.SHOW) console.log(traced.stdout.slice(-Number(process.env.SHOW)), traced.stderr.slice(-2000));
}

function runTests(args, options) {
  const start = performance.now();
  const result = run(process.execPath, args, options);
  return { ...result, seconds: (performance.now() - start) / 1000 };
}

function describe({ status, stdout, stderr, seconds }, summary) {
  const results = `${stdout}\n${stderr}`.match(summary) ?? ["no summary"];
  return `status ${status}, ${results.join(", ").replaceAll(/\s+/g, " ")}, ${seconds.toFixed(1)} s`;
}

function addCounts(file) {
  const totals = {};
  for (const line of readFileSync(file, "utf8").trim().split("\n")) {
    for (const [name, count] of Object.entries(JSON.parse(line))) totals[name] = (totals[name] ?? 0) + count;
  }
  return totals;
}

const [step, folder, only] = process.argv.slice(2);
const steps = { install, test };
for (const item of PACKAGES) {
  if (!only || item.name === only) steps[step](item, resolve(folder));
}
