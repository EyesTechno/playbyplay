// Showing a value must not run code of the program.
const ran = [];
const note = (name, value) => {
  ran.push(name);
  return value;
};
class Strange {
  static get name() {
    return note("class name", "x");
  }
  get value() {
    return note("prototype getter");
  }
  get [Symbol.toStringTag]() {
    return note("tag", "tag");
  }
  toString() {
    return note("toString", "");
  }
  toJSON() {
    return note("toJSON");
  }
  [Symbol.for("nodejs.util.inspect.custom")]() {
    return note("inspect");
  }
  [Symbol.toPrimitive]() {
    return note("primitive", 1);
  }
  *[Symbol.iterator]() {
    note("iterator");
  }
}
class Items extends Map {
  get size() {
    return note("size", 0);
  }
  entries() {
    return note("entries", []);
  }
}
class List extends Array {
  get 0() {
    return note("index");
  }
  *[Symbol.iterator]() {
    note("array iterator");
  }
}
const traps = new Proxy({}, { get: (target, name) => () => note(`trap ${String(name)}`) });
Error.prepareStackTrace = (error) => note("stack", error.message);
function strange(proxy) {
  "use trace";
  const object = new Strange();
  const own = Object.defineProperty({ plain: 1 }, "own", { get: () => note("own getter"), enumerable: true });
  const everything = new Proxy(own, traps);
  const callable = new Proxy(() => {}, traps);
  const inside = { everything, child: Object.create(everything) };
  const items = new Items([[1, 2]]);
  const list = List.from([1, 2]);
  const error = new TypeError("not read");
  const fake = Object.create(Map.prototype);
  const fakeDate = { __proto__: Date.prototype, getTime: () => note("time") };
  const date = Object.assign(new Date(0), { toISOString: () => note("date") });
  const pattern = Object.defineProperty(/x/g, "source", { get: () => note("source") });
  return [object, own, everything, inside, items, list, error, fake, fakeDate, date, pattern, callable].length;
}
console.log(strange(new Proxy([], traps)), ran);
