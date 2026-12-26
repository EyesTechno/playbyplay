export const HIDDEN = "<hidden>";

const WORDS = [
  "password",
  "passwd",
  "passphrase",
  "passcode",
  "secret",
  "token",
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

export const isSecretName = (name) => SECRET.test(name);
