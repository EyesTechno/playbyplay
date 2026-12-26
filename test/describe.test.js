import assert from "node:assert/strict";
import { test } from "node:test";
import { types } from "node:util";
import { Describer } from "../src/describe.js";

const describer = new Describer({ isProxy: types.isProxy });
const describe = (value) => describer.describe(value);

test("shows simple values as in the code", () => {
  assert.equal(describe("it's"), `"it's"`);
  assert.equal(describe("text"), "'text'");
  assert.equal(describe(-0), "-0");
  assert.equal(describe(12n), "12n");
  assert.equal(describe(undefined), "undefined");
  assert.equal(describe(null), "null");
  assert.equal(describe(Symbol("mark")), "Symbol(mark)");
});

test("shows what is inside objects", () => {
  class User {
    name = "Ana";
  }
  assert.equal(describe([1, , { a: "b" }]), "[1, <empty>, { a: 'b' }]");
  assert.equal(describe(new User()), "User { name: 'Ana' }");
  assert.equal(describe({ "two words": 1 }), "{ 'two words': 1 }");
  assert.equal(describe(new Map([["a", new Set([1])]])), "Map(1) { 'a' => Set(1) { 1 } }");
  assert.equal(describe(new Date(0)), "Date(1970-01-01T00:00:00.000Z)");
  assert.equal(describe(/a+/gi), "/a+/gi");
  assert.equal(describe(new RangeError("too far")), "RangeError: too far");
  assert.equal(describe(new DOMException("stopped", "AbortError")), "AbortError: stopped");
  assert.equal(describe(Buffer.from("hi")), "Buffer(2) [104, 105]");
  assert.equal(describe(User), "[class User]");
  assert.equal(describe(describe), "[Function describe]");
});

test("shows the reasons of an error", () => {
  const refused = new Error("connect ECONNREFUSED");
  const failed = new TypeError("fetch failed", { cause: refused });
  assert.equal(describe(failed), "TypeError: fetch failed { cause: Error: connect ECONNREFUSED }");
  const all = new AggregateError([refused, "late"]);
  assert.equal(describe(all), "AggregateError { errors: [Error: connect ECONNREFUSED, 'late'] }");
  refused.cause = failed;
  assert.equal(describe(refused), `Error: connect ECONNREFUSED { cause: TypeError: fetch failed { cause: [Circular] } }`);
});

test("shows what is inside objects without properties", () => {
  assert.equal(describe(new URL("/users", "https://example.com/v1/")), "URL(https://example.com/users)");
  assert.equal(describe({ query: new URLSearchParams({ page: 2 }) }), "{ query: URLSearchParams(page=2) }");
  assert.equal(describe([new Boolean(false), new Number(5)]), "[Boolean(false), Number(5)]");
  if (globalThis.Temporal) assert.equal(describe(Temporal.PlainDate.from("2026-02-01")), "PlainDate(2026-02-01)");
  assert.equal(describe(Object.create(URL.prototype)), "URL {}");
});

test("stays short", () => {
  assert.equal(describe(Array(1000).fill(7)), "[7, 7, 7, 7, 7, 7, 7, 7, 7, 7, ... 990 more]");
  assert.equal(describe("x".repeat(1080)), `'${"x".repeat(50)}'... 1,000 more characters ...'${"x".repeat(30)}'`);
  assert.equal(describe({ a: { b: { c: { d: 1 } } } }), "{ a: { b: { c: {...} } } }");
  const wide = Array.from({ length: 50 }, () => Array.from({ length: 50 }, () => "some text"));
  assert.ok(describe(wide).length < 170);
});

test("shows objects that contain themselves", () => {
  const cycle = { list: [] };
  cycle.list.push(cycle);
  assert.equal(describe(cycle), "{ list: [[Circular]] }");
});

test("does not run getters or proxies", () => {
  const fail = () => assert.fail("it ran code of the program");
  const object = { get value() { return fail(); }, set other(value) { fail(); } };
  assert.equal(describe(object), "{ value: [Getter], other: [Setter] }");
  assert.equal(describe(new Proxy({}, { get: fail, ownKeys: fail, getPrototypeOf: fail })), "[Proxy]");
  assert.equal(describe({ __proto__: new Proxy({}, { get: fail, getOwnPropertyDescriptor: fail }) }), "{}");
});

test("escapes what could change the terminal", () => {
  assert.equal(describe("\x1b[31m\n\u202e"), "'\\u{1b}[31m\\n\\u{202e}'");
  assert.equal(describe({ "\x1b": 1 }), "{ '\\u{1b}': 1 }");
});

test("shows the characters that cannot be seen or look like a space", () => {
  assert.equal(describe("\u200broot"), "'\\u{200b}root'");
  assert.equal(describe("10\xa0€ 3:00\u202fPM"), "'10\\u{a0}€ 3:00\\u{202f}PM'");
  assert.equal(describe("👩‍💻"), "'👩‍💻'");
});

test("shows what only looks like a secret", () => {
  assert.equal(describer.describeNamed("tokenize", ["1"]), "['1']");
  const form = { showPassword: false, isTokenValid: true, password: null };
  assert.equal(describe(form), "{ showPassword: false, isTokenValid: true, password: null }");
});

test("hides values with names of secrets", () => {
  const login = { user: "ana", password: "p", API_KEY: "k", accessToken: "t" };
  assert.equal(describe(login), "{ user: 'ana', password: <hidden>, API_KEY: <hidden>, accessToken: <hidden> }");
  assert.equal(describe({ key: "a", monkey: "b" }), "{ key: 'a', monkey: 'b' }");
  assert.equal(describe(new Map([["token", "t"]])), "Map(1) { 'token' => <hidden> }");
  assert.equal(describer.describeNamed("secret", "s"), "<hidden>");
  const address = new URL("https://ana:p@example.com/?page=2&api_key=k#token=t");
  assert.equal(describe(address), "URL(https://ana:<hidden>@example.com/?page=2&api_key=<hidden>#token=<hidden>)");
  // To know that it is missing helps, and it is not a secret.
  assert.equal(describer.describeNamed("secret", undefined), "undefined");
  assert.equal(describer.describeNamed("secret", ""), "''");
  assert.equal(new Describer({ showSecrets: true }).describe({ password: "p" }), "{ password: 'p' }");
});

test("cuts long patterns and names where their escaped text is too long", () => {
  const pattern = (count) => describe(new RegExp("\t".repeat(count)));
  assert.equal(pattern(39), `/${"\\t".repeat(39)}/`);
  assert.equal(pattern(40), `/${"\\t".repeat(39)}\\...`);
  const named = (length) => describe(Object.defineProperty(() => {}, "name", { value: "n".repeat(length) }));
  assert.equal(named(80), `[Function ${"n".repeat(80)}]`);
  assert.equal(named(81), `[Function ${"n".repeat(80)}...]`);
});
