// How much slower a function is with a trace. Start it with playbyplay, and without the trace on the screen:
//
//   node bin/playbyplay.js verify/speed.js 2> trace.txt
const ROUNDS = 1_000_000;
const CALLS = 50;

function plainLoop(rounds) {
  let sum = 0;
  for (let i = 0; i < rounds; i++) {
    sum += i % 7;
  }
  return sum;
}

function tracedLoop(rounds) {
  "use trace";
  let sum = 0;
  for (let i = 0; i < rounds; i++) {
    sum += i % 7;
  }
  return sum;
}

function tracedCall(value) {
  "use trace";
  const user = { id: value, tags: ["a", "b"] };
  user.tags.push("c");
  return user;
}

function measure(run) {
  const start = performance.now();
  run();
  return performance.now() - start;
}

// The first time, Node.js did not make the function fast yet.
measure(() => plainLoop(ROUNDS));
const plain = measure(() => plainLoop(ROUNDS));
const traced = measure(() => tracedLoop(ROUNDS));
const calls = measure(() => {
  for (let i = 0; i < CALLS; i++) tracedCall(i);
});

console.log(`Loop of ${ROUNDS} rounds: ${plain.toFixed(1)} ms, and ${traced.toFixed(0)} ms with a trace`);
console.log(`Each round that is not shown: ${((traced / ROUNDS) * 1e6).toFixed(0)} ns`);
console.log(`Each call that is shown, with 8 lines of text: ${((calls / CALLS) * 1000).toFixed(0)} microseconds`);
