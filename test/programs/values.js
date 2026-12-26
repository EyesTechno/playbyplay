// All kinds of values, also the ones that could break what shows them.
function values() {
  "use trace";
  const cycle = { name: "cycle" };
  cycle.self = cycle;
  cycle.list = [cycle];
  const huge = Array.from({ length: 1e5 }, (_, i) => i);
  const wide = Object.fromEntries(huge.map((i) => [`key${i}`, i]));
  let deep = {};
  for (let i = 0; i < 5000; i++) deep = { deep };
  const text = "x".repeat(1e6);
  const holes = [1, , 3];
  const map = new Map([[cycle, 1], ["password", "p"]]);
  const set = new Set([NaN, -0, 10n, Symbol("s"), undefined, null]);
  const bytes = new Uint8Array([1, 2]);
  const buffer = Buffer.from("hello");
  const invalid = new Date(NaN);
  const bare = Object.create(null, { x: { value: 1, enumerable: true } });
  const revoked = Proxy.revocable({}, {});
  revoked.revoke();
  const { proxy } = revoked;
  const escape = "\x1b[31mred\u202e'\"\n";
  const weak = [new WeakMap(), new WeakRef({}), Promise.reject(1).catch(() => {}), function* () {}, class A {}, Math, globalThis];
  const boxed = [Object(1), Object("s"), Object(Symbol.iterator)];
  const big = new Uint8Array(1e7);
  const failure = new DOMException("stopped", "AbortError");
  const env = { API_KEY: "k", apiKey: "k", key: "shown", monkey: "shown", accessToken: 1, author: "shown" };
  return [cycle.list.length, huge.length, text.length, holes, map.size, set.size, bytes, buffer.length, invalid, bare, weak.length, boxed.length, big.length, failure.name, env.key, escape.length, Object.keys(wide).length, typeof proxy];
}
console.log(values());
