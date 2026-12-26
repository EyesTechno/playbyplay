// The order in which the parts of a line run.
const log = [];
const say = (name, value = name) => {
  log.push(name);
  return value;
};
function order(a = say("default")) {
  "use trace";
  const object = { [say("key")]: say("value"), ...{ rest: say("spread") } };
  object[say("target")] = say("assigned");
  const list = [say("one"), ...[say("two")], say("three")];
  say("call", (...values) => values.length)(say("first"), say("second"));
  let count = 0;
  count += (count = 5, say("sum", 3));
  const text = `${say("start")}-${say("end")}`;
  const skipped = null?.[say("never")];
  const chosen = say("no", false) ? say("yes") : say("else");
  if (say("a", false) || say("b", 0) || say("c", true)) say("inside");
  else say("outside");
  for (say("init"); say("test", count++ < 7); say("update")) say("body");
  while (say("while", count++ < 10)) say("while body");
  do say("do body"); while (say("do test", count++ < 12));
  return say("return 1"), say("return 2"), [a, object, list, count, text, skipped, chosen];
}
console.log(order(), log.join());
