import { stripTypeScriptTypes } from "node:module";
import { isAbsolute, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { isMainThread, threadId } from "node:worker_threads";
import { rewrite } from "./core.js";

const TYPESCRIPT = "-typescript";
const BYTE_ORDER_MARK = /^\ufeff/;

// Returns what Node.js loaded, with calls to the tracer if it has functions with 'use trace'.
export function traceModule(url, loaded, { addSite, print }) {
  if (!url.startsWith("file:") || !loaded.source || !isCode(loaded.format)) return loaded;
  const content = typeof loaded.source === "string" ? loaded.source : Buffer.from(loaded.source);
  // Most files end here, without reading their syntax.
  if (!content.includes("use trace")) return loaded;

  const file = shortPath(fileURLToPath(url));
  const original = content.toString().replace(BYTE_ORDER_MARK, "");
  const isTypeScript = loaded.format?.endsWith(TYPESCRIPT);
  const format = loaded.format?.replace(TYPESCRIPT, "");
  try {
    const source = isTypeScript ? removeTypes(original) : original;
    const { code, problems } = rewrite(source, {
      file: isMainThread ? file : `worker ${threadId}, ${file}`,
      original,
      addSite,
      sourceTypes: format && [format],
    });
    for (const problem of problems) print(`playbyplay: ${problem}\n`);
    return code === undefined ? loaded : { ...loaded, format, source: code };
  } catch (error) {
    // If the file is wrong, Node.js will say it better. If not, it runs without a trace.
    print(`playbyplay: ${file}: cannot trace this file: ${error.message}\n`);
    return loaded;
  }
}

// Puts spaces in the place of the types, so all the rest stays where it is. Node.js warns that this function is new,
// which the program should not have to see.
function removeTypes(source) {
  const { emitWarning } = process;
  process.emitWarning = () => {};
  try {
    return stripTypeScriptTypes(source);
  } finally {
    process.emitWarning = emitWarning;
  }
}

// Without a format, Node.js looks at the syntax to choose one.
const isCode = (format) => !format || /^(module|commonjs)(-typescript)?$/.test(format);

// From the current folder, if the file is inside.
function shortPath(path) {
  const short = relative(process.cwd(), path);
  return short.startsWith("..") || isAbsolute(short) ? path : short;
}
