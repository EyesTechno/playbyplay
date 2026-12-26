import { isAbsolute, relative } from "node:path";
import process from "node:process";

// From the current folder, if the file is inside.
export function shortPath(path) {
  const short = relative(process.cwd(), path);
  return short.startsWith("..") || isAbsolute(short) ? path : short;
}
