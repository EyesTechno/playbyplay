# Checks

The tests in `test/programs` are small programs that run with and without a trace. These checks are larger, and `npm test` does not run them.

## Random programs

```bash
node verify/fuzz.js 200000
```

It makes programs from numbers, always the same ones for the same numbers, and traces all their functions. It compares every value that they show, in order and with its line, and their errors. If one is different, it stops and prints it. `node verify/fuzz.js 1 568` only runs number 568.

With `node verify/fuzz.js 100000`, on Node.js 24.24: 93,592 programs do the same, with 336,410 calls of functions, and none does something else. The other 6,408 are not valid JavaScript, so they do not run.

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
| acorn 8.15.0 | 435 | 2,008,144 | 6,975 pass | 6,975 pass | 0.3 s, 8.8 s |
| express 5.1.0 | 108 | 50,425 | 1,234 pass | 1,234 pass | 2.3 s, 3.6 s |
| js-yaml 4.1.0 | 146 | 278,591 | 284 pass | 284 pass | 0.4 s, 3.9 s |
| lodash 4.17.21 | 691 | 21,149,459 | 6,794 pass | 6,794 pass | 10.4 s, 17.1 s |
| marked 15.0.0 | 826 | 3,774,617 | 1,842 pass | 1,842 pass | 1.6 s, 5.2 s |
| qs 6.14.0 | 37 | 18,059 | 797 pass | 797 pass | 0.3 s, 0.8 s |
| semver 7.7.2 | 4,091 | 207,294 | 9,923 pass | 9,923 pass | 8.4 s, 19.0 s |

A package that runs in several processes counts its functions once for each. The tests of lodash remove parts of JavaScript, such as `Object.create`, and load lodash again. acorn needs them, so that only works because the check remembers the code from the first time.

## Speed

```bash
node bin/playbyplay.js verify/speed.js 2> trace.txt
```
