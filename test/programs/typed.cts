const { join }: { join: (...parts: string[]) => string } = require("node:path/posix");
function path(this: unknown, first: string, ...rest: string[]): string {
  "use trace";
  let whole: string = first;
  for (const part of rest) whole = join(whole, part);
  return whole;
}
module.exports = { path };
console.log(path("a", "b", "../c"), typeof __filename);
