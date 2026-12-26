// Compares one random program at a time. See fuzz.js.
import { parentPort } from "node:worker_threads";
import { createTracer, ENTER, rewrite } from "../src/core.js";
import { makeProgram } from "./random-program.js";

// How often a program can call `say`, so that all of them end.
const FUEL = 400;
const PLACE = /<anonymous>:(\d+)/g;

let counts;
let comparison;

// The text of a traced function is different, and the README says so.
Function.prototype.toString = () => "function";

// The programs can leave promises without an answer, but this file cannot.
process.on("unhandledRejection", (reason, promise) => {
  if (promise === comparison) throw reason;
});

parentPort.on("message", (seed) => {
  comparison = compare(seed);
});

async function compare(seed) {
  counts = { functions: 0, events: 0, errors: 0 };
  const source = makeProgram(seed);
  if (!isValid(source)) {
    parentPort.postMessage({ invalid: 1 });
    return;
  }
  const { code } = rewrite(source, {
    file: "random.js",
    addSite: startTracer(),
    // Without `import`, as in new Function.
    sourceTypes: ["commonjs"],
    all: true,
  });
  const plain = await run(source);
  const traced = await run(code);
  if (plain === traced) {
    parentPort.postMessage({ same: 1, ...counts });
    return;
  }
  const title = `Seed ${seed} does something else.`;
  const difference = [title, source, "--- without", plain, "--- with", traced, "--- code", code].join("\n\n");
  parentPort.postMessage({ difference });
}

// A new one for each program, because it remembers all the code that it saw.
function startTracer() {
  const tracer = createTracer({ onEvent: () => counts.events++ });
  globalThis[ENTER] = (...args) => {
    counts.functions++;
    return tracer.enter(...args);
  };
  return tracer.addSite;
}

function isValid(source) {
  try {
    new Function("say", source);
    return true;
  } catch {
    return false;
  }
}

// Returns everything that the program does in order, with the lines where it does it.
async function run(code) {
  const log = [];
  const say = (value) => {
    if (log.length > FUEL) throw new Error("out of fuel");
    const caller = new Error().stack.split("\n")[2];
    log.push(`${describe(value)} ${places(caller)}`);
    return value;
  };
  try {
    new Function("say", code)(say);
  } catch (error) {
    counts.errors++;
    log.push(`${error} ${places(error?.stack)}`);
  }
  // Some functions are still waiting.
  for (let round = 0; round < 3; round++) await new Promise(setImmediate);
  return log.join("\n");
}

const describe = (value) => (typeof value === "function" ? `function ${value.name} ${value.length}` : String(value));

const places = (stack) => String(stack).match(PLACE)?.join() ?? "";
