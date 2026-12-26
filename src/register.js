// What `node --import playbyplay` loads. From here on, Node.js gives each file to `load` before it runs it.
import { registerHooks } from "node:module";
import { isatty } from "node:tty";
import { types } from "node:util";
import { threadId } from "node:worker_threads";
import { createFormatter, createTracer, ENTER } from "./core.js";
import { toJsonLine } from "./json-lines.js";
import { traceModule } from "./module.js";
import { openFile, print } from "./output.js";
import { readSettings, wantsColors } from "./settings.js";

const STDERR = 2;

function register() {
  const settings = readSettings(process.env);
  const tracer = createTracer({
    ...settings,
    isProxy: types.isProxy,
    // Tests can replace the clock.
    now: performance.now.bind(performance),
    onEvent: createEventWriter(settings),
  });
  // Not enumerable, so that a program that lists its global variables does not find it.
  Object.defineProperty(globalThis, ENTER, { value: tracer.enter });
  registerHooks({
    load: (url, context, nextLoad) => traceModule(url, nextLoad(url, context), { addSite: tracer.addSite, print }),
  });
}

function createEventWriter({ jsonFile }) {
  if (jsonFile) {
    const add = openFile(jsonFile);
    const source = { process: process.pid, thread: threadId };
    return (event) => add(toJsonLine(event, source));
  }
  const format = createFormatter({ hasColors: wantsColors(process.env, isatty(STDERR)) });
  return (event) => print(format(event));
}

// It can be there twice, for example with the command and NODE_OPTIONS.
if (!Object.hasOwn(globalThis, ENTER)) register();
