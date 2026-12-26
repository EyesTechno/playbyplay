const seen = [];
const source = {
  get a() {
    seen.push("a");
    return 1;
  },
  get b() {
    seen.push("b");
    return { c: [2, 3, 4] };
  },
};
function patterns({ a, b: { c: [first, ...others] }, d = a + first, ...rest }, [x, , y = x] = [7], z = () => x) {
  "use trace";
  let left = 1, right = 2;
  [left, right] = [right, left];
  ({ a: left, ["b"]: { c: [, right] } } = source);
  const { length, [length - 1]: last } = others;
  var { p = 5, q: { r } = { r: 6 } } = {};
  const holder = {};
  [holder.one, holder["two"], ...holder.more] = "wxyz";
  for ([left, holder.loop] of [[8, 9]]) x = left;
  for (holder.key in { k: 1 }) y ??= 1;
  return { a, first, others, d, rest, x, y, z: z(), left, right, length, last, p, r, holder };
}
console.log(patterns(source), seen);
