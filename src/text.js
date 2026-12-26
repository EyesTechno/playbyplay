// The ones of JavaScript.
export const LINE_BREAK = /\r\n|[\n\r\u2028\u2029]/;

// Control characters could change what the terminal shows, and so could the ones that change the direction of text.
const UNSAFE = /[\0-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069\ufeff]/g;
const SHORT_ESCAPES = { "\n": "\\n", "\r": "\\r", "\t": "\\t" };

export const escapeUnsafe = (text) =>
  text.replace(UNSAFE, (character) => SHORT_ESCAPES[character] ?? `\\u{${character.codePointAt(0).toString(16)}}`);

export const cut = (text, length) => (text.length > length ? `${text.slice(0, length)}...` : text);

// 1234567 is 1,234,567.
export const formatNumber = (number) => String(number).replace(/\B(?=(\d{3})+$)/g, ",");
