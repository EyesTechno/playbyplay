import { MAX_DEPTH as MAX_SHOWN_DEPTH, MAX_ITEMS as MAX_SHOWN_ITEMS } from "./describe.js";
import * as intrinsics from "./intrinsics.js";
import { contentOf, NodeReader, propertyOf, sizeOf } from "./snapshot-node.js";

// How many values it copies from inside of one, with the ones near the top first. This happens each time that a value
// changes, so with more of them a program with a long trace gets much slower.
const MAX_VALUES = 200;
// How many objects inside another it goes into. The place of a change has all of them in its name.
const MAX_DEPTH = 10;

// Copies what a value has inside, to find later what changed. The copy has no objects of the program, so that their
// memory can still be freed. It has a node for each value:
//
//   { value }             a text, a number and so on
//   { text, isSecret }    something that it does not look into, such as a function or a date
//   { kind, className, size, entries, hasTwins }
//                         a "list", "object" or "map", with the name of its class, and its nodes by their key. If they
//                         did not all fit, it has fewer than `size`, or no `entries`. `hasTwins` says that several keys
//                         of a map have the same text, so only one of them is there
//
// Any of them has `hasMore` if describe() can show something of the value that the node does not have.
//
// The result has the first node, and `objects` with the real object of each node with entries, for as long as the
// caller needs them. `isWhole` says that the copy has everything that describe() shows of the value: while the value is
// the same as the copy, its text is the same too.
export function takeSnapshot(value, describer) {
  const copier = new Copier(describer);
  const root = copier.node(value);
  copier.copyInside();
  return { root, objects: copier.objects, isWhole: copier.hasAllShown(root) };
}

class Copier extends NodeReader {
  valuesLeft = MAX_VALUES;
  objects = new Map();
  // The nodes that have no entries yet.
  waiting = [];

  node(value, key, around) {
    const node = this.read(value, key, around);
    if (!node.kind) return node;
    this.objects.set(node, value);
    const depth = (around?.depth ?? 0) + 1;
    if (depth <= MAX_DEPTH) this.waiting.push({ node, inside: { object: value, depth, around } });
    return node;
  }

  copyInside() {
    // More are added while it goes through them.
    for (const { node, inside } of this.waiting) {
      if (this.valuesLeft <= 0) return;
      try {
        Object.assign(node, node.kind === "map" ? this.mapEntries(inside) : this.properties(inside));
      } catch {
        // It only pretends to be a map, such as Object.create(Map.prototype), and describe() shows its properties.
        node.hasMore = true;
      }
    }
  }

  properties(around) {
    const { object } = around;
    const { size, keys } = contentOf(object);
    const entries = new Map();
    for (let index = 0; index < size && this.valuesLeft > 0; index++) {
      const key = keys ? keys[index] : index;
      this.valuesLeft--;
      const property = propertyOf(object, key);
      entries.set(key, this.readWithoutValue(property) ?? this.node(property.value, key, around));
    }
    return { size, entries };
  }

  mapEntries(around) {
    const { object: map } = around;
    const size = intrinsics.mapSize(map);
    const iterator = intrinsics.mapEntries(map);
    const entries = new Map();
    let hasTwins = false;
    let hasObjectKeys = false;
    for (let index = 0; index < size && this.valuesLeft > 0; index++) {
      const [key, value] = intrinsics.nextOfMap(iterator).value;
      this.valuesLeft--;
      hasObjectKeys ||= typeof key === "object";
      const keyText = this.describer.describe(key);
      hasTwins ||= entries.has(keyText);
      entries.set(keyText, this.node(value, key, around));
    }
    return { size, entries, hasTwins, hasMore: hasObjectKeys };
  }

  // Whether a node has everything that describe() shows of its value. `depth` is how many objects there are around it.
  hasAllShown(node, depth = 0) {
    if (node.hasMore) return false;
    if (!node.kind) return true;
    const object = this.objects.get(node);
    // Of the last ones it only shows if they are empty, but it always shows the items of a typed array.
    if (depth === MAX_SHOWN_DEPTH && !intrinsics.isTypedArray(object)) return this.addSize(node, object);
    if (!node.entries || node.entries.size < Math.min(node.size, MAX_SHOWN_ITEMS)) return false;
    const shown = [...node.entries.values()].slice(0, MAX_SHOWN_ITEMS);
    return shown.every((inside) => this.hasAllShown(inside, depth + 1));
  }

  // Returns whether it could.
  addSize(node, object) {
    try {
      node.size ??= sizeOf(object, node.kind);
      return true;
    } catch {
      // It only pretends to be a map.
      return false;
    }
  }
}
