// What `node --import playbyplay` loads. From here on, Node.js gives each file to `load` before it runs it.
import { registerHooks } from "node:module";
import { isatty } from "node:tty";
import { types } from "node:util";
import { createFormatter, createTracer, ENTER } from "./core.js";
import { traceModule } from "./module.js";
import { print } from "./output.js";
import { readSettings, wantsColors } from "./settings.js";

const STDERR = 2;

function register() {
  const format = createFormatter({ hasColors: wantsColors(process.env, isatty(STDERR)) });
  const tracer = createTracer({
    ...readSettings(process.env),
    isProxy: types.isProxy,
    // Tests can replace the clock.
    now: performance.now.bind(performance),
    onEvent: (event) => print(format(event)),
  });
  // Not enumerable, so that a program that lists its global variables does not find it.
  Object.defineProperty(globalThis, ENTER, { value: tracer.enter });
  registerHooks({
    load: (url, context, nextLoad) => traceModule(url, nextLoad(url, context), { addSite: tracer.addSite, print }),
  });
}

// It can be there twice, for example with the command and NODE_OPTIONS.
if (!Object.hasOwn(globalThis, ENTER)) register();
