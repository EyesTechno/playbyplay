// The consoles of browsers take colors as CSS. These can be read on white and on black.
const STYLES = {
  "\x1b[1;36m": "color: #0891b2; font-weight: bold",
  "\x1b[33m": "color: #b45309",
  "\x1b[2m": "color: #808080",
  "\x1b[32m": "color: #16a34a",
  "\x1b[31m": "color: #dc2626",
  "\x1b[0m": "",
};
const TERMINAL_COLOR = /\x1b\[[\d;]+m/g;

// Turns text with the colors of a terminal into what console.log needs: "\x1b[2mhi\x1b[0m" is "%chi%c" and two styles.
export function toConsoleArguments(text) {
  const styles = [];
  const template = text.replaceAll("%", "%%").replaceAll(TERMINAL_COLOR, (color) => {
    styles.push(STYLES[color]);
    return "%c";
  });
  return [template, ...styles];
}
