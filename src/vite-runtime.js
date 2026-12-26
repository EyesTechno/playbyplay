// The tracer for code that comes from Vite. It runs in Node.js, with Vitest or not, and in browsers.
import { toConsoleArguments } from "./console-colors.js";
import { createFormatter } from "./format.js";
import { toJsonLine } from "./json-lines.js";
import { OPEN } from "./names.js";
import { watchProxies } from "./proxies.js";
import { createTracer } from "./tracer.js";

const STDERR = 2;

// Undefined in browsers.
const getNodeModule = globalThis.process?.getBuiltinModule;
const nodeTypes = getNodeModule?.("node:util").types;
const { appendFileSync, writeSync } = getNodeModule?.("node:fs") ?? {};

// Tests can replace the console and the clock, so it takes them before.
const { console, performance } = globalThis;
const logInNode = console.error.bind(console);
const logInBrowser = console.log.bind(console);
const now = performance.now.bind(performance);

function install() {
  const isProxy = nodeTypes?.isProxy ?? watchProxies();
  const enterOfFiles = new WeakMap();
  let write;

  // Returns the function that starts a call of a function in the file that `describeFile` describes.
  const open = (describeFile) => {
    const known = enterOfFiles.get(describeFile);
    if (known) return known;
    const { settings, sites } = describeFile();
    // Only one for all the files, because it remembers the last call.
    write ??= createWriter(settings);
    const tracer = createTracer({ ...settings, isProxy, now, onEvent: write });
    for (const site of sites) tracer.addSite(site);
    enterOfFiles.set(describeFile, tracer.enter);
    return tracer.enter;
  };
  // Not enumerable, so that a program that lists its global variables does not find it.
  Object.defineProperty(globalThis, OPEN, { value: open });
}

function createWriter({ hasColors, jsonFile }) {
  if (jsonFile && nodeTypes) return createJsonWriter(jsonFile);
  const format = createFormatter({ hasColors: hasColors || !nodeTypes });
  // The console ends the line itself.
  const formatLine = (event) => format(event).slice(0, -1);
  if (!nodeTypes) return (event) => logInBrowser(...toConsoleArguments(formatLine(event)));
  return (event) => {
    if (event.isRunning) writeNow(event);
    else logInNode(formatLine(event));
  };
}

function createJsonWriter(file) {
  const source = { process: process.pid, thread: getNodeModule("node:worker_threads").threadId };
  return (event) => appendFileSync(file, toJsonLine(event, source));
}

// Vitest shows what goes to the console when the test lets it, and an endless loop never does.
function writeNow(event) {
  writeSync(STDERR, `\n${createFormatter()(event)}`);
}

// It can be there twice, because Vitest also loads it before the tests.
if (!Object.hasOwn(globalThis, OPEN)) install();
