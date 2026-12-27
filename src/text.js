// The ones of JavaScript.
export const LINE_BREAK = /\r\n|[\n\r\u2028\u2029]/;

const UNSAFE_PARTS = [
  // Control characters could change what the terminal shows, and so could the ones that change the direction of text.
  "\\0-\\x1f\\x7f-\\x9f\\u200e\\u200f\\u2028-\\u202e\\u2066-\\u2069",
  // These cannot be seen or look like a space, so a text with one is not equal to another that looks the same. The ones
  // that join letters or emojis are normal in a text.
  "\\xa0\\xad\\u2000-\\u200b\\u202f\\u205f\\u2060\\ufeff",
];
const UNSAFE = new RegExp(`[${UNSAFE_PARTS.join("")}]`, "g");
const SHORT_ESCAPES = { "\n": "\\n", "\r": "\\r", "\t": "\\t" };

export const escapeUnsafe = (text) =>
  text.replace(UNSAFE, (character) => SHORT_ESCAPES[character] ?? `\\u{${character.codePointAt(0).toString(16)}}`);

export const cut = (text, length) => (text.length > length ? `${text.slice(0, length)}...` : text);

// The same as cut(escapeUnsafe(text), length), without reading all of a text that can be very long. One character more
// is enough to know that something is missing, because the escaped text is never shorter.
export const cutSafely = (text, length) => cut(escapeUnsafe(text.slice(0, length + 1)), length);

// 1234567 is 1,234,567.
export const formatNumber = (number) => String(number).replace(/\B(?=(\d{3})+$)/g, ",");
