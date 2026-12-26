// Takes the place of src/vite-runtime.js, to count what happens and not to write it.
import { afterAll } from "vitest";
import { OPEN } from "../src/names.js";
import { createCountingTracer, writeCounts } from "./count-events.js";

const tracers = new Map();

function open(describeFile) {
  if (!tracers.has(describeFile)) {
    const tracer = createCountingTracer();
    for (const site of describeFile().sites) tracer.addSite(site);
    tracers.set(describeFile, tracer);
  }
  return tracers.get(describeFile).enter;
}

if (!Object.hasOwn(globalThis, OPEN)) Object.defineProperty(globalThis, OPEN, { value: open });
afterAll(writeCounts);
