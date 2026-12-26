// The order of the steps of several async functions.
const log = [];
const tick = (name) => Promise.resolve().then(() => log.push(name));
async function work(name, rounds) {
  "use trace";
  log.push(`${name} starts`);
  for (let i = 0; i < rounds; i++) {
    await tick(`${name} ${i}`);
    log.push(`${name} after ${i}`);
  }
  return name;
}
const direct = async () => {
  "use trace";
  return Promise.resolve("direct");
};
const plain = async () => {
  "use trace";
  return "plain";
};
const nothing = async () => {
  "use trace";
};
const fails = async () => {
  "use trace";
  throw new Error("async");
};
const watch = (name, promise) => promise.then((value) => log.push(`${name}: ${value}`), (error) => log.push(`${name} failed: ${error.message}`));
await Promise.all([
  watch("a", work("a", 3)),
  watch("b", work("b", 2)),
  watch("c", direct()),
  watch("d", plain()),
  watch("e", nothing()),
  watch("f", fails()),
  tick("t1").then(() => tick("t2")).then(() => tick("t3")),
]);
console.log(log);
