// Makes random programs, runs each with and without a trace, and stops at the first one that does something else.
//
//   node verify/fuzz.js [programs] [first seed]
import { availableParallelism } from "node:os";
import { Worker } from "node:worker_threads";

const PATIENCE_MILLISECONDS = 5000;
const MAX_MEGABYTES = 500;

const programs = Number(process.argv[2] ?? 10_000);
const firstSeed = Number(process.argv[3] ?? 1);
const lastSeed = firstSeed + programs - 1;

const totals = { same: 0, invalid: 0, endless: 0, functions: 0, events: 0, errors: 0 };
let nextSeed = firstSeed;

// If a program never ends, the worker stops and another one goes on.
async function compareAll() {
  while (nextSeed <= lastSeed) await runWorker();
}

function runWorker() {
  const url = new URL("fuzz-worker.js", import.meta.url);
  const worker = new Worker(url, { resourceLimits: { maxOldGenerationSizeMb: MAX_MEGABYTES } });
  let timer;

  let seed;

  const giveUp = () => {
    console.log(`Seed ${seed} does not end.`);
    totals.endless++;
    worker.terminate();
  };
  const sendNext = () => {
    clearTimeout(timer);
    if (nextSeed > lastSeed) {
      worker.terminate();
      return;
    }
    seed = nextSeed;
    nextSeed++;
    worker.postMessage(seed);
    timer = setTimeout(giveUp, PATIENCE_MILLISECONDS);
  };

  worker.on("message", (result) => {
    addResult(result);
    sendNext();
  });
  sendNext();
  return new Promise((resolve, reject) => {
    worker.once("error", (error) => {
      if (error.code === "ERR_WORKER_OUT_OF_MEMORY") giveUp();
      else reject(error);
    });
    worker.once("exit", resolve);
  });
}

function addResult({ difference, ...counts }) {
  if (difference) {
    console.log(difference);
    process.exit(1);
  }
  for (const [name, count] of Object.entries(counts)) totals[name] += count;
}

await Promise.all(Array.from({ length: availableParallelism() }, compareAll));
console.log(totals);
