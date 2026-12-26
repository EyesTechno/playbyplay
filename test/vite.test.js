import assert from "node:assert/strict";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { build, createServer } from "vite";
import playbyplay from "../src/vite.js";
import { temporaryFolder } from "./helpers.js";

const FILES = {
  "index.html": '<script type="module" src="/main.ts"></script>',
  "main.ts": "import { twice } from './twice'\nconsole.log(twice(2))",
  "twice.ts": "export function twice(value: number): number { 'use trace'; return value * 2 }",
  "plain.ts": "export const text = 'I say: use trace'",
  "wrong.js": "export function wrong(a) { 'use trace'; with (a) b }",
  "first.js":
    "import { early } from './second'\nexport { early }\nexport function late() { 'use trace'; return 'late' }",
  "second.js": "import { late } from './first'\nexport const early = late()",
};

function writeProject(t) {
  const root = temporaryFolder(t);
  for (const [name, text] of Object.entries(FILES)) writeFileSync(join(root, name), text);
  return root;
}

async function startVite(t, options) {
  const root = writeProject(t);
  const server = await createServer({
    root,
    configFile: false,
    logLevel: "silent",
    server: { middlewareMode: true, ws: false, watch: null },
    plugins: [playbyplay()],
    ...options,
  });
  t.after(() => server.close());
  return server;
}

test("gives the browser the trace, and a map of the file", async (t) => {
  const server = await startVite(t);
  const { code, map } = await server.transformRequest("/twice.ts");
  assert.match(code, /^;?import "\/@fs\/.*\/src\/vite-runtime\.js"/);
  assert.match(code, /"text":"export function twice\(value: number\): number/);
  assert.deepEqual(map.sourcesContent, [FILES["twice.ts"]]);

  const runtime = await server.transformRequest(code.match(/"(\/@fs\/.*?)"/)[1]);
  assert.doesNotMatch(runtime.code, /import .* from "node:/);
});

test("does not change the other files", async (t) => {
  const server = await startVite(t);
  const { code } = await server.transformRequest("/plain.ts");
  assert.doesNotMatch(code, /playbyplay/);
});

test("runs in Node.js, also if a circular import calls a function before its file starts", async (t) => {
  const server = await startVite(t);
  const { early } = await server.ssrLoadModule("/first.js");
  assert.equal(early, "late");
});

test("leaves the message about a wrong file to Vite", async (t) => {
  const plain = await startVite(t, { plugins: [] });
  const traced = await startVite(t);
  const messageOf = (server) =>
    server.ssrLoadModule("/wrong.js").then(
      () => assert.fail("it is wrong"),
      ({ message }) => message.replaceAll(server.config.root, ""),
    );
  assert.equal(await messageOf(traced), await messageOf(plain));
});

test("a build is the same as without the plugin", async (t) => {
  const root = writeProject(t);
  const buildWith = async (plugins, outDir) => {
    await build({ root, configFile: false, logLevel: "silent", plugins, build: { outDir, sourcemap: true } });
    const assets = join(root, outDir, "assets");
    return readdirSync(assets).map((name) => ({ name, text: readFileSync(join(assets, name), "utf8") }));
  };
  const plain = await buildWith([], "plain");
  assert.ok(plain.length >= 2);
  assert.deepEqual(await buildWith([playbyplay()], "traced"), plain);
});
