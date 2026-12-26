// The names that the new code uses, which have to be different from the ones of the program.

// The global function that starts a call.
export const ENTER = "__playbyplay__";
// The one that finds the tracer of a file, for files that bring their own description, and the function with it.
export const OPEN = `${ENTER}open`;
export const DESCRIBE_FILE = `${ENTER}file`;

const FIRST = "$_";
const SECOND = "$_pqzjkvwxyabcdefghilmnorstuPQZJKVWXYABCDEFGHILMNORSTU0123456789";
const FRAME_NAMES = [...FIRST].flatMap((first) => [...SECOND].map((second) => first + second));

// The variable for the call in each function. With two characters, `return` can change without moving its line.
export function findFrameName(source) {
  if (source.includes(ENTER)) throw new Error(`the file already uses the name ${ENTER}`);
  const name = FRAME_NAMES.find((candidate) => !source.includes(candidate));
  if (!name) throw new Error("the file already uses all the short names that start with $ and _");
  return name;
}
