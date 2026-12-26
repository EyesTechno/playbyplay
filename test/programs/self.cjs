// A file without a hint of its kind, that loads others and itself.
const other = require("./self.cjs");
exports.early = function early() {
  "use trace";
  return Object.keys(other);
};
exports.lazy = async function lazy() {
  "use trace";
  const { default: value, ...names } = await import("./parts/shared.js");
  return [value(), Object.keys(names), require("./parts/shared.js").count];
};
console.log(exports.early(), module.children.length, require.main === module);
exports.lazy().then(console.log);
