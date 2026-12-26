import { escapeUnsafe, formatNumber } from "./text.js";

const MAX_LINE = 160;
const INDENT = " ".repeat(8);
const LINE_NUMBER_WIDTH = 5;

// The events whose text says which function it is.
const WITH_NAME = new Set(["call", "quiet", "condition"]);
const COLORS = { title: "1;36", name: "33", dim: "2", good: "32", bad: "31" };

// Returns a function that turns the events of core.js into text. It remembers the last call, to say when another one
// goes on.
export function createFormatter({ hasColors = false } = {}) {
  const paint = (color, text) => (hasColors ? `\x1b[${COLORS[color]}m${text}\x1b[0m` : text);
  let lastCall;

  return (event) => {
    const separator = lastCall === undefined || lastCall === event.call ? "" : "\n";
    const isBack = !WITH_NAME.has(event.type) && lastCall !== event.call;
    lastCall = event.call;
    const title = isBack ? `${callTitle(event.call, paint)} ${paint("dim", "goes on")}\n` : "";
    return `${separator}${title}${FORMATS[event.type](event, paint)}\n`;
  };
}

const callTitle = ({ name, number }, paint) => paint("title", `${escapeUnsafe(name)} #${number}`);

const FORMATS = {
  call({ call }, paint) {
    return `${callTitle(call, paint)} ${paint("dim", `${call.file}:${call.line}`)}`;
  },

  quiet({ call, calls }, paint) {
    const text = `${escapeUnsafe(call.name)} ran ${formatNumber(calls)} times. From now on it only shows errors.`;
    return paint("dim", text);
  },

  condition({ call, text }, paint) {
    return paint("dim", `${escapeUnsafe(call.name)} is not shown when its condition fails: ${text}`);
  },

  line({ line, text, isCut }, paint) {
    const code = escapeUnsafe(text.replaceAll("\t", "  ")).trimEnd();
    const number = paint("dim", `${String(line).padStart(LINE_NUMBER_WIDTH)} |`);
    const more = isCut || code.length > MAX_LINE ? paint("dim", " ...") : "";
    return `${number} ${code.slice(0, MAX_LINE)}${more}`;
  },

  variable({ name, text, isNew, was }, paint) {
    const old = was === undefined ? "changed" : `was ${was}`;
    const note = isNew ? "" : paint("dim", ` (${old})`);
    return `${INDENT}${paint("name", name)} = ${text}${note}`;
  },

  gone({ name, was }, paint) {
    const old = was === undefined ? "" : ` (was ${was})`;
    return `${INDENT}${paint("name", name)} ${paint("dim", `is gone${old}`)}`;
  },

  more({ name, count }, paint) {
    const changes = count === 1 ? "change" : "changes";
    return `${INDENT}${paint("dim", `... ${formatNumber(count)} more ${changes} in ${name}`)}`;
  },

  slow({ milliseconds }, paint) {
    return `${INDENT}${paint("dim", `took ${formatDuration(milliseconds)}`)}`;
  },

  repeat({ times, from, to, isRunning }, paint) {
    const lines = from === to ? `line ${from}` : `lines ${from} to ${to}`;
    const count = `${formatNumber(times)} more ${times === 1 ? "time" : "times"}`;
    const end = isRunning ? " and still running" : "";
    return `${INDENT}${paint("dim", `... ${lines}, ${count}${end}`)}`;
  },

  return({ text, milliseconds }, paint) {
    return `${INDENT}${paint("good", "returns")} ${text} ${paint("dim", `(${formatDuration(milliseconds)})`)}`;
  },

  error({ text, milliseconds }, paint) {
    return `${INDENT}${paint("bad", "throws")} ${text} ${paint("dim", `(${formatDuration(milliseconds)})`)}`;
  },

  stop({ milliseconds }, paint) {
    return `${INDENT}stops early ${paint("dim", `(${formatDuration(milliseconds)})`)}`;
  },
};

function formatDuration(milliseconds) {
  if (milliseconds >= 1000) return `${(milliseconds / 1000).toFixed(1)} s`;
  return `${milliseconds.toFixed(milliseconds < 10 ? 1 : 0)} ms`;
}
