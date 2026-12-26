'use trace'
// All the functions of this file have a trace, also the ones without braces.
let total = 0
const double = (n) => n * 2
const add = (n) => (total += n)
const pair = (a, b = double(a)) => ({ a, b })
const curry = (a) => (b) => (c) => a + b + c
const list = (...items) => [
  ...items,
  items.length,
]
const later = async (value) => await value
const described = (value) => // A comment
  typeof value
const makers = { make: () => () => {}, both: () => (add(1), add(2)) }
const nameless = () => (() => {}).name + (() => () => 1)().name

class Counter {
  count = 1
  next = () => this.count++
  fail = () => this.missing.count
}

function outside() {
  const inner = () => arguments.length
  return inner()
}

const counter = new Counter()
console.log(double(4), add(3), pair(1), curry(1)(2)(3), list('a', 'b'), described(1), nameless())
console.log(makers.make().name, makers.both(), total, counter.next(), counter.count, outside(1, 2, 3))
console.log(double.name, double.length, pair.length, await later('late'))
try {
  counter.fail()
} catch (error) {
  console.log(error.message, error.stack.match(/short-arrows\.js:\d+/)[0])
}
