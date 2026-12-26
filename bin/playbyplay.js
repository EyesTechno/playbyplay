#!/usr/bin/env node
import { isSupported } from "../src/node.js";

if (isSupported(process.versions.node)) {
  // Only here, because older versions cannot load it.
  const { main } = await import("../src/cli.js");
  main(process.argv.slice(2));
} else {
  process.stderr.write(`playbyplay needs Node.js 22.15 or later, and this is ${process.version}.\n`);
  process.exitCode = 2;
}
