// The Vitest configuration of the package in the current folder, and the plugin with all the functions of the files in
// TRACED_FOLDERS if there are any.
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import playbyplay from "../src/vite.js";

const { TRACED_FOLDERS } = process.env;
const root = process.cwd();
const SETUP = join(import.meta.dirname, "vitest-setup.js");

// The Vite that the Vitest of the package uses.
function importVite() {
  const vitest = createRequire(join(root, "package.json")).resolve("vitest/package.json");
  const vite = dirname(createRequire(vitest).resolve("vite/package.json"));
  return import(pathToFileURL(join(vite, "dist", "node", "index.js")));
}

function traceAll(folders) {
  const plugin = playbyplay({ all: true });
  return {
    ...plugin,
    // With this tracer there, src/vite-runtime.js does not add its own.
    config: () => ({ test: { setupFiles: [SETUP] } }),
    transform(code, id) {
      const isTraced = folders.some((folder) => id.replaceAll("/", sep).startsWith(folder));
      return isTraced ? plugin.transform.call(this, code, id) : undefined;
    },
  };
}

export default async (env) => {
  const { loadConfigFromFile, mergeConfig } = await importVite();
  const file = readdirSync(root).find((name) => /^vitest\.config\.\w+$/.test(name));
  const { config } = file ? await loadConfigFromFile(env, join(root, file)) : { config: {} };
  return TRACED_FOLDERS ? mergeConfig(config, { plugins: [traceAll(TRACED_FOLDERS.split(","))] }) : config;
};
