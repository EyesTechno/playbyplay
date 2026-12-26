import { SourceMap } from "node:module";
import { LINE_BREAK } from "./text.js";

const FIRST_WORD = /^[\w$]+|^./;

const splitLines = (text) => text.split(LINE_BREAK);
const wordAt = (lines, line, column) => lines[line]?.slice(column).match(FIRST_WORD)?.[0];

// Returns the `findPlace` of rewrite.js for code that a compiler made from `original`. `map` is its source map.
//
// Compilers add code of their own, such as `_s()` in React components, and the map does not say so: the closest place
// before it is another statement. But then the original does not have the same word there.
export function createPlaceFinder({ code, original, map }) {
  const sourceMap = new SourceMap(map);
  const codeLines = splitLines(code);
  const originalLines = splitLines(original);

  return ({ line, column }) => {
    const codeLine = line - 1;
    const { generatedLine, generatedColumn, originalLine, originalColumn } = sourceMap.findEntry(codeLine, column);
    if (originalLine === undefined) return { line: 1, isExact: false };
    const isAtStart = generatedColumn === column;
    // esbuild gives the place of a statement to the spaces before it.
    const isIndent = codeLines[codeLine].slice(generatedColumn, column).trim() === "";
    const distance = isIndent ? 0 : column - generatedColumn;
    const word = wordAt(codeLines, codeLine, column);
    const isSameWord = word === wordAt(originalLines, originalLine, originalColumn + distance);
    const isExact = generatedLine === codeLine && (isAtStart || isSameWord);
    return { line: originalLine + 1, isExact };
  };
}
