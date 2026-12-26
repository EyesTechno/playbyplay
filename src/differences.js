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
  const differences = [];
  const pairs = [{ path, old, node }];
  // More are added while it goes through them.
  for (const pair of pairs) {
    if (!isSameKind(pair)) differences.push(pair);
    else if (pair.node.kind) pairs.push(...pairsInside(pair));
  }
  return differences;
}

// If two nodes are equal, or can only be different inside.
function isSameKind({ old, node }) {
  if (!old || !node || old.kind !== node.kind || old.label !== node.label) return false;
  return node.kind !== undefined || (old.text === node.text && is(old.value, node.value));
}

// Only what both copies are sure of: a part that did not fit in one of them is not a change. Then the size can say that
// something changed.
function pairsInside({ path, old, node }) {
  const pairs = [];
  if (!old.entries || !node.entries) return pairs;
  const keys = new Set([...old.entries.keys(), ...node.entries.keys()]);
  for (const key of keys) {
    const pair = { path: path + pathStep(node.kind, key), old: old.entries.get(key), node: node.entries.get(key) };
    if ((pair.old || isWhole(old)) && (pair.node || isWhole(node))) pairs.push(pair);
  }
  const sizeName = SIZE_NAMES[node.kind];
  if (sizeName && !(isWhole(old) && isWhole(node))) {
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
