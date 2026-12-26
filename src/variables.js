import { is } from "./intrinsics.js";
import { HIDDEN } from "./secrets.js";

// Longer old values are not repeated.
const MAX_OLD_VALUE = 40;

const isObject = (value) => (typeof value === "object" && value !== null) || typeof value === "function";

// Remembers what the variables of a call had, to find the ones that are new or changed.
export class Variables {
  known = new Map();

  // `readers` are functions that return the variables from outside, called `outerNames`.
  constructor({ describer, readers, outerNames }) {
    this.describer = describer;
    this.outer = outerNames.map((name, index) => ({ name, key: `outside ${name}`, read: readers[index] }));
  }

  // `variables` are the ones of a scope, and `values` what they have now.
  *changes(variables, values) {
    for (const [index, variable] of variables.entries()) yield* this.change(variable, values[index]);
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
    // Without an object, `this` is undefined or has all the global variables.
    if (variable.name === "this" && (value === undefined || value === globalThis)) return;
    yield* this.change(variable, value);
  }

  *change({ name, key, isHoisted }, value) {
    const old = this.known.get(key);
    // A `var` exists from the start, but its line did not run yet.
    if (!old && isHoisted && value === undefined) return;
    if (old && !old.isObject && is(old.value, value)) return;

    // The text of a secret is only to see if it changed.
    const text = this.describer.describe(value);
    if (old?.text === text && old.isObject === isObject(value)) return;
    // It does not keep objects, so that the program can still free their memory.
    this.known.set(key, { text, isObject: isObject(value), value: isObject(value) ? undefined : value });

    const shown = this.describer.describeNamed(name, value);
    const canShowOld = old && shown !== HIDDEN && old.text.length <= MAX_OLD_VALUE;
    yield { name, text: shown, isNew: !old, was: canShowOld ? old.text : undefined };
  }
}
