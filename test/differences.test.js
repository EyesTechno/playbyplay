import assert from "node:assert/strict";
import { test } from "node:test";
import { types } from "node:util";
import { Describer } from "../src/describe.js";
import { findDifferences } from "../src/differences.js";
import { takeSnapshot } from "../src/snapshot.js";

const describer = new Describer({ isProxy: types.isProxy });

// The places inside `value` that are different after `change`.
function changesOf(value, change) {
  const before = takeSnapshot(value, describer).root;
  change(value);
  return findDifferences(before, takeSnapshot(value, describer).root, "value").map(({ path }) => path);
}

test("finds what is new, changed and gone, with the ones near the top first", () => {
  const value = { list: [{ id: 1 }, { id: 2 }], first: 1, last: 1 };
  const change = () => {
    value.list[1].id = 3;
    value.first = 2;
    delete value.last;
    value.more = undefined;
  };
  assert.deepEqual(changesOf(value, change), ["value.first", "value.more", "value.last", "value.list[1].id"]);
});

test("writes a place as in the code", () => {
  const value = { "a-b": 0, 7: 0, map: new Map([["key", 0]]), numbers: new Uint8Array(20) };
  const change = () => {
    value["a-b"] = 1;
    value[7] = 1;
    value.map.set("key", 1);
    value.numbers[15] = 1;
  };
  const expected = ["value['7']", "value['a-b']", "value.map.get('key')", "value.numbers[15]"];
  assert.deepEqual(changesOf(value, change), expected);
});

test("a value that is equal is not a change", () => {
  const value = { number: Number.NaN, list: [1], date: new Date(0) };
  const change = () => Object.assign(value, { list: [1], date: new Date(0) });
  assert.deepEqual(changesOf(value, change), []);
});

test("does not say that something is new or gone if it does not know", () => {
  const value = { list: Array.from({ length: 5000 }, (_, index) => index) };
  assert.deepEqual(changesOf(value, ({ list }) => list.push(1)), ["value.list.length"]);
  assert.deepEqual(changesOf(value, (object) => Object.assign(object, { a: 1, b: 2 })), ["value.a", "value.b"]);
  assert.deepEqual(changesOf(value, ({ list }) => list.splice(3000, 1)), ["value.list.length"]);
});

test("does not go through all the holes of a list", () => {
  const list = new Array(2 ** 32 - 1);
  assert.deepEqual(changesOf(list, () => Object.assign(list, { 3: 1 })), ["value[3]"]);
});

test("does not go into a long chain of objects", () => {
  const value = { level: 1 };
  let last = value;
  for (let level = 2; level <= 12; level++) {
    last.next = { level };
    last = last.next;
  }
  const change = () => {
    for (let item = value; item; item = item.next) item.level++;
  };
  assert.equal(changesOf(value, change).at(-1), `value${".next".repeat(9)}.level`);
});

test("does not run code of the program, and ends with circular values", () => {
  const fail = () => assert.fail("it ran");
  const value = {
    get getter() {
      return fail();
    },
    proxy: new Proxy({}, { get: fail, ownKeys: fail, getPrototypeOf: fail }),
    fake: Object.create(Map.prototype),
  };
  value.self = value;
  assert.deepEqual(changesOf(value, () => Object.assign(value, { last: 1 })), ["value.last"]);
});

test("does not look into the state that a library keeps in `_`", () => {
  class State {
    size = 0;
  }
  const value = { _state: new State(), _items: [] };
  const change = () => {
    value._state.size++;
    value._items.push(1);
  };
  assert.deepEqual(changesOf(value, change), ["value._items[0]"]);
});

test("does not keep the objects of the program", () => {
  const object = { date: new Date(0), inside: { list: [] } };
  const text = JSON.stringify(takeSnapshot(object, describer).root, (_key, value) => {
    assert.ok(value !== object.date && value !== object.inside && value !== object.inside.list);
    return value instanceof Map ? [...value.values()] : value;
  });
  assert.match(text, /Date/);
});
