import { declaredNames, lexicalNames } from "./syntax.js";

// The expressions of a directive, such as `user.city` in 'use trace: user.city'. Each place of the function gets the
// ones whose variables it can read.
export class Watches {
  readTexts = new Set();

  // `outerNames` are the variables from outside that the trace already shows.
  constructor(node, { condition, watches, privateNames, outerNames }) {
    this.condition = condition;
    this.ownNames = declaredNames(node);
    this.functionNames = lexicalNames(node.body.body.filter(({ type }) => type === "FunctionDeclaration"));
    this.privateNames = privateNames;
    // The trace shows the variables of the function anyway.
    this.watches = watches.filter(({ text }) => !this.ownNames.has(text) && !outerNames.includes(text));
  }

  describe(scope) {
    return this.readable(scope).map(({ text }) => ({ name: text, key: `watched ${text}`, isWatched: true }));
  }

  // In functions, because reading them can fail.
  read(scope) {
    return this.readable(scope).map(({ text }) => `()=>(${text})`);
  }

  readable(scope) {
    const readable = this.watches.filter((watch) => this.canRead(watch, scope));
    for (const { text } of readable) this.readTexts.add(text);
    return readable;
  }

  // The last argument of the call that starts the function, if it is only shown when something holds.
  readCondition(scope) {
    if (!this.condition || !this.canRead(this.condition, scope)) return "";
    this.readTexts.add(this.condition.text);
    return `,()=>(${this.condition.text})`;
  }

  canRead({ names, privateNames }, scope) {
    const hasNames = names.every((name) => this.hasName(name, scope));
    return hasNames && privateNames.every((name) => this.privateNames.includes(name));
  }

  // A variable of the function that is not in the scope is not ready yet, or it is the one of another block.
  hasName(name, scope) {
    if (scope.has(name)) return !scope.get(name).isHoisted;
    return !this.ownNames.has(name) || this.functionNames.includes(name);
  }

  unreadable() {
    const all = this.condition ? [this.condition, ...this.watches] : this.watches;
    return all.map(({ text }) => text).filter((text) => !this.readTexts.has(text));
  }
}
