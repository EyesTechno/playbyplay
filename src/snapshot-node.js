import { isSpecial } from "./describe.js";
import * as intrinsics from "./intrinsics.js";

const { getOwnPropertyDescriptor, getPrototypeOf } = Reflect;

// The classes that it looks into if the name of the property starts with `_`. Others are often the state of a library,
// such as `_readableState` of a stream, which changes all the time.
const DATA = new Set([undefined, "Object", "Array", "Map"]);

// Makes the nodes of snapshot.js, still without what they have inside.
export class NodeReader {
  constructor(describer) {
    this.describer = describer;
  }

  // `key` is the one of the property with the value, and `around` is
  // { object, depth, around } of the object that has it.
  read(value, key, around) {
    const { describer } = this;
    if (value === null || value === undefined) return { value };
    const name = typeof key === "string" ? key : "";
    if (describer.isHidden(name, value)) return { text: describer.describe(value), isSecret: true };
    if (typeof value !== "object" && typeof value !== "function") return { value };
    if (isAround(value, around)) return { text: "[Circular]" };

    const kind = this.kindOf(value);
    if (!kind) return { text: describer.describe(value), hasMore: describer.hasObjectsInside };
    const className = this.classNameOf(value);
    if (name.startsWith("_") && !DATA.has(className)) {
      return { text: `${describer.className(value)} {...}`, hasMore: true };
    }
    return { kind, className };
  }

  // The same for a property that has no value, or undefined if it has one.
  readWithoutValue(property) {
    if (!property) return { text: "<empty>" };
    if (property.get || property.set) return { text: this.describer.property(property, []) };
    return undefined;
  }

  // Undefined for what has nothing to look into.
  kindOf(object) {
    const { describer } = this;
    if (typeof object === "function" || describer.isProxy(object) || object === globalThis) return undefined;
    if (intrinsics.listSize(object) !== undefined) return "list";
    // Most objects have only this one.
    if (getPrototypeOf(object) === Object.prototype) return "object";
    const prototypes = describer.prototypes(object);
    if (prototypes.includes(Map.prototype)) return "map";
    return prototypes.some(isSpecial) ? undefined : "object";
  }

  // Most objects are of these two, and asking them for their name is slow.
  classNameOf(object) {
    const prototype = getPrototypeOf(object);
    if (prototype === Object.prototype) return "Object";
    if (prototype === Array.prototype) return "Array";
    return this.describer.rawClassName(object);
  }
}

export const sizeOf = (object, kind) => (kind === "map" ? intrinsics.mapSize(object) : contentOf(object).size);

// The items of a list, or the properties of another object. Lists have no `keys`, because they are the numbers.
export function contentOf(object) {
  const listSize = intrinsics.listSize(object);
  if (listSize !== undefined) return { size: listSize };
  const keys = intrinsics.keys(object);
  return { size: keys.length, keys };
}

export const propertyOf = getOwnPropertyDescriptor;

function isAround(object, around) {
  for (let outer = around; outer; outer = outer.around) {
    if (outer.object === object) return true;
  }
  return false;
}
