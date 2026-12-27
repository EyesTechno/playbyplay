// The functions of JavaScript that read inside objects. They are taken before the program runs, because the program can
// change them, and they ignore what a class puts in their place.
const { apply, getOwnPropertyDescriptor, getPrototypeOf } = Reflect;

export const { isArray } = Array;
export const { is, keys } = Object;

const callable = (method) => (object) => apply(method, object, []);
const getter = (prototype, name) => callable(getOwnPropertyDescriptor(prototype, name).get);

export const typedArrayPrototype = getPrototypeOf(Uint8Array.prototype);
// Undefined for other objects.
const typedArrayName = getter(typedArrayPrototype, Symbol.toStringTag);
export const typedArrayLength = getter(typedArrayPrototype, "length");
export const isTypedArray = (object) => typedArrayName(object) !== undefined;
// How many items a list has, or undefined for other objects. An empty array can have properties with names, if the
// program takes it for an object. Looking for them in the others would be slow.
export function listSize(object) {
  if (isArray(object)) return object.length === 0 && keys(object).length > 0 ? undefined : object.length;
  return isTypedArray(object) ? typedArrayLength(object) : undefined;
}

export const arrayBufferSize = getter(ArrayBuffer.prototype, "byteLength");

export const mapSize = getter(Map.prototype, "size");
export const mapEntries = callable(Map.prototype.entries);
export const nextOfMap = callable(new Map().entries().next);

export const setSize = getter(Set.prototype, "size");
export const setValues = callable(Set.prototype.values);
export const nextOfSet = callable(new Set().values().next);

export const dateTime = callable(Date.prototype.getTime);
export const dateText = callable(Date.prototype.toISOString);
export const symbolText = callable(Symbol.prototype.toString);
export const functionText = callable(Function.prototype.toString);

export const domErrorName = getter(DOMException.prototype, "name");
export const domErrorMessage = getter(DOMException.prototype, "message");

const patternSource = getter(RegExp.prototype, "source");
const PATTERN_FLAGS = [
  { flag: "d", isSet: getter(RegExp.prototype, "hasIndices") },
  { flag: "g", isSet: getter(RegExp.prototype, "global") },
  { flag: "i", isSet: getter(RegExp.prototype, "ignoreCase") },
  { flag: "m", isSet: getter(RegExp.prototype, "multiline") },
  { flag: "s", isSet: getter(RegExp.prototype, "dotAll") },
  { flag: "u", isSet: getter(RegExp.prototype, "unicode") },
  { flag: "v", isSet: getter(RegExp.prototype, "unicodeSets") },
  { flag: "y", isSet: getter(RegExp.prototype, "sticky") },
];

export function patternText(pattern) {
  let flags = "";
  for (const { flag, isSet } of PATTERN_FLAGS) {
    if (isSet(pattern)) flags += flag;
  }
  return `/${patternSource(pattern)}/${flags}`;
}

// Classes whose objects have no properties, by their prototype, and what tells all that one of them has.
const readers = [
  [Boolean.prototype, callable(Boolean.prototype.valueOf)],
  [Number.prototype, callable(Number.prototype.valueOf)],
  [URL.prototype, getter(URL.prototype, "href")],
  [URLSearchParams.prototype, callable(URLSearchParams.prototype.toString)],
];
// Dates and times, which are in Node.js since version 26.
const { Temporal = {} } = globalThis;
for (const name of Object.getOwnPropertyNames(Temporal)) {
  const { prototype } = Temporal[name];
  if (prototype) readers.push([prototype, callable(prototype.toString)]);
}
export const contentReaders = new Map(readers);
