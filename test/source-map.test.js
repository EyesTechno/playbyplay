import assert from "node:assert/strict";
import { SourceMap } from "node:module";
import { test } from "node:test";
import { rewrite } from "../src/core.js";

const SOURCE = `export function find(list, name) {
  'use trace'
  let index = 0; while (index < list.length) {
    if (list[index] === name) return list[index]; else index++
  }
  throw new Error(\`no
    \${name}\`)
}
export const after = 1`;

function placeOf(text, part) {
  const lines = text.slice(0, text.indexOf(part)).split("\n");
  return { line: lines.length - 1, column: lines.at(-1).length };
}

const { code, map } = rewrite(SOURCE, { file: "find.js", addSite: () => 0, start: "import 'a';", hasMap: true });
const sourceMap = new SourceMap(map);
const findEntry = ({ line, column }) => sourceMap.findEntry(line, column);

for (const part of ["function find", "index = 0", "list.length", "list[index] ===", "index++", "new Error", "after"]) {
  test(`the map finds \`${part}\``, () => {
    const place = placeOf(code, part);
    const entry = findEntry(place);
    assert.equal(entry.generatedColumn, place.column);
    assert.deepEqual({ line: entry.originalLine, column: entry.originalColumn }, placeOf(SOURCE, part));
  });
}

test("the code that is new has no place in the source", () => {
  assert.equal(findEntry(placeOf(code, "import 'a'")).originalLine, undefined);
  assert.equal(findEntry(placeOf(code, ".line(")).originalLine, undefined);
});
