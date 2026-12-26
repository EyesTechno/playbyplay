import { join } from "node:path";

//   folders    the code to trace
//   hasBuild   if that code is made from other files
//   manager    what installs it, if it is not npm
//   args       what starts the tests
//   settings   for the trace, as environment variables
//   summary    finds the results in what they write
const NODE_TEST = /^. (tests|pass|fail) \d+$/gm;
const MOCHA = /\d+ (passing|failing|pending)/g;
const VITEST = /^ +(Tests|Test Files|Snapshots|Errors) .*$/gm;
const VITEST_CONFIG = join(import.meta.dirname, "vitest-config.js");

const vitest = (...args) => ["node_modules/vitest/vitest.mjs", "run", "--config", VITEST_CONFIG, ...args];

export const PACKAGES = [
  {
    name: "acorn",
    repository: "acornjs/acorn",
    tag: "8.15.0",
    folders: ["acorn/dist/", "acorn-loose/dist/", "acorn-walk/dist/"],
    hasBuild: true,
    args: ["test/run.js"],
    summary: /Total: .*/g,
  },
  {
    name: "express",
    repository: "expressjs/express",
    tag: "v5.1.0",
    folders: ["lib/", "index.js"],
    args: [
      "node_modules/mocha/bin/_mocha",
      "--require",
      "test/support/env",
      "--reporter",
      "dot",
      "--check-leaks",
      "test/",
      "test/acceptance/",
    ],
    summary: MOCHA,
  },
  {
    name: "marked",
    repository: "markedjs/marked",
    tag: "v15.0.0",
    folders: ["lib/"],
    hasBuild: true,
    args: ["--test", "test/run-spec-tests.js", "test/unit/*.test.js"],
    summary: NODE_TEST,
  },
  {
    name: "qs",
    repository: "ljharb/qs",
    tag: "v6.14.0",
    folders: ["lib/"],
    args: ["node_modules/tape/bin/tape", "test/*.js"],
    summary: /^# (tests|pass|fail) +\d+$/gm,
  },
  {
    name: "lodash",
    repository: "lodash/lodash",
    tag: "4.17.21",
    folders: ["lodash.js"],
    args: ["test/test"],
    summary: /(PASS|FAIL): \d+.*TOTAL: \d+/g,
  },
  {
    name: "semver",
    repository: "npm/node-semver",
    tag: "v7.7.2",
    folders: ["classes/", "functions/", "internal/", "ranges/"],
    args: ["node_modules/tap/bin/run.js", "--no-coverage", "test/"],
    summary: /^(1\.\.\d+|# failed.*)$/gm,
  },
  {
    name: "js-yaml",
    repository: "nodeca/js-yaml",
    tag: "4.1.0",
    folders: ["lib/", "index.js"],
    args: ["node_modules/mocha/bin/_mocha", "--reporter", "dot"],
    summary: MOCHA,
  },
  {
    name: "fuse",
    repository: "krisk/Fuse",
    tag: "v7.5.0",
    folders: ["src/"],
    args: vitest(),
    summary: VITEST,
  },
  {
    name: "immer",
    repository: "immerjs/immer",
    tag: "v11.2.26",
    manager: "yarn",
    folders: ["src/"],
    args: vitest(),
    summary: VITEST,
  },
  {
    name: "ufo",
    repository: "unjs/ufo",
    tag: "v1.6.4",
    manager: "pnpm",
    folders: ["src/"],
    args: vitest(),
    summary: VITEST,
  },
  {
    name: "vue",
    repository: "vuejs/core",
    tag: "v3.5.48",
    manager: "pnpm",
    folders: ["packages/"],
    // Some of its tests wait only 5 ms for something else to end, which the whole trace is too slow for.
    settings: { PLAYBYPLAY_CALLS: "1", PLAYBYPLAY_REPEAT: "1" },
    args: vitest("--project", "unit", "--project", "unit-gc", "--project", "unit-jsdom"),
    summary: VITEST,
  },
  {
    name: "zustand",
    repository: "pmndrs/zustand",
    tag: "v5.1.1",
    manager: "pnpm",
    folders: ["src/"],
    args: vitest(),
    summary: VITEST,
  },
];
