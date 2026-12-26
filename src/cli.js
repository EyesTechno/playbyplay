import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { constants } from "node:os";
import { fileURLToPath } from "node:url";
import { isCount, OPTIONS } from "./settings.js";

const HELP = `Shows what the functions with 'use trace' do, line by line.

  playbyplay [options] app.js [arguments]
  playbyplay [options] --test

  'use trace'                          In a function, or at the start of a file for all of them
  'use trace: user.city, list.length'  Also shows these expressions
  'use trace if user.id === 3'         Only shows the calls for which this holds

  --repeat <number>  How many times a call shows the same line (10)
  --calls <number>   How many calls of each function it shows (50)
  --show-secrets     Also show variables with names such as password or token

The rest goes to Node.js as it is. The trace goes to stderr.
`;

const REGISTER = fileURLToPath(new URL("register.js", import.meta.url));
const USAGE_ERROR = 2;
// What a shell adds to the number of the signal that ended a program.
const SIGNAL_STATUS = 128;

export function main(args) {
  const { settings, rest, problem } = readArguments(args);
  if (problem) {
    fail(problem);
  } else if (rest.length === 0) {
    fail(`which file? For example: playbyplay app.js\n\n${HELP.trimEnd()}`);
  } else if (rest[0] === "--help" || rest[0] === "-h") {
    process.stdout.write(HELP);
  } else if (rest[0] === "--version") {
    process.stdout.write(`${readVersion()}\n`);
  } else {
    run(rest, settings);
  }
}

function fail(text) {
  process.stderr.write(`playbyplay: ${text}\n`);
  process.exitCode = USAGE_ERROR;
}

function readVersion() {
  const manifest = readFileSync(new URL("../package.json", import.meta.url), "utf8");
  return JSON.parse(manifest).version;
}

// Our options are the ones at the start. Everything after them is for Node.js.
function readArguments(args) {
  const settings = {};
  const rest = [...args];
  while (Object.hasOwn(OPTIONS, optionName(rest[0]))) {
    const option = optionName(rest[0]);
    const { variable, hasNumber } = OPTIONS[option];
    const value = hasNumber ? takeValue(rest) : takeFlag(rest);
    if (hasNumber && !isCount(value ?? "")) return { problem: `${option} needs a number from 1` };
    settings[variable] = value;
  }
  return { settings, rest };
}

const optionName = (argument = "") => argument.split("=")[0];

// `--repeat 100` or `--repeat=100`, as in Node.js.
function takeValue(rest) {
  const argument = rest.shift();
  const equals = argument.indexOf("=");
  return equals === -1 ? rest.shift() : argument.slice(equals + 1);
}

function takeFlag(rest) {
  rest.shift();
  return "1";
}

function run(args, settings) {
  // With --import, Node.js loads CommonJS programs in another way, which has bugs in some versions.
  const child = spawn(process.execPath, ["--require", REGISTER, ...args], {
    stdio: "inherit",
    env: { ...process.env, ...settings },
  });
  // The terminal sends Ctrl+C to both, and the program decides what to do with it.
  process.on("SIGINT", () => {});
  for (const signal of ["SIGTERM", "SIGHUP"]) process.on(signal, () => child.kill(signal));
  child.on("error", (error) => fail(error.message));
  child.on("exit", (code, signal) => {
    process.exitCode = code ?? SIGNAL_STATUS + constants.signals[signal];
  });
}
