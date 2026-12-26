import { writeSync } from "node:fs";

// The program could change it later.
const write = writeSync;
const STDERR = 2;
const RETRY_MILLISECONDS = 5;
const sleeper = new Int32Array(new SharedArrayBuffer(4));
let isOpen = true;

// Writes to stderr at once, so that the text is there even if the program ends suddenly. It does not use
// process.stderr, because tests often replace it to see what the program writes.
export function print(text) {
  let bytes = Buffer.from(text);
  while (isOpen && bytes.length) {
    try {
      bytes = bytes.subarray(write(STDERR, bytes));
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
}
