import assert from "node:assert/strict";
import { test } from "node:test";
import { types } from "node:util";
import { Describer } from "../src/describe.js";
import { Variables } from "../src/variables.js";

const describer = new Describer({ isProxy: types.isProxy });

// What the trace says about a variable called `value` after `change`, as short texts.
function saysAfter(value, change) {
  const variables = new Variables({ describer, readers: [], outerNames: [] });
  const look = () => [...variables.changes([{ name: "value", key: "value" }], [value])];
  look();
  assert.deepEqual(look(), [], "it did not change yet");
  change(value);
  return look().map(({ name, text }) => `${name} = ${text}`);
}

test("does not describe or copy a value again if it is the same", () => {
  const counting = new Describer();
  const variables = new Variables({ describer: counting, readers: [], outerNames: [] });
  const order = { lines: [{ price: 1 }], notes: new Map([["a", { b: 1 }]]) };
  const look = () => [...variables.changes([{ name: "order", key: "order" }], [order])];
  look();
  const described = [];
  const describe = counting.describe.bind(counting);
  counting.describe = (value) => {
    described.push(value);
    return describe(value);
  };
  look();
  // Only the key of the map, which could be an object.
  assert.deepEqual(described, ["a"]);
});

test("sees another order of the same properties", () => {
  const change = (value) => {
    delete value.a;
    value.a = 1;
  };
  assert.deepEqual(saysAfter({ a: 1, b: 2 }, change), ["value = { b: 2, a: 1 }"]);
});

test("sees a change in what does not fit in the copy, if its text has it", () => {
  const list = Array.from({ length: 300 }, (_, id) => ({ id }));
  const change = () => {
    list[0].id = "new";
  };
  assert.match(saysAfter(list, change)[0], /^value = \[\{ id: 'new' \}/);
});

test("sees that something deep is not empty any more", () => {
  const filler = Array.from({ length: 300 }, () => 0);
  const deep = {};
  const change = () => {
    deep.a = 1;
  };
  const text = "{ one: { two: { deep: {...} } }, filler: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ... 290 more] }";
  assert.deepEqual(saysAfter({ one: { two: { deep } }, filler }, change), [`value = ${text}`]);
});

test("sees changes in a set, a date, an address and an object that only pretends to be a map", () => {
  const item = { id: 1 };
  const fake = Object.assign(Object.create(Map.prototype), { id: 1 });
  const change = (value) => {
    value.id = 2;
  };
  assert.deepEqual(saysAfter(new Set([item]), () => change(item)), ["value = Set(1) { { id: 2 } }"]);
  assert.deepEqual(saysAfter({ fake }, () => change(fake)), ["value = { fake: Map { id: 2 } }"]);
  const address = new URL("https://example.com/");
  const goOn = () => address.searchParams.set("page", "2");
  assert.deepEqual(saysAfter(address, goOn), ["value = URL(https://example.com/?page=2)"]);
  const days = [new Date(0)];
  assert.deepEqual(saysAfter(days, () => days[0].setTime(1)), ["value = [Date(1970-01-01T00:00:00.001Z)]"]);
});

test("sees a change behind two keys of a map that look the same", () => {
  const long = "k".repeat(200);
  const map = new Map([
    [`${long}1${long}`, 1],
    [`${long}2${long}`, 1],
  ]);
  const change = () => map.set(`${long}2${long}`, 2);
  assert.match(saysAfter(map, change)[0], /^value\.get\('k+'\.\.\. 321 more characters \.\.\.'k+'\) = 2$/);
});
