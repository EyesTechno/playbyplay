import * as intrinsics from "./intrinsics.js";
import { HIDDEN, hideInAddress, isSecretName } from "./secrets.js";
import { cut, cutSafely, escapeUnsafe, formatNumber } from "./text.js";

const { getOwnPropertyDescriptor, getPrototypeOf } = Reflect;

// How many objects around another it goes into, and how many values of each one it shows.
export const MAX_DEPTH = 3;
export const MAX_ITEMS = 10;
const MAX_VALUES = 60;
const MAX_STRING = 80;
// How much of a longer text is its end, which is where a program often adds more.
const MAX_STRING_END = 30;
const MAX_NAME = 80;
const MAX_LENGTH = 160;

// The second one is the one of AggregateError.
const REASONS = ["cause", "errors"];

const SIMPLE_KEY = /^[\w$]+$/;

// The kinds of objects whose content is not in their properties.
const SPECIAL = new Set([
  Map.prototype,
  Set.prototype,
  Date.prototype,
  RegExp.prototype,
  ArrayBuffer.prototype,
  DOMException.prototype,
  Error.prototype,
  intrinsics.typedArrayPrototype,
  ...intrinsics.contentReaders.keys(),
]);

// An object without a prototype has no class.
const DATA_CLASSES = new Set([undefined, "Object", "Array", "Map", "Set", "Date", "RegExp"]);

export const isSpecial = (prototype) => SPECIAL.has(prototype);

// Turns values into short text without running any code of the program: no getters, no toString and no proxies.
export class Describer {
  // A value can have others inside, and this is how many of them it can still show.
  valuesLeft;
  // Whether the last value had objects inside.
  hasObjectsInside;

  // `isProxy` says if an object is a proxy, which JavaScript itself cannot know. Without it, proxies run their code.
  constructor({ isProxy = () => false, showSecrets = false } = {}) {
    this.isProxy = isProxy;
    this.showSecrets = showSecrets;
  }

  describe(value) {
    this.valuesLeft = MAX_VALUES;
    this.hasObjectsInside = false;
    try {
      return cut(this.value(value, []), MAX_LENGTH);
    } catch {
      // For example the variables of a module that is not ready yet.
      return "[cannot be shown]";
    }
  }

  // The value of something with a name, which can be the one of a secret.
  describeNamed(name, value) {
    return this.isHidden(name, value) ? HIDDEN : this.describe(value);
  }

  // `parents` are the objects around the value.
  value(value, parents) {
    this.valuesLeft--;
    switch (typeof value) {
      case "string":
        return describeString(value);
      case "bigint":
        return `${value}n`;
      case "symbol":
        return escapeUnsafe(intrinsics.symbolText(value));
      case "number":
        return intrinsics.is(value, -0) ? "-0" : String(value);
      case "function":
        return this.isProxy(value) ? "[Proxy]" : describeFunction(value);
      case "object":
        return value === null ? "null" : this.object(value, parents);
      default:
        return String(value);
    }
  }

  object(object, parents) {
    if (parents.length > 0) this.hasObjectsInside = true;
    if (this.isProxy(object)) return "[Proxy]";
    // It has all the global variables. A function that lost its `this` can have it.
    if (object === globalThis) return "globalThis";
    if (parents.includes(object)) return "[Circular]";
    if (intrinsics.isArray(object)) return this.array(object, parents);
    try {
      return this.special(object, parents) ?? this.plain(object, parents);
    } catch {
      // It only pretends to be special, such as Object.create(Map.prototype).
      return this.plain(object, parents);
    }
  }

  array(array, parents) {
    const name = this.className(array) ?? "Array";
    if (array.length === 0 && intrinsics.keys(array).length > 0) return `${name}(0) ${this.properties(array, parents)}`;
    const label = name === "Array" ? "" : `${name} `;
    if (parents.length >= MAX_DEPTH && array.length) return `${label}[...]`;
    const items = this.list(array.length, (index) => {
      const property = getOwnPropertyDescriptor(array, index);
      return property ? this.property(property, [...parents, array]) : "<empty>";
    });
    return `${label}[${items}]`;
  }

