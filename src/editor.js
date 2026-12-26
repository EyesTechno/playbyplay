// Collects changes to a text. They can come in any order. The ones at the same place stay in the order they came in.
export class Editor {
  edits = [];

  // `tokens` are the ones of acorn.
  constructor(source, tokens) {
    this.source = source;
    this.tokens = tokens;
  }

  insert(at, text) {
    this.replace(at, 0, text);
  }

  replace(at, length, text) {
    this.edits.push({ at, length, text });
  }

  tokenBefore(position) {
    let low = 0;
    let high = this.tokens.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.tokens[middle].start < position) low = middle + 1;
      else high = middle;
    }
    return this.tokens[low - 1];
  }

  apply() {
    const parts = [];
    let position = 0;
    for (const { at, length, text } of this.edits.toSorted((one, other) => one.at - other.at)) {
      parts.push(this.source.slice(position, at), text);
      // Another change can be at the start of what this one replaces.
      position = Math.max(position, at + length);
    }
    parts.push(this.source.slice(position));
    return parts.join("");
  }
}
