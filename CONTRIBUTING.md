# Contributing

Thanks for helping. You need Node.js 22.15 or later. Run `npm ci` and `npm test`.

## How it works

1. `src/register.js` asks Node.js to give it each file before it runs.
2. `src/rewrite.js` finds the functions with `'use trace'`, and `src/function-rewriter.js` adds calls to them. Its first comment has an example. `src/directive.js` reads what comes after `'use trace'`.
3. `src/call.js` gets those calls while the program runs, and `src/variables.js` finds what changed. For the inside of objects it compares copies, with `src/snapshot.js` and `src/differences.js`.
4. `src/format.js` turns that into text, and `src/output.js` writes it.

With Vite, `src/vite.js` takes the place of 1. It gets the code after the other plugins, and `src/original-place.js` finds the lines that the person wrote. The code runs in another process or in a browser, so each file takes the description of its functions with it, and `src/vite-runtime.js` reads it there.

`src/core.js` puts 2, 3 and the text of 4 together without Node.js, so that they can run in other places. It explains how to use them. A test checks that they only import acorn.

## Rules

- **The program must do the same with a trace.** If you change what is added to the code, add a program to `test/programs` and run `node verify/fuzz.js`.
- Showing a value must not run code of the program. `src/describe.js` reads objects with the functions of `src/intrinsics.js`.
- The new code goes at the end of the line before, so that errors keep their place.
- acorn is the only dependency. Vite and Vitest are only for the tests, and `src/vite-runtime.js` cannot import anything of Node.js.
- If you change the plugin, run `node verify/browser.js` too. [verify](verify) says how.

## The pictures

`node docs/picture.js` makes the pictures of the README from what the command writes. Run it if the text changes.
