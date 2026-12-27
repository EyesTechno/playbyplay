// A program can remove what only Node.js has, for example to see if its code would work in a browser.
const { log } = console;
delete globalThis.Buffer;
delete globalThis.process;
const { double } = await import("./parts/double.cjs");
log(double(2), typeof Buffer, typeof process);
