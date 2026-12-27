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
npm install --save-dev github:EyesTechno/playbyplay#v0.4.0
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

`'use trace'` goes at the start of the function, before any other code. It works in functions, arrow functions with braces, methods, getters, constructors, generators and async functions. The functions that it calls are only shown if they have it too. To see all the functions of a file, put `'use trace'` at its start, before the imports. Then it also shows arrow functions without braces, if they have a name.

Without playbyplay, `'use trace'` does nothing. If you forget one in your code, nothing changes.

### Watch an expression

Write what you want to see after a colon, separated by commas. It appears each time that it changes, also if it is deep inside an object, private, or from outside the function:

```js
function pay(order) {
  'use trace: order.user.address?.city, order.lines.length'
```

It can have variables, properties and operators, but no calls. If it reads a getter or a proxy, that runs. If it fails, you see why: `order.user.name = [TypeError: Cannot read properties of undefined (reading 'name')]`.

### Only some calls

If a function runs thousands of times, say which calls you want to see:

```js
function discount(order) {
  'use trace if order.id === 3210'
```

The condition reads the parameters, `this` and the variables from outside when the function starts, with the same limits as above. Both go together: `'use trace if order.id === 3210: order.coupon'`.

### In Vitest and Vite

Add the plugin to `vitest.config.ts` or `vite.config.ts`, and run Vitest or `vite` as always:

```js
import { defineConfig } from 'vitest/config'
import playbyplay from 'playbyplay/vite'

export default defineConfig({
  plugins: [playbyplay()],
})
```

Vitest shows the trace under the name of the test, with the lines of your own TypeScript or JSX file:

```
stderr | cart.test.ts > adds the tax

total #1 cart.ts:5
        items = [{ kind: 1, price: 10 }]
    7 |   let sum: number = 0
        sum = 0
    8 |   for (const { kind, price } of items) {
        kind = 1
        price = 10
    9 |     if (kind === Kind.Book) sum += price
   10 |     else sum += price * 1.1
        sum = 11 (was 0)
   12 |   return sum
        returns 11 (2.3 ms)
```

With `vite`, the trace of the page is in the console of the browser, with colors. The one of code that Vite runs in Node.js is in the terminal. `vite build` never has a trace: its result is the same as without the plugin.

We tried it with these versions:

| | Versions |
| --- | --- |
| Vitest and Vite | 5.1 and 8.4, 4.1 and 7.3, 3.2 and 6.4, 2.1 and 5.4 |
| Pools of Vitest | `forks`, `threads`, `vmForks`, `vmThreads`, and its browser mode with Vitest 5.1 |
| Browsers, with Vite 8.4 | Chromium 161, Firefox 162, WebKit 27.2 |
| Files | `.js`, `.ts`, `.tsx` with React, and `.vue` |

The options are the environment variables below, such as `PLAYBYPLAY_REPEAT=100 npx vitest`.

## What it shows

- Each line before it runs, and then each variable that is new or changed, with the old value.
- The place that changed inside a long value, such as `state.cart.lines[12].amount = 3 (was 2)`. It looks at the first 200 values inside each variable, up to 10 levels down.
- What the function returns or throws, and how long it took. The time includes the work of the trace.
- `this`, and the variables from outside that change, in the function or in another one. It sees what methods change too, as in `seen.add(user)`.
- `took 52 ms` after a line that needed 10 ms or more.
- Which call a line belongs to. If several run at once, it says `load #2 goes on`.
- A line that repeats, 10 times in each call, and then `... lines 4 to 5, 9,998 more times`. If it fails, it shows the last one with its variables. If it never ends, it says that it is still running.

With the command, the trace goes to stderr, so it does not mix with the output of your program: `npx playbyplay app.js 2> trace.txt` writes it to a file. It has colors only in a terminal, and none with `NO_COLOR`.

| Option | Environment variable | What it does |
| --- | --- | --- |
| `--repeat 100` | `PLAYBYPLAY_REPEAT=100` | How many times a call shows the same line. Normally 10 |
| `--calls 200` | `PLAYBYPLAY_CALLS=200` | How many calls of each function it shows. Normally 50, and after them only errors |
| `--json trace.jsonl` | `PLAYBYPLAY_JSON=trace.jsonl` | Writes the trace to this file for other programs, and not to the terminal |
| `--show-secrets` | `PLAYBYPLAY_SHOW_SECRETS=1` | Also shows the values that it hides |

Options go before the file: `npx playbyplay --repeat 100 app.js`.

With `--json`, each line of the file is an event, and [src/core.js](src/core.js) says which ones there are. The command empties the file first, and the variable only adds to it. A page in a browser cannot write it.

