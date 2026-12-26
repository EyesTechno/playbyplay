import * as intrinsics from "./intrinsics.js";
import { contentOf, NodeReader, propertyOf, sizeOf } from "./snapshot-node.js";

// Whether a value still has everything that it had when snapshot.js made this copy of it, in the same order. Most
// values are the same from one line to the next, and this is much faster than a new copy.
export function isUnchanged(root, value, describer) {
  try {
    return new Comparer(describer).isSame(root, value);
  } catch {
    // It only pretends to be what it was, such as a map that got another prototype.
    return false;
  }
}

class Comparer extends NodeReader {
  isSame(old, value, key, around) {
    const isSimple = !old.kind && old.text === undefined;
    if (isSimple) return intrinsics.is(old.value, value);
    const node = this.read(value, key, around);
    if (node.kind !== old.kind || node.className !== old.className || node.text !== old.text) return false;
    // Without entries, it did not fit in the copy.
    if (!old.entries) return old.size === undefined || old.size === sizeOf(value, old.kind);
    const inside = { object: value, around };
    return old.kind === "map" ? this.hasSameEntries(old, inside) : this.hasSameProperties(old, inside);
  }

  hasSameProperties({ size, entries }, around) {
    const { object } = around;
    const content = contentOf(object);
    if (content.size !== size) return false;
    let index = 0;
    for (const [key, old] of entries) {
      if (content.keys && content.keys[index] !== key) return false;
      if (!this.isSameProperty(old, propertyOf(object, key), key, around)) return false;
      index++;
    }
    return true;
  }

  isSameProperty(old, property, key, around) {
    const withoutValue = this.readWithoutValue(property);
    return withoutValue ? withoutValue.text === old.text : this.isSame(old, property.value, key, around);
  }

  hasSameEntries({ size, entries, hasTwins }, around) {
    const { object: map } = around;
    // The copy does not have the items whose keys look the same as another.
    if (hasTwins || intrinsics.mapSize(map) !== size) return false;
    const iterator = intrinsics.mapEntries(map);
    for (const [keyText, old] of entries) {
      const [key, value] = intrinsics.nextOfMap(iterator).value;
      if (this.describer.describe(key) !== keyText || !this.isSame(old, value, key, around)) return false;
    }
    return true;
  }
}
