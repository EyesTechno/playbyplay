# Checks

The tests in `test/programs` are small programs that run with and without a trace. These checks are larger, and `npm test` does not run them.

## Random programs

```bash
node verify/fuzz.js 200000
```

It makes programs from numbers, always the same ones for the same numbers, and traces all their functions. It compares every value that they show, in order and with its line, and their errors. If one is different, it stops and prints it. `node verify/fuzz.js 1 568` only runs number 568.

With `node verify/fuzz.js 100000`, on Node.js 24.24: 93,564 programs do the same, with 722,614 calls of functions, and none does something else. The other 6,436 are not valid JavaScript, so they do not run.

It found one mistake: a loop whose body declares a variable with the name of a parameter failed with a trace. The text of functions is not compared, because it is different on purpose.

## Tests of other packages

It runs code of other people, so use a container:

```bash
node verify/packages.js install /tmp/packages
node verify/packages.js test /tmp/packages
```

It runs the tests of each package twice, the second time with all the functions traced. The trace is made but not written. With Node.js 24.24, on 26 December 2026:

| Package | Functions | Calls | Without | With | Time |
| --- | --- | --- | --- | --- | --- |
| acorn 8.15.0 | 435 | 2,008,144 | 6,975 pass | 6,975 pass | 0.2 s, 10.5 s |
| express 5.1.0 | 109 | 50,460 | 1,234 pass | 1,234 pass | 1.3 s, 3.0 s |
| js-yaml 4.1.0 | 146 | 289,988 | 284 pass | 284 pass | 0.2 s, 4.8 s |
| lodash 4.17.21 | 691 | 24,260,819 | 6,794 pass | 6,794 pass | 9.7 s, 15.5 s |
| marked 15.0.0 | 945 | 3,995,196 | 1,842 pass | 1,842 pass | 1.1 s, 9.2 s |
| qs 6.14.0 | 37 | 18,059 | 797 pass | 797 pass | 0.2 s, 0.6 s |
| semver 7.7.2 | 5,901 | 249,350 | 9,923 pass | 9,923 pass | 5.5 s, 17.4 s |

A package that runs in several processes counts its functions once for each. The tests of lodash remove parts of JavaScript, such as `Object.create`, and load lodash again. acorn needs them, so that only works because the check remembers the code from the first time.

The same with packages that use Vitest, on the same day. `verify/vitest-config.js` adds the plugin to the configuration of each package:

| Package | Vitest | Functions | Calls | Without | With | Time |
| --- | --- | --- | --- | --- | --- | --- |
| Fuse.js 7.5.0 | 2.1 | 334 | 19,269 | 390 pass | 390 pass | 3.7 s, 5.9 s |
| Immer 11.2.26 | 3.2 | 5,063 | 13,315,787 | 4,714 pass | 4,714 pass | 4.2 s, 25.6 s |
| ufo 1.6.4 | 4.1 | 577 | 4,306 | 489 pass | 489 pass | 1.0 s, 1.6 s |
| Vue 3.5.48 | 4.1 | 145,022 | 13,672,830 | 4,420 pass | 4,416 pass | 30.2 s, 93.4 s |
| Zustand 5.1.1 | 5.1 | 702 | 10,379 | 298 pass | 298 pass | 7.0 s, 8.9 s |

Vue only has the trace of the first call of each function, because some of its tests wait 5 ms for something else. Three of the four that fail count the calls of `String.prototype.replace`, which the trace uses too. The other one compares two functions by their text.

The tests of marked give one second to each example, and on a busy computer two of them once took longer.

It found one mistake: a test of Immer counts the calls of `Object.keys`, and it also counted the ones of the trace.

## Browsers

`node verify/browser.js` opens a page with and without a trace in Chromium, Firefox and WebKit. Its first lines say what it needs.

## Speed

```bash
node bin/playbyplay.js verify/speed.js 2> trace.txt
```