```json
{"process":812,"thread":0,"type":"variable","call":{"name":"average","number":1,"file":"app.js","line":1},"name":"sum","text":"30","isNew":false,"was":"10"}
```

### Secrets

It writes `<hidden>` for variables, properties and results of functions with names such as `password`, `token`, `secret`, `cookie` or `apiKey`, unless they are `true`, `false`, empty or missing. It only looks at names. A password in a variable called `text` is shown, and so is one written in a line of your code. Look at a trace before you share it.

## Does it change what my program does?

It adds calls to your code while Node.js loads it, and never writes to your files. Files without `'use trace'` stay as they are. To show a value it does not run getters, `toString` or proxies, unless you watch them.

We compare programs with and without a trace, and they have to do the same:

| What | Result |
| --- | --- |
| Random programs, with loops, labels, closures, generators, async and `try` | 93,564 programs, no differences |
| The tests of acorn, express, js-yaml, lodash, marked, qs and semver, with all their functions traced | The same tests pass, all of them |
| With Vitest, the tests of Fuse.js, Immer, ufo and Zustand, with all their functions traced | The same tests pass, all of them |
| The same with Vue, and a shorter trace | 4,416 of 4,420 tests pass. Three of the others count calls of `replace`, and one compares the text of two functions |

[verify](verify) has the numbers and how to repeat it. These things are different:

- **Speed.** On our computer, a line that runs without being shown costs around 0.2 microseconds, each line of the trace around 20, and starting the program 45 ms more. For Vitest, starting with the plugin took as long as without it. That is little for normal code, but a loop that only adds numbers was 150 times slower. A line takes up to 0.1 milliseconds for each variable with hundreds of values inside, and more if an object has many thousands of properties.
- **Functions of JavaScript.** The trace uses some of them too, so a test that replaces `String.prototype.replace` to count its calls counts more. `Object.keys`, `Array.isArray` and the console are safe.
- **Depth.** A function with a trace needs more space for each call, so a very deep recursion fails earlier, at around 60% of the depth.
- **Text.** `String(traced)` returns the code with the calls. Tools that send a function to another place as text, such as `page.evaluate` of Playwright, fail with a traced function.
- **Errors.** The lines in the stack are the same. The column can be another one if several statements share a line, in the first line of a loop, and in an arrow function without braces. If the error ends the program, Node.js writes a line of code above the stack. That line can have the added calls in it, such as `$$.r =`, and in CommonJS it does not appear.

## What it does not do

- **It does not work in Jest, or with other bundlers**, such as webpack. There `'use trace'` does nothing. Vitest, `node --test` and Mocha work. Jest runs the tests in a closed space, and an ES module such as playbyplay only gets in with the experimental `--experimental-vm-modules`.
- Without Vite, no JSX, and no TypeScript that Node.js cannot run, such as `enum`.
- With Vite, it only follows the files that Vite changes. The packages in `node_modules` are normally not among them.
- With Vite 7 and older, it does not see `'use trace'` in a constructor with parameters such as `private name: string`.
- In Vitest, the coverage of a file with a trace is a little different. Take the traces out before you measure it.
- In Vitest, a loop that never ends only shows that it is still running, and not the lines before it.
- In a browser, it only recognizes proxies made after the first file with a trace loads. Showing an older one runs its code.
- It does not trace functions with the old `with`, or code from `eval`.
- It does not see a change after the first 200 values inside a variable, or below 10 levels. It only shows the `#private` fields of `this`, if the function uses them. You can watch the others.
- It does not follow a variable from outside if it has an object of a class, or comes from a package, and the function only calls its methods. You can watch those: `'use trace: cart'`.
- It does not show what `Response` and some other classes of JavaScript have inside. You can watch it: `'use trace: response.status'`.
- If reading the parameters fails, as in `({ name }) => ...` with `null`, that call is not shown.
- If a `finally` has a `return`, the error that it hides is not shown.
- Proxies are only shown as `[Proxy]`. You can watch their properties.
- If a function has another one inside with the same name as a variable, its errors are not shown.

## Others

- **A debugger** shows everything, and you can stop and look around. It is better if you do not know where the problem is. playbyplay gives you the whole story of one function as text, which you can scroll, search and compare, also in a server or in CI.
- **`console.log`** works everywhere and shows only what you choose. playbyplay saves you from writing ten of them and deleting them later.
- **[PySnooper](https://github.com/cool-RR/PySnooper)** is for Python, and the idea comes from there. It can also follow the functions inside to any depth. playbyplay does it for whole files.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Released under the MIT License.
