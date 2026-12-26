import { declaredNames, lexicalNames } from "./syntax.js";

// The expressions that a function watches, such as `user.city` in 'use trace: user.city'. Each place of the function
// gets the ones whose variables it can read.
export class Watches {
  readTexts = new Set();

  // `outerNames` are the variables from outside that the trace already shows.
  constructor(node, { watches, privateNames, outerNames }) {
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
    const readable = this.watches.filter(({ names, privateNames }) => {
      const hasNames = names.every((name) => this.canRead(name, scope));
      return hasNames && privateNames.every((name) => this.privateNames.includes(name));
    });
    for (const { text } of readable) this.readTexts.add(text);
    return readable;
  }

  // A variable of the function that is not in the scope is not ready yet, or it is the one of another block.
  canRead(name, scope) {
    if (scope.has(name)) return !scope.get(name).isHoisted;
    return !this.ownNames.has(name) || this.functionNames.includes(name);
  }

  unreadable() {
    return this.watches.map(({ text }) => text).filter((text) => !this.readTexts.has(text));
  }
}
