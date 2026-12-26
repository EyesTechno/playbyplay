import { resolve } from "node:path";

// The options of the command. It gives them to the program in environment variables, which also work with --import.
export const OPTIONS = {
  "--repeat": { variable: "PLAYBYPLAY_REPEAT", value: "number" },
  "--calls": { variable: "PLAYBYPLAY_CALLS", value: "number" },
  "--json": { variable: "PLAYBYPLAY_JSON", value: "file" },
  "--show-secrets": { variable: "PLAYBYPLAY_SHOW_SECRETS" },
};

export const isCount = (text) => /^[1-9]\d{0,8}$/.test(text);

const readCount = (text = "") => (isCount(text) ? Number(text) : undefined);

export const readSettings = (env) => ({
  repeat: readCount(env.PLAYBYPLAY_REPEAT),
  calls: readCount(env.PLAYBYPLAY_CALLS),
  jsonFile: env.PLAYBYPLAY_JSON ? resolve(env.PLAYBYPLAY_JSON) : undefined,
  showSecrets: env.PLAYBYPLAY_SHOW_SECRETS === "1",
});

// See https://no-color.org and https://force-color.org.
export function wantsColors(env, isTerminal) {
  if (env.NO_COLOR) return false;
  if (env.FORCE_COLOR) return env.FORCE_COLOR !== "0";
  return isTerminal && env.TERM !== "dumb";
}
