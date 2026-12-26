// The plugin for Vite and Vitest. The code runs in other processes, or in a browser, so each file with a trace takes
// with it what the tracer needs to know, and imports vite-runtime.js, which has the tracer.
import { isatty } from "node:tty";
import { fileURLToPath } from "node:url";
import { rewrite } from "./core.js";
import { DESCRIBE_FILE, OPEN } from "./names.js";
import { createPlaceFinder } from "./original-place.js";
import { readSettings, wantsColors } from "./settings.js";
import { shortPath } from "./short-path.js";

const RUNTIME = "playbyplay/vite-runtime";
const RUNTIME_FILE = fileURLToPath(new URL("vite-runtime.js", import.meta.url)).replaceAll("\\", "/");
const STDERR = 2;

const hasDirective = (code) => code.includes("use trace");

// `all` traces all the functions, for tests.
export default function playbyplay({ all = false } = {}) {
  return {
    name: "playbyplay",
    // Never in a build.
    apply: "serve",
    // After the plugins that turn TypeScript, JSX and others into JavaScript.
    enforce: "post",

    // Vitest runs the code of vi.hoisted() before the imports of its file, but after these files.
    config: () => ({ test: { setupFiles: [RUNTIME_FILE] } }),

    // Vitest 5 keeps the code of each file for the next time, and the options could be others then. Vitest 4 calls it
    // experimental, and older ones do not have it.
    configureVitest({ defineCacheKeyGenerator, experimental_defineCacheKeyGenerator }) {
      const define = defineCacheKeyGenerator ?? experimental_defineCacheKeyGenerator;
      // With `false`, it does not keep the file.
      define?.(({ sourceCode }) => (all || hasDirective(sourceCode) ? false : undefined));
    },

    // Before Vite looks for it in the packages of the person.
    resolveId: { order: "pre", handler: (id) => (id === RUNTIME ? RUNTIME_FILE : undefined) },

    transform(code, id) {
      // Most files end here, without reading their syntax.
      if (!all && !hasDirective(code)) return undefined;
      const file = shortPath(id.split("?")[0]);
      try {
        const { problems, ...result } = traceFile(code, { file, all, map: this.getCombinedSourcemap() });
        for (const problem of problems) this.warn(problem);
        return result.code === undefined ? undefined : result;
      } catch (error) {
        // If the file is wrong, Vite will say it better. If not, it runs without a trace.
        this.warn(`${file}: cannot trace this file: ${error.message}`);
        return undefined;
      }
    },
  };
}

function traceFile(code, { file, all, map }) {
  const sites = [];
  const { code: traced, ...result } = rewrite(code, {
    file,
    ...findOriginal(code, map),
    addSite: (site) => sites.push(site) - 1,
    sourceTypes: ["module"],
    enter: `${OPEN}(${DESCRIBE_FILE})`,
    start: `;import ${JSON.stringify(RUNTIME)};`,
    hasMap: true,
    all,
  });
  if (traced === undefined) return result;
  const description = JSON.stringify({ settings: findSettings(), sites });
  // In a circular import, other files can call a function of this one before its first line runs. A function works from
  // the start, and a variable would not.
  return { ...result, code: `${traced}\nfunction ${DESCRIBE_FILE}(){return ${description}}\n` };
}

// What the person wrote. A file that was already made from several others is shown as it is.
function findOriginal(code, map) {
  const [original, ...others] = map.sourcesContent ?? [];
  if (typeof original !== "string" || others.length > 0) return {};
  return { original, findPlace: createPlaceFinder({ code, original, map }) };
}

const findSettings = () => ({
  ...readSettings(process.env),
  hasColors: wantsColors(process.env, isatty(STDERR)),
});
