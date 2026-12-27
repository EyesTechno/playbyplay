import { findDifferences } from "./differences.js";
import { is } from "./intrinsics.js";
import { HIDDEN } from "./secrets.js";
import { takeSnapshot } from "./snapshot.js";
import { isUnchanged } from "./unchanged.js";

// Longer old values are not repeated.
const MAX_OLD_VALUE = 40;
// If there are more changes inside a value, it shows the value again.
const MAX_DIFFERENCES = 3;

// The value of an expression that failed, which is not equal to any other.
const UNREADABLE = Symbol("unreadable");

const isObject = (value) => (typeof value === "object" && value !== null) || typeof value === "function";

// Remembers what the variables of a call had, to find the ones that are new or changed.
export class Variables {
  known = new Map();

  // `readers` are functions that return the variables from outside, called `outerNames` and `quietNames`. The quiet
  // ones only appear when they change.
  constructor({ describer, readers, outerNames, quietNames = [] }) {
    this.describer = describer;
    this.outer = [...outerNames, ...quietNames].map((name, index) => ({
      name,
      key: `outside ${name}`,
      read: readers[index],
      isQuiet: index >= outerNames.length,
    }));
  }

  // Returns events of core.js. `variables` are the ones of a scope, and `values` what they have now.
  *changes(variables, values) {
    for (const [index, variable] of variables.entries()) {
      if (variable.isWatched) yield* this.watchedChange(variable, values[index]);
      else yield* this.change(variable, values[index]);
    }
    for (const variable of this.outer) yield* this.outerChange(variable);
  }

  *outerChange(variable) {
    let value;
    try {
      value = variable.read();
    } catch {
      // It is not ready yet.
      return;
    }
    if (variable.isQuiet && !this.known.has(variable.key)) this.follow(variable, value);
    else yield* this.change(variable, value);
  }

  // Only what is data. Others are often functions, or the state of a library, such as a server.
  follow(variable, value) {
    if (isObject(value) && this.describer.isData(value)) {
      this.known.set(variable.key, this.copy(variable.name, value).copy);
    } else {
      this.outer = this.outer.filter((other) => other !== variable);
    }
  }

  // `read` runs an expression that the person wrote. If it fails, the reason is what they need to see.
  *watchedChange(variable, read) {
    let value;
    try {
      value = read();
    } catch (error) {
      yield* this.failedRead(variable, error);
      return;
    }
    yield* this.change(variable, value);
  }

  *failedRead({ name, key }, error) {
    const old = this.known.get(key);
    const text = `[${this.describer.describe(error)}]`;
    if (old?.text === text) return;
    this.known.set(key, { text, isObject: false, value: UNREADABLE });
    const was = old && this.shortText(name, old.text);
    yield { type: "variable", name, text, isNew: !old, was };
  }

  *change({ name, key, isHoisted }, value) {
    const old = this.known.get(key);
    // A `var` exists from the start, but its line did not run yet.
    if (!old && isHoisted && value === undefined) return;
    if (old && !old.isObject && is(old.value, value)) return;
    if (old?.root && this.isSameObject(old, value)) return;

    const { copy, objects } = this.copy(name, value);
    const differences = old?.root && copy.root ? findDifferences(old.root, copy.root, name) : [];
    const hasSameText = old?.text === copy.text && old.isObject === copy.isObject;
    // A long text can be another one, although what is shown of it is the same.
    if (hasSameText && copy.isObject && differences.length === 0) return;
    this.known.set(key, copy);

    const isShort = old && !hasSameText && old.text.length <= MAX_OLD_VALUE;
    const canList = differences.length > 0 && (hasSameText || differences.length <= MAX_DIFFERENCES);
    if (canList && !isShort) yield* this.changesInside(name, differences, objects);
    else yield this.wholeChange(name, value, old);
  }

  isSameObject({ root, isWhole, text }, value) {
    return isUnchanged(root, value, this.describer) && (isWhole || this.describer.describe(value) === text);
  }

  // What it remembers of a value. It does not keep objects, so that the program can still free their memory.
  copy(name, value) {
    // The text of a secret is only to see if it changed.
    const text = this.describer.describe(value);
    if (!isObject(value)) return { copy: { text, isObject: false, value } };
    if (this.describer.isSecret(name)) return { copy: { text, isObject: true } };
    const { root, objects, isWhole } = takeSnapshot(value, this.describer);
    return { copy: { text, isObject: true, root, isWhole }, objects };
  }

  wholeChange(name, value, old) {
    const text = this.describer.describeNamed(name, value);
    return { type: "variable", name, text, isNew: !old, was: old && this.shortText(name, old.text) };
  }

  // Undefined if it is too long or a secret.
  shortText(name, text) {
    return text.length <= MAX_OLD_VALUE && !this.describer.isSecret(name) ? text : undefined;
  }

  // `differences` are the ones of differences.js, and `objects` the ones of snapshot.js.
  *changesInside(name, differences, objects) {
    for (const { path, old, node } of differences.slice(0, MAX_DIFFERENCES)) {
      const oldText = old && this.nodeText(old);
      const was = oldText?.length <= MAX_OLD_VALUE ? oldText : undefined;
      if (node) yield { type: "variable", name: path, text: this.nodeText(node, objects), isNew: !old, was };
      else yield { type: "gone", name: path, was };
    }
    const count = differences.length - MAX_DIFFERENCES;
    if (count > 0) yield { type: "more", name, count };
  }

  // Undefined for an old object, which is not there any more.
  nodeText(node, objects) {
    if (node.isSecret) return HIDDEN;
    if (node.kind) return objects && this.describer.describe(objects.get(node));
    return node.text ?? this.describer.describe(node.value);
  }
}
