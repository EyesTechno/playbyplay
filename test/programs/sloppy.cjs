var let = 1, async = 2, yield = 3, of = [4];
function strangeNames(await, static) {
  "use trace";
  var get = let + async;
  let = get;
  for (async in { a: 1 }) yield += 1;
  for (var x of of) get += x;
  undeclared = get;
  if (get) function inIf() {}
  a: function labelled() {}
  delete globalThis.undeclared;
  return [get, let, async, yield, await, static, typeof inIf, typeof labelled, eval("get + 1"), eval("var made = 5; made"), made];
}
console.log(strangeNames(8, 9));
console.log(function () { "use trace"; return typeof this }.toString().length > 0);
