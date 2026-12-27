export const HIDDEN = "<hidden>";

const WORDS = [
  "password",
  "passwd",
  "passphrase",
  "passcode",
  "secret",
  // But not in tokenize or tokenizer, which split a text.
  "token(?!i[sz])",
  "credential",
  "authorization",
  "cookie",
];

// A variable called just `key` is often the key of an object, so it needs one of these before it: apiKey, private_key.
const KINDS_OF_KEYS = [
  "api",
  "access",
  "private",
  "encryption",
  "signing",
  "auth",
  "client",
  "master",
  "service",
  "ssh",
];

const SECRET = new RegExp(`${WORDS.join("|")}|^pwd$|(${KINDS_OF_KEYS.join("|")})[_-]?key`, "i");

// The same names come again and again, and looking for all the words is slow.
const MAX_KNOWN = 1000;
const known = new Map();

export function isSecretName(name) {
  const answer = known.get(name);
  if (answer !== undefined) return answer;
  const isSecret = SECRET.test(name);
  if (known.size < MAX_KNOWN) known.set(name, isSecret);
  return isSecret;
}

// The password in ftp://ana:password@example.com.
const ADDRESS_PASSWORD = /^([^/?#]*\/\/[^/?#:@]*:)[^/?#@]+(?=@)/;
// `token=abc` in https://example.com/?page=2&token=abc.
const ADDRESS_VALUE = /([^?&#=]+)=([^&#]+)/g;

export const hideInAddress = (address) =>
  address
    .replace(ADDRESS_PASSWORD, `$1${HIDDEN}`)
    .replace(ADDRESS_VALUE, (pair, name) => (isSecretName(name) ? `${name}=${HIDDEN}` : pair));
