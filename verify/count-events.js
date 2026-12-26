// Makes the trace of all the calls without writing it, and adds how many functions, calls and events there were to the
// file TRACED_COUNTS.
import { appendFileSync } from "node:fs";
import { types } from "node:util";
import { createFormatter, createTracer } from "../src/core.js";
import { readSettings } from "../src/settings.js";

// Tests can replace it.
const write = appendFileSync;
const format = createFormatter({ hasColors: true });
let counts = { functions: 0, calls: 0, events: 0, characters: 0 };

// The same as createTracer(), and it counts.
export function createCountingTracer() {
  const tracer = createTracer({
    ...readSettings(process.env),
    isProxy: types.isProxy,
    onEvent: (event) => {
      counts.events++;
      counts.characters += format(event).length;
    },
  });
  return {
    addSite(site) {
      // Only the first site of each function has a name.
      if (site.name) counts.functions++;
      return tracer.addSite(site);
    },
    enter(...args) {
      counts.calls++;
      return tracer.enter(...args);
    },
  };
}

export function writeCounts() {
  write(process.env.TRACED_COUNTS, `${JSON.stringify(counts)}\n`);
  counts = { functions: 0, calls: 0, events: 0, characters: 0 };
}
