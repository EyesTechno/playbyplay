import { LINE_BREAK } from "./text.js";

const DIGITS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const DIGIT_BITS = 5;
const DIGIT_MASK = 0b11111;
const MORE_DIGITS = 0b100000;

// Says where each token of the source is after the changes, as the source map standard asks (ECMA-426). The code that
// is new has no place in the source, so tools such as coverage can ignore it.
export function makeSourceMap(file, editor) {
  const lines = new MappedLines();
  const tokens = editor.tokens.values();
  let token = tokens.next().value;
  for (const { text, start, length } of editor.pieces()) {
    if (length === 0) lines.addNew();
    let written = 0;
    while (token && token.start < start + length) {
      const offset = token.start - start;
      lines.advance(text.slice(written, offset));
      lines.addPlace(token.loc.start);
      written = offset;
      token = tokens.next().value;
    }
    lines.advance(text.slice(written));
  }
  return { version: 3, sources: [file], names: [], mappings: lines.toString() };
}

// Collects the places while it goes through the new text. The standard writes each number as the difference from the
// one before.
class MappedLines {
  lines = [[]];
  column = 0;
  last = { column: 0, sourceLine: 0, sourceColumn: 0 };

  advance(text) {
    const [first, ...others] = text.split(LINE_BREAK);
    this.column += first.length;
    for (const line of others) {
      this.lines.push([]);
      this.column = line.length;
      this.last.column = 0;
    }
  }

  addNew() {
    this.lines.at(-1).push(encode(this.column - this.last.column));
    this.last.column = this.column;
  }

  // Lines start at 1 in acorn, and at 0 in the map.
  addPlace({ line, column }) {
    const { last } = this;
    const sourceLine = line - 1;
    const onlySource = 0;
    const numbers = [this.column - last.column, onlySource, sourceLine - last.sourceLine, column - last.sourceColumn];
    this.lines.at(-1).push(numbers.map(encode).join(""));
    this.last = { column: this.column, sourceLine, sourceColumn: column };
  }

  toString() {
    return this.lines.map((segments) => segments.join()).join(";");
  }
}

// Base 64 with the sign in the lowest bit, and the lowest digits first: 16 is "gB".
function encode(number) {
  let rest = (Math.abs(number) << 1) | (number < 0 ? 1 : 0);
  let text = "";
  while (rest > DIGIT_MASK) {
    text += DIGITS[(rest & DIGIT_MASK) | MORE_DIGITS];
    rest >>= DIGIT_BITS;
  }
  return text + DIGITS[rest];
}
