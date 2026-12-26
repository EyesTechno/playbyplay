// Errors keep their type, their properties and their place.
const place = (error) => error.stack.replaceAll(import.meta.url, "file");
class Custom extends Error {
  code = 7;
}
function nothing(user) {
  "use trace";
  const name = "Ana";
  return user.name.first + name;
}
function deep(level) {
  "use trace";
  if (level === 0) {
    throw new Custom("deep");
  }
  // A comment.
  deep(level - 1)
}
function again() {
  "use trace"
  try {
    deep(1)
  } catch (error) {
    error.seen = true
    throw error
  } finally {
    console.log("finally")
  }
}
function wrapped() {
  "use trace";
  try {
    nothing({});
  } catch (cause) {
    throw new Error("wrapped", { cause });
  }
}
function primitive() {
  "use trace";
  throw null;
}
function inLoop(list) {
  "use trace";
  for (const item of list) {
    item.run();
  }
}
function whileTest(node) {
  "use trace";
  while (node.next.value) {
    node = node.next;
  }
}
function lost() {
  "use trace";
  try {
    throw new Error("lost");
  } finally {
    return "kept";
  }
}
const rejects = async () => {
  "use trace";
  await null;
  const value = undefined;
  await value.missing;
};
for (const run of [
  () => nothing(),
  () => nothing({}),
  () => deep(2),
  again,
  wrapped,
  primitive,
  () => inLoop([{ run() {} }, {}]),
  () => whileTest({ next: { value: 1 } }),
  lost,
]) {
  try {
    console.log("result", run());
  } catch (error) {
    console.log(error && place(error), error?.code, error?.seen, error && Object.keys(error));
    if (error?.cause) console.log(place(error.cause));
  }
}
await rejects().catch((error) => console.log(place(error)));
const depth = () => {
  "use trace";
  return depth();
};
try {
  depth();
} catch (error) {
  console.log(error.name, error.message);
}
