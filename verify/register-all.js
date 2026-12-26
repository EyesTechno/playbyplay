// Traces all the functions of the files in TRACED_FOLDERS, separated by commas, and counts what happens.
import { registerHooks } from "node:module";
import { ENTER, rewrite } from "../src/core.js";
import { createCountingTracer, writeCounts } from "./count-events.js";

const folders = process.env.TRACED_FOLDERS.split(",");
const { addSite, enter } = createCountingTracer();
Object.defineProperty(globalThis, ENTER, { value: enter });

// The tests of lodash load it again after they remove parts of JavaScript that acorn needs.
const rewritten = new Map();

function rewriteAll(source, { url, format }) {
  if (rewritten.has(source)) return rewritten.get(source);
  const { code = source, problems } = rewrite(source, {
    file: url,
    addSite,
    sourceTypes: format && [format],
    all: true,
  });
  for (const problem of problems) console.error(problem);
  rewritten.set(source, code);
  return code;
}

registerHooks({
  load(url, context, nextLoad) {
    const loaded = nextLoad(url, context);
    const isCode = !loaded.format || loaded.format === "module" || loaded.format === "commonjs";
    const isTraced = folders.some((folder) => url.startsWith(`file://${folder}`));
    if (!isCode || !isTraced || !loaded.source) return loaded;
    const source = Buffer.from(loaded.source).toString();
    return { ...loaded, source: rewriteAll(source, { url, format: loaded.format }) };
  },
});

process.on("exit", writeCounts);
