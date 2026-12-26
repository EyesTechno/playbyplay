// The part of playbyplay that knows nothing about Node.js: text goes in, and text and events come out. It only needs
// acorn, so it can also run in a browser or a worker.
//
//   const tracer = createTracer({ onEvent });
//   const { code, problems } = rewrite(source, { file: "app.js", addSite: tracer.addSite });
//   globalThis[ENTER] = tracer.enter;
//
// `code` is the program with calls to the tracer, or undefined if no function has 'use trace'. Its lines keep their
// numbers. `problems` are texts about the functions that it cannot trace.
//
// onEvent gets one object for each thing that happens. They have a `type` and a `call`: { name, number, file, line }.
//
//   call        a function starts
//   line        a line is about to run: line, text, isCut (it goes on in the next one)
//   variable    it is new or has another value: name, text, isNew, was (the old text, if it is short)
//               `name` can also be a watched expression, or a place inside a variable, such as "state.lines[3].price"
//   gone        something that was inside a variable: name, was
//   more        a variable has other changes inside, and there are too many to show: name, count
//   slow        the last line took a while: milliseconds
//   repeat      lines that ran without events: times, from, to, isRunning
//   return      text, milliseconds
//   error       text, milliseconds
//   stop        a generator that was closed before its end: milliseconds
//   condition   the `if` of the function failed, so the call is not shown: text
//   quiet       the function ran many times, so from now on it only has events for errors: calls
//
// createFormatter({ hasColors }) returns a function that turns an event into text for a terminal.
export { createFormatter } from "./format.js";
export { ENTER, rewrite } from "./rewrite.js";
export { createTracer } from "./tracer.js";