  plain(object, parents) {
    const name = this.className(object) ?? "Object";
    const label = name === "Object" ? "" : `${name} `;
    return `${label}${this.properties(object, parents)}`;
  }

  properties(object, parents) {
    const keys = intrinsics.keys(object);
    const inside = [...parents, object];
    return this.braces(keys.length, parents, (index) => {
      const key = keys[index];
      const keyText = SIMPLE_KEY.test(key) ? key : describeString(key);
      const property = getOwnPropertyDescriptor(object, key);
      return `${keyText}: ${this.isHidden(key, property.value) ? HIDDEN : this.property(property, inside)}`;
    });
  }

  // Returns undefined for objects that are not of the kinds of SPECIAL.
  special(object, parents) {
    for (const prototype of this.prototypes(object)) {
      switch (prototype) {
        case Map.prototype:
          return this.map(object, parents);
        case Set.prototype:
          return this.set(object, parents);
        case Date.prototype:
          return describeDate(object);
        case RegExp.prototype:
          return this.pattern(object);
        case ArrayBuffer.prototype:
          return `ArrayBuffer(${intrinsics.arrayBufferSize(object)})`;
        case DOMException.prototype:
          return describeError(intrinsics.domErrorName(object), intrinsics.domErrorMessage(object));
        case Error.prototype:
          return this.error(object, parents);
        case intrinsics.typedArrayPrototype:
          return this.typedArray(object);
      }
      const read = intrinsics.contentReaders.get(prototype);
      if (read) return this.withContent(object, read(object));
    }
    return undefined;
  }

  map(map, parents) {
    const size = intrinsics.mapSize(map);
    const entries = intrinsics.mapEntries(map);
    const inside = [...parents, map];
    const content = this.braces(size, parents, () => {
      const [key, value] = intrinsics.nextOfMap(entries).value;
      const isHidden = typeof key === "string" && this.isHidden(key, value);
      return `${this.value(key, inside)} => ${isHidden ? HIDDEN : this.value(value, inside)}`;
    });
    return `${this.className(map)}(${size}) ${content}`;
  }

  set(set, parents) {
    const size = intrinsics.setSize(set);
    const values = intrinsics.setValues(set);
    const inside = [...parents, set];
    const content = this.braces(size, parents, () => this.value(intrinsics.nextOfSet(values).value, inside));
    return `${this.className(set)}(${size}) ${content}`;
  }

  typedArray(array) {
    const length = intrinsics.typedArrayLength(array);
    return `${this.className(array)}(${length}) [${this.list(length, (index) => this.value(array[index], []))}]`;
  }

  // `lastIndex` is where a pattern with `g` or `y` goes on the next time, which is easy to forget.
  pattern(pattern) {
    const text = cutSafely(intrinsics.patternText(pattern), MAX_STRING);
    const lastIndex = this.data(pattern, "lastIndex");
    return lastIndex === 0 ? text : `${text} { lastIndex: ${this.value(lastIndex, [])} }`;
  }

  // Such as URL(https://example.com/), or Boolean(false), which counts as true because it is an object.
  withContent(object, content) {
    const text = this.showSecrets ? String(content) : hideInAddress(String(content));
    return `${this.className(object)}(${cutSafely(text, MAX_LENGTH)})`;
  }

  // Without the stack, because making its text can run code of the program.
  error(error, parents) {
    const ownName = this.data(error, "name");
    const hasOwnName = typeof ownName === "string" && ownName !== "Error";
    const name = hasOwnName ? ownName : (this.className(error) ?? "Error");
    return `${describeError(name, this.data(error, "message"))}${this.reasons(error, parents)}`;
  }

