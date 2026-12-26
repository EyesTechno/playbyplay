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

  // In front of the ones that are already at this place.
  insertFirst(at, text) {
    this.edits.unshift({ at, length: 0, text });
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

  // The `=>` of an arrow function whose body starts at a position.
  arrowBefore(position) {
    let token = this.tokenBefore(position);
    while (token.type.label !== "=>") token = this.tokenBefore(token.start);
    return token;
  }

  apply() {
    return this.pieces()
      .map(({ text }) => text)
      .join("");
  }

  // The new text in order. Each piece has the place in the source that it comes from, with a length of 0 if it is new.
  pieces() {
    const pieces = [];
    let position = 0;
    const keepUntil = (end) => {
      if (end <= position) return;
      pieces.push({ text: this.source.slice(position, end), start: position, length: end - position });
      position = end;
    };
    for (const { at, length, text } of this.edits.toSorted((one, other) => one.at - other.at)) {
      keepUntil(at);
      pieces.push({ text, start: at, length });
      // Another change can be at the start of what this one replaces.
      position = Math.max(position, at + length);
    }
    keepUntil(this.source.length);
    return pieces;
  }
}
