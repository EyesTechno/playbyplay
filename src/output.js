// `Buffer` is imported, because the program can remove the global one.
import { Buffer } from "node:buffer";
import { openSync, writeSync } from "node:fs";

// The program could change it later.
const write = writeSync;
const STDERR = 2;
const RETRY_MILLISECONDS = 5;
const sleeper = new Int32Array(new SharedArrayBuffer(4));

// It does not use process.stderr, because tests often replace it to see what the program writes.
export const print = createWriter(STDERR);

// Returns a function that adds text to the end of a file.
export const openFile = (path) => createWriter(openSync(path, "a"));

// The function that it returns writes at once, so that the text is there even if the program ends suddenly.
function createWriter(file) {
  let isOpen = true;
  return (text) => {
    let bytes = Buffer.from(text);
    while (isOpen && bytes.length) {
      try {
        bytes = bytes.subarray(write(file, bytes));
      } catch (error) {
        if (error.code === "EAGAIN") {
          // The reader is slow.
          Atomics.wait(sleeper, 0, 0, RETRY_MILLISECONDS);
        } else {
          // Nobody reads it, which is no reason to stop the program.
          isOpen = false;
        }
      }
    }
  };
}
