import { isSpecial } from "./describe.js";
import * as intrinsics from "./intrinsics.js";

const { getOwnPropertyDescriptor, getPrototypeOf } = Reflect;

// How many values it copies from inside of one, with the ones near the top first. This happens before each line that
// is shown, so with more of them a program with a long trace gets much slower.
const MAX_VALUES = 200;
// How many objects inside another it goes into. The place of a change has all of them in its name.
const MAX_DEPTH = 10;

// The classes that it looks into if the name of the property starts with `_`. Others are often the state of a library,
// such as `_readableState` of a stream, which changes all the time.
const DATA = new Set([undefined, "Object", "Array", "Map"]);

// Copies what a value has inside, to find later what changed. The copy has no objects of the program, so that their
// memory can still be freed. It has a node for each value:
//
//   { value }             a text, a number and so on
//   { text, isSecret }    something that it does not look into, such as a function or a date
//   { kind, className, size, entries }
//                         a "list", "object" or "map", with the name of its class, and its nodes by their key. If they
//                         did not all fit, it has fewer than `size`, or no `entries`
//
// The result has the first node, and `objects` with the real object of each node with entries, for as long as the
// caller needs them.
export function takeSnapshot(value, describer) {
  const copier = new Copier(describer);
  const root = copier.node(value);
  copier.copyInside();
  return { root, objects: copier.objects };
}

class Copier {
  valuesLeft = MAX_VALUES;
  objects = new Map();
  // The nodes that have no entries yet.
  waiting = [];

  constructor(describer) {
    this.describer = describer;
  }

  // `parents` is { object, depth, parents } of the object around the value.
  node(value, { key, parents } = {}) {
    const { describer } = this;
    if (value === null || value === undefined) return { value };
    const name = typeof key === "string" ? key : "";
    if (describer.isHidden(name, value)) return { text: describer.describe(value), isSecret: true };
    if (typeof value !== "object" && typeof value !== "function") return { value };
    if (isAround(value, parents)) return { text: "[Circular]" };

    const kind = this.kindOf(value);
    if (!kind) return { text: describer.describe(value) };
    const className = this.classNameOf(value);
    if (name.startsWith("_") && !DATA.has(className)) return { text: `${describer.className(value)} {...}` };
    const node = { kind, className };
    this.objects.set(node, value);
    const depth = (parents?.depth ?? 0) + 1;
    if (depth <= MAX_DEPTH) this.waiting.push({ node, around: { object: value, depth, parents } });
    return node;
  }

  // Undefined for what has nothing to look into.
  kindOf(object) {
    const { describer } = this;
    if (typeof object === "function" || describer.isProxy(object)) return undefined;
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

  copyInside() {
    // More are added while it goes through them.
    for (const { node, around } of this.waiting) {
      if (this.valuesLeft <= 0) return;
      try {
        Object.assign(node, node.kind === "map" ? this.mapEntries(around) : this.properties(around));
      } catch {
        // It only pretends to be a map, such as Object.create(Map.prototype).
      }
    }
  }

  // The items of a list, or the properties of another object.
  properties(parents) {
    const { object } = parents;
    const listSize = intrinsics.listSize(object);
    const keys = listSize === undefined ? intrinsics.keys(object) : undefined;
    const size = listSize ?? keys.length;
    const entries = new Map();
    for (let index = 0; index < size && this.valuesLeft > 0; index++) {
      const key = keys ? keys[index] : index;
      entries.set(key, this.property(getOwnPropertyDescriptor(object, key), { key, parents }));
    }
    return { size, entries };
  }

  property(property, place) {
    this.valuesLeft--;
    if (!property) return { text: "<empty>" };
    if (property.get || property.set) return { text: this.describer.property(property, []) };
    return this.node(property.value, place);
  }

  mapEntries(parents) {
    const { object: map } = parents;
    const size = intrinsics.mapSize(map);
    const iterator = intrinsics.mapEntries(map);
    const entries = new Map();
    for (let index = 0; index < size && this.valuesLeft > 0; index++) {
      const [key, value] = intrinsics.nextOfMap(iterator).value;
      this.valuesLeft--;
      entries.set(this.describer.describe(key), this.node(value, { key, parents }));
    }
    return { size, entries };
  }
}

function isAround(object, parents) {
  for (let around = parents; around; around = around.parents) {
    if (around.object === object) return true;
  }
  return false;
}
