// Makes the pictures of the README from what the command really writes, one for light pages and one for dark ones:
//
//   node docs/picture.js
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const PROJECT = join(import.meta.dirname, "..");
const PROGRAM = join(PROJECT, "bin", "playbyplay.js");
const EXAMPLES = join(PROJECT, "examples");

const FONT_SIZE = 14;
const CHARACTER_WIDTH = 8.4;
const LINE_HEIGHT = 20;
const PADDING = 20;

// The colors of src/format.js, by their number in the terminal.
const THEMES = {
  light: {
    background: "#ffffff",
    border: "#d1d9e0",
    text: "#1f2328",
    36: "#1b7c83",
    33: "#9a6700",
    2: "#59636e",
    32: "#1a7f37",
    31: "#cf222e",
  },
  dark: {
    background: "#0d1117",
    border: "#3d444d",
    text: "#f0f6fc",
    36: "#56d4dd",
    33: "#e3b341",
    2: "#9198a1",
    32: "#56d364",
    31: "#ff7b72",
  },
};

// \x1b[33m starts a color, and 0 and 39 end it.
const COLOR = /\x1b\[([\d;]+)m/;
const BOLD = "1";

function runExample(name) {
  const env = { ...process.env, FORCE_COLOR: "1" };
  delete env.NO_COLOR;
  const { stdout, stderr } = spawnSync(process.execPath, [PROGRAM, name], { cwd: EXAMPLES, env, encoding: "utf8" });
  return `$ npx playbyplay ${name}\n${stderr}${stdout}`.trimEnd().split("\n");
}

const escapeXml = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

// Splitting by an expression with a group gives texts and colors by turns.
function drawLine(line, index, theme) {
  const parts = [];
  let column = 0;
  let codes = [];
  for (const [position, part] of line.split(COLOR).entries()) {
    const isColor = position % 2 === 1;
    if (isColor) {
      codes = part.split(";");
    } else if (part) {
      parts.push(drawText(part, column, codes, theme));
      column += part.length;
    }
  }
  return `<text y="${PADDING + (index + 0.75) * LINE_HEIGHT}">${parts.join("")}</text>`;
}

function drawText(text, column, codes, theme) {
  const x = (PADDING + column * CHARACTER_WIDTH).toFixed(1);
  // The length keeps the columns together with any font.
  const length = (text.length * CHARACTER_WIDTH).toFixed(1);
  const color = theme[codes.at(-1)] ?? theme.text;
  const weight = codes[0] === BOLD ? "bold" : "normal";
  // Browsers join several normal spaces.
  const content = escapeXml(text).replaceAll(" ", "\u00a0");
  return `<tspan x="${x}" textLength="${length}" fill="${color}" font-weight="${weight}">${content}</tspan>`;
}

const countColumns = (line) => line.replaceAll(new RegExp(COLOR, "g"), "").length;

function drawPicture(lines, theme) {
  const columns = Math.max(...lines.map(countColumns));
  const width = Math.ceil(columns * CHARACTER_WIDTH) + 2 * PADDING;
  const height = lines.length * LINE_HEIGHT + 2 * PADDING;
  const font = `font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace" font-size="${FONT_SIZE}"`;
  const size = `width="${width}" height="${height}"`;
  // Half a pixel inside, so that the border is sharp.
  const box = `x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="8"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" ${size} viewBox="0 0 ${width} ${height}">
<rect ${box} fill="${theme.background}" stroke="${theme.border}"/>
<g ${font}>
${lines.map((line, index) => drawLine(line, index, theme)).join("\n")}
</g>
</svg>
`;
}

const lines = runExample("average.js");
for (const [name, theme] of Object.entries(THEMES)) {
  writeFileSync(join(import.meta.dirname, `average-${name}.svg`), drawPicture(lines, theme));
}