  // The errors that are the reason of another one, such as the one of the network in `fetch failed`.
  reasons(error, parents) {
    const found = REASONS.filter((name) => getOwnPropertyDescriptor(error, name));
    if (found.length === 0) return "";
    const content = this.braces(found.length, parents, (index) => {
      const property = getOwnPropertyDescriptor(error, found[index]);
      return `${found[index]}: ${this.property(property, [...parents, error])}`;
    });
    return ` ${content}`;
  }

  braces(size, parents, describeItem) {
    if (size === 0) return "{}";
    return parents.length >= MAX_DEPTH ? "{...}" : `{ ${this.list(size, describeItem)} }`;
  }

  // The first items, and how many are left.
  list(length, describeItem) {
    const items = [];
    const count = Math.min(length, MAX_ITEMS);
    while (items.length < count && this.valuesLeft > 0) items.push(describeItem(items.length));
    if (items.length < length) items.push(`... ${formatNumber(length - items.length)} more`);
    return items.join(", ");
  }

  property(property, parents) {
    if (property.get) return "[Getter]";
    if (property.set) return "[Setter]";
    return this.value(property.value, parents);
  }

  // That a secret is missing or empty helps, and so does `hasPassword = true`. None says what it is.
  isHidden(name, value) {
    const isMissing = value === undefined || value === null || value === "";
    const isHarmless = isMissing || typeof value === "boolean";
    return !isHarmless && this.isSecret(name);
  }

  isSecret(name) {
    return !this.showSecrets && isSecretName(name);
  }

  isData(object) {
    if (object === globalThis || this.isProxy(object)) return false;
    return DATA_CLASSES.has(this.rawClassName(object));
  }

  className(object) {
    const name = this.rawClassName(object);
    return name && safeName(name);
  }

  // The same as it is in the program, which is faster and only good to compare it. Undefined if it has none.
  rawClassName(object) {
    const constructor = this.data(object, "constructor");
    if (typeof constructor !== "function" || this.isProxy(constructor)) return undefined;
    return rawName(constructor);
  }

  // The value of a property of an object or its prototypes, or undefined if it is a getter.
  data(object, name) {
    let owner = object;
    // It stops at a proxy, which could answer anything.
    while (owner && !this.isProxy(owner)) {
      const property = getOwnPropertyDescriptor(owner, name);
      if (property) return property.value;
      owner = getPrototypeOf(owner);
    }
    return undefined;
  }

  // It stops at a proxy, which could answer anything.
  prototypes(object) {
    const found = [];
    let prototype = getPrototypeOf(object);
    while (prototype && !this.isProxy(prototype)) {
      found.push(prototype);
      prototype = getPrototypeOf(prototype);
    }
    return found;
  }
}

export function describeString(text) {
  const hidden = text.length - MAX_STRING;
  if (hidden <= 0) return quote(text);
  const start = quote(text.slice(0, MAX_STRING - MAX_STRING_END));
  const end = quote(text.slice(-MAX_STRING_END));
  return `${start}... ${formatNumber(hidden)} more characters ...${end}`;
}

function quote(text) {
  const escaped = escapeUnsafe(text.replaceAll("\\", "\\\\"));
  if (escaped.includes("'") && !escaped.includes('"')) return `"${escaped}"`;
  return `'${escaped.replaceAll("'", "\\'")}'`;
}

function describeFunction(value) {
  const kind = intrinsics.functionText(value).startsWith("class") ? "class" : "Function";
  const name = rawName(value);
  return name ? `[${kind} ${safeName(name)}]` : `[${kind}]`;
}

function describeDate(date) {
  const isValid = !Number.isNaN(intrinsics.dateTime(date));
  return `Date(${isValid ? intrinsics.dateText(date) : "invalid"})`;
}

function describeError(name, message) {
  const hasMessage = typeof message === "string" && message !== "";
  return cutSafely(hasMessage ? `${name}: ${message}` : name, MAX_LENGTH);
}

// The name of a function, or undefined if it has none or a class made it something else.
function rawName(value) {
  const name = getOwnPropertyDescriptor(value, "name")?.value;
  return typeof name === "string" && name ? name : undefined;
}

const safeName = (name) => cutSafely(name, MAX_NAME);
