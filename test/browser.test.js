// The parts that only a browser needs. verify/browser.js tries all of it in real ones.
import assert from "node:assert/strict";
import { test } from "node:test";
import { toConsoleArguments } from "../src/console-colors.js";
import { watchProxies } from "../src/proxies.js";

test("turns the colors of a terminal into styles for the console", () => {
  assert.deepEqual(toConsoleArguments("\x1b[33mrate\x1b[0m = '5%'"), ["%crate%c = '5%%'", "color: #b45309", ""]);
});

test("recognizes the proxies that are made after it starts", (t) => {
  const { Proxy } = globalThis;
  t.after(() => Object.assign(globalThis, { Proxy }));
  const before = new Proxy({}, {});
  const isProxy = watchProxies();
  const target = { name: "Ana" };
  const proxy = new globalThis.Proxy(target, { get: () => "Eva" });
  const { proxy: revocable, revoke } = globalThis.Proxy.revocable(target, {});

  assert.deepEqual([before, target, proxy, revocable].map(isProxy), [false, false, true, true]);
  assert.equal(proxy.name, "Eva");
  assert.equal(revocable.name, "Ana");
  revoke();
  assert.throws(() => revocable.name, TypeError);
  assert.throws(() => new globalThis.Proxy(1, {}), TypeError);
});
