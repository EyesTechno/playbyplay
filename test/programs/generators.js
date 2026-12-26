function* numbers(limit) {
  "use trace";
  try {
    for (let i = 0; i < limit; i++) {
      const got = yield i;
      if (got) console.log("got", got);
    }
    const other = yield* [10, 20];
    return "done", other;
  } catch (error) {
    yield `caught ${error}`;
  } finally {
    console.log("closed");
  }
}
const run = numbers(2);
console.log(run.next("ignored"), run.next("hello"), run.next(), run.next(), run.next(), run.next());
const early = numbers(5);
console.log(early.next(), early.return("early"), early.next());
const thrown = numbers(5);
console.log(thrown.next(), thrown.throw("problem"), thrown.next());
console.log([...numbers(3)], Object.prototype.toString.call(numbers));
const { iterator } = {
  *iterator() {
    "use trace";
    return yield (yield 1);
  },
};
console.log([...iterator()]);
async function* pages() {
  "use trace";
  for await (const page of [Promise.resolve(1), 2]) yield page * 2;
  return Promise.resolve("last");
}
const all = pages();
console.log(await all.next(), await all.next(), await all.next());
