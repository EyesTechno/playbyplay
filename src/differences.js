import { describeString } from "./describe.js";
import { is } from "./intrinsics.js";

const SIZE_NAMES = { list: "length", map: "size" };
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;

// Compares two nodes of snapshot.js that belong to `path`, and returns the places inside that are not the same, with
// the ones near the top first:
//
//   path      "state.lines[3].price"
//   node      the new one, or undefined if it is gone
//   old       the old one, or undefined if it is new
export function findDifferences(old, node, path) {
  if (!canCompareInside(old, node)) return isSame(old, node) ? [] : [{ path, old, node }];
  const differences = [];
  const pairs = [{ path, old, node }];
  // More are added while it goes through them.
  for (const pair of pairs) {
    for (const inside of changedPairs(pair)) {
      if (canCompareInside(inside.old, inside.node)) pairs.push(inside);
      else differences.push(inside);
    }
  }
  return differences;
}

const canCompareInside = (old, node) =>
  Boolean(old?.kind) && old.kind === node?.kind && old.className === node.className;

const isSame = (old, node) => !old.kind && !node.kind && old.text === node.text && is(old.value, node.value);

// What two nodes have inside that is not the same, or that has to be compared inside. It only has what both copies are
// sure of: a part that did not fit in one of them is not a change. Then the size can say that something changed.
function changedPairs({ path, old, node }) {
  if (!old.entries || !node.entries) return [];
  const pairs = [];
  const add = (key, one, other) => pairs.push({ path: path + pathStep(node.kind, key), old: one, node: other });
  for (const [key, inside] of node.entries) {
    const oldInside = old.entries.get(key);
    if (oldInside ? !isSame(oldInside, inside) : isWhole(old)) add(key, oldInside, inside);
  }
  for (const [key, oldInside] of old.entries) {
    if (isWhole(node) && !node.entries.has(key)) add(key, oldInside, undefined);
  }
  const sizeName = SIZE_NAMES[node.kind];
  if (sizeName && old.size !== node.size && !(isWhole(old) && isWhole(node))) {
    pairs.push({ path: `${path}.${sizeName}`, old: { value: old.size }, node: { value: node.size } });
  }
  return pairs;
}

const isWhole = ({ entries, size }) => entries.size === size;

function pathStep(kind, key) {
  if (kind === "map") return `.get(${key})`;
  if (kind === "list") return `[${key}]`;
  return IDENTIFIER.test(key) ? `.${key}` : `[${describeString(key)}]`;
}
