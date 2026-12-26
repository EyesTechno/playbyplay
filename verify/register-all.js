// Traces all the functions of the files in TRACED_FOLDERS, separated by commas, and writes nothing. Each process adds
// how many functions, calls and events it had to the file TRACED_COUNTS.
import { appendFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { types } from "node:util";
import { createFormatter, createTracer, ENTER, rewrite } from "../src/core.js";

const { TRACED_FOLDERS, TRACED_COUNTS } = process.env;
const folders = TRACED_FOLDERS.split(",");
const counts = { functions: 0, calls: 0, events: 0, characters: 0 };

const format = createFormatter({ hasColors: true });
const tracer = createTracer({
  isProxy: types.isProxy,
  onEvent: (event) => {
    counts.events++;
    counts.characters += format(event).length;
  },
});

const addSite = (site) => {
  // Only the first site of each function has a name.
  if (site.name) counts.functions++;
  return tracer.addSite(site);
};

const enter = (...args) => {
  counts.calls++;
  return tracer.enter(...args);
};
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

const write = appendFileSync;
process.on("exit", () => write(TRACED_COUNTS, `${JSON.stringify(counts)}\n`));
