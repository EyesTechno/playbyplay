import assert from "node:assert/strict";
import { test } from "node:test";
import { createTracer, rewrite } from "../src/core.js";

const LOOP = `function count(rounds, onRound) {
  'use trace'
  for (let i = 0; i < rounds; i++) {
    onRound(i)
  }
}
return count`;

// Runs LOOP with a clock that only goes on when `onRound` says so. Returns the events, and how often it asked the time.
function countRounds(rounds, onRound) {
  const events = [];
  const clock = { time: 0, reads: 0 };
  const now = () => {
    clock.reads++;
    return clock.time;
  };
  const tracer = createTracer({ now, onEvent: (event) => events.push(event) });
  const { code } = rewrite(LOOP, { file: "app.js", addSite: tracer.addSite, sourceTypes: ["commonjs"] });
  const count = new Function("__playbyplay__", code)(tracer.enter);
  try {
    count(rounds, (round) => onRound(round, clock));
  } catch {
    // The events have it.
  }
  return { events, reads: clock.reads };
}

test("asks for the time once for each line that is not shown", () => {
  const few = countRounds(100, () => {}).reads;
  const many = countRounds(1100, () => {}).reads;
  const linesOfRound = 2;
  assert.equal(many - few, 1000 * linesOfRound);
});

test("says how long the line with the error took, and not the ones before it", () => {
  const { events } = countRounds(100, (round, clock) => {
    clock.time += round === 50 ? 30 : 5;
    if (round === 50) throw new Error("no");
  });
  assert.deepEqual(events.filter(({ type }) => type === "slow").map(({ milliseconds }) => milliseconds), [30]);
});
