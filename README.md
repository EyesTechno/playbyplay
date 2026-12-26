# playbyplay

See what a JavaScript function does, line by line. Put `'use trace'` in it and run your program.

This function returns `NaN`. Why?

```js
function average(prices) {
  'use trace'
  let sum = 0
  for (let i = 0; i <= prices.length; i++) {
    sum += prices[i]
  }
  return sum / prices.length
}

console.log('Average:', average([10, 20]))
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/average-dark.svg">
  <img src="docs/average-light.svg" alt="The terminal shows each line that ran and each change: i = 0, sum = 10, i = 1, sum = 30, and then i = 2 (was 1), sum = NaN (was 30). It ends with: returns NaN.">
</picture>

The list has two prices, but `i` gets to 2, and there `sum` turns into `NaN`. The `<=` should be `<`.

## Use it

It needs Node.js 22.15 or later. There is nothing to configure. Install it in your project:

```bash
npm install --save-dev github:EyesTechno/playbyplay#v0.1.0
```

Then run your program or your tests with it:

```bash
npx playbyplay app.js
npx playbyplay --test
```

It is not on npm yet, so without the first step `npx playbyplay` does not find it.

Everything after `playbyplay` goes to Node.js, so `--test`, `--env-file` and the arguments of your program work as always. You can also use it without its command:

```bash
node --import playbyplay app.js
node --import playbyplay --test
```

It works with ES modules, CommonJS, and TypeScript that Node.js runs itself. In Node.js 22 before 22.18, that needs `--experimental-strip-types`.

`'use trace'` goes at the start of the function, before any other code. It works in functions, arrow functions with braces, methods, getters, constructors, generators and async functions. The functions that it calls are only shown if they have it too.

Without playbyplay, `'use trace'` does nothing. If you forget one in your code, nothing changes.

## What it shows

- Each line before it runs, and then each variable that is new or changed, with the old value.
- What the function returns or throws, and how long it took. The time includes the work of the trace.
- `this`, and the variables from outside the function that it changes.
- `took 52 ms` after a line that needed 10 ms or more.
- Which call a line belongs to. If several run at once, it says `load #2 goes on`.
- A line that repeats, 10 times in each call, and then `... lines 4 to 5, 9,998 more times`. If it fails, it shows the last one with its variables. If it never ends, it says that it is still running.

The trace goes to stderr, so it does not mix with the output of your program: `npx playbyplay app.js 2> trace.txt` writes it to a file. It has colors only in a terminal, and none with `NO_COLOR`.

| Option | Environment variable | What it does |
| --- | --- | --- |
| `--repeat 100` | `PLAYBYPLAY_REPEAT=100` | How many times a call shows the same line. Normally 10 |
| `--calls 200` | `PLAYBYPLAY_CALLS=200` | How many calls of each function it shows. Normally 50, and after them only errors |
| `--show-secrets` | `PLAYBYPLAY_SHOW_SECRETS=1` | Also shows the values that it hides |

Options go before the file: `npx playbyplay --repeat 100 app.js`.

### Secrets

It writes `<hidden>` for variables, properties and results of functions with names such as `password`, `token`, `secret`, `cookie` or `apiKey`. It only looks at names. A password in a variable called `text` is shown, and so is one written in a line of your code. Look at a trace before you share it.

## Does it change what my program does?

It adds calls to your code while Node.js loads it, and never writes to your files. Files without `'use trace'` stay as they are. To show a value it does not run getters, `toString` or proxies.

We compare programs with and without a trace, and they have to do the same:

| What | Result |
| --- | --- |
| Random programs, with loops, labels, closures, generators, async and `try` | 93,592 programs, no differences |
| The tests of acorn, express, js-yaml, lodash, marked, qs and semver, with all their functions traced | The same tests pass, all of them |

[verify](verify) has the numbers and how to repeat it. These things are different:

- **Speed.** On our computer, a line that runs without being shown costs around 0.3 microseconds, each line of the trace around 20, and starting the program 45 ms more. That is little for normal code, but a loop that only adds numbers was 350 times slower. Objects with many thousands of properties are slow to show.
- **Depth.** A function with a trace needs more space for each call, so a very deep recursion fails earlier, at around 60% of the depth.
- **Text.** `String(traced)` returns the code with the calls. Tools that send a function to another place as text, such as `page.evaluate` of Playwright, fail with a traced function.
- **Errors.** The lines in the stack are the same. The column can be another one if several statements share a line, and in the first line of a loop. If the error ends the program, Node.js writes a line of code above the stack. That line can have the added calls in it, such as `$$.r =`, and in CommonJS it does not appear.

## What it does not do

- **It does not work in browsers or with bundlers**, such as Vite or webpack. There `'use trace'` does nothing.
- It does not work in test runners that load the files themselves, such as Jest and Vitest. `node --test` and Mocha work.
- No JSX, and no TypeScript that Node.js cannot run, such as `enum`.
- It does not trace arrow functions without braces, functions with the old `with`, or code from `eval`.
- It compares what it shows. A change in item 50 of a list, or deep inside an object, does not appear.
- Proxies are only shown as `[Proxy]`.
- If a function has another one inside with the same name as a variable, its errors are not shown.

## Others

- **A debugger** shows everything, and you can stop and look around. It is better if you do not know where the problem is. playbyplay gives you the whole story of one function as text, which you can scroll, search and compare, also in a server or in CI.
- **`console.log`** works everywhere and shows only what you choose. playbyplay saves you from writing ten of them and deleting them later.
- **[PySnooper](https://github.com/cool-RR/PySnooper)** is for Python, and the idea comes from there. It can also watch expressions and follow the functions inside, which playbyplay does not.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Released under the MIT License.
