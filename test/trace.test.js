import assert from "node:assert/strict";
import { test } from "node:test";
import { trace } from "./helpers.js";

// The text with lines that start in the first column, without the empty ones at the ends.
const lines = (text) => text.replace(/^\n/, "").replaceAll(/^ {4}/gm, "").trimEnd();

function shows(name, source, expected, options) {
  test(name, (t) => {
    const result = trace(t, source, options);
    assert.equal(result.trace.trimEnd(), lines(expected));
  });
}

shows(
  "shows each line, the variables that change and the result",
  `function average(prices) {
  'use trace'
  let sum = 0
  for (const price of prices) {
    sum += price
  }
  return sum / prices.length
}
average([10, 20])`,
  `
    average #1 app.mjs:1
            prices = [10, 20]
        3 |   let sum = 0
            sum = 0
        4 |   for (const price of prices) {
            price = 10
        5 |     sum += price
            sum = 10 (was 0)
        4 |   for (const price of prices) {
            price = 20 (was 10)
        5 |     sum += price
            sum = 30 (was 10)
        7 |   return sum / prices.length
            returns 15 (time)`,
);

shows(
  "shows the error, and where it is caught",
  `function read(user) {
  'use trace'
  return user.name.first
}
function safe(user) {
  'use trace'
  try {
    return read(user)
  } catch (error) {
    return 'nobody'
  }
}
safe({})`,
  `
    safe #1 app.mjs:5
            user = {}
        8 |     return read(user)

    read #1 app.mjs:1
            user = {}
        3 |   return user.name.first
            throws TypeError: Cannot read properties of undefined (reading 'first') (time)

    safe #1 goes on
        9 |   } catch (error) {
            error = TypeError: Cannot read properties of undefined (reading 'first')
       10 |     return 'nobody'
            returns 'nobody' (time)`,
);

shows(
  "shows what the line with the error changed before it failed",
  `let tries = 0
function reserve(stock, order) {
  for (const { name, count } of order) {
    if (stock[name] < count) throw new Error('not enough ' + name)
    stock[name] -= count
  }
}
function buy(stock, order) {
  'use trace'
  const done = true
  tries++; reserve(stock, order)
  return done
}
try { buy({ apple: 5, pear: 1 }, [{ name: 'apple', count: 2 }, { name: 'pear', count: 3 }]) } catch {}`,
  `
    buy #1 app.mjs:8
            stock = { apple: 5, pear: 1 }
            order = [{ name: 'apple', count: 2 }, { name: 'pear', count: 3 }]
            tries = 0
       10 |   const done = true
            done = true
       11 |   tries++; reserve(stock, order)
            tries = 1 (was 0)
            stock = { apple: 3, pear: 1 } (was { apple: 5, pear: 1 })
            throws Error: not enough pear (time)`,
);

shows(
  "says which call goes on when several run at once",
  `const load = async (id) => {
  'use trace'
  await null
  return id
}
await Promise.all([load('a'), load('b')])`,
  `
    load #1 app.mjs:1
            id = 'a'
        3 |   await null

    load #2 app.mjs:1
            id = 'b'
        3 |   await null

    load #1 goes on
        4 |   return id
            returns 'a' (time)

    load #2 goes on
        4 |   return id
            returns 'b' (time)`,
);

shows(
  "shows lines that repeat only some times",
  `function count(limit) {
  'use trace'
  let i = 0
  while (i < limit) {
    i++
  }
  return i
}
count(10_000)`,
  `
    count #1 app.mjs:1
            limit = 10000
        3 |   let i = 0
            i = 0
        4 |   while (i < limit) {
        5 |     i++
            i = 1 (was 0)
        4 |   while (i < limit) {
        5 |     i++
            i = 2 (was 1)
        4 |   while (i < limit) {
            ... lines 4 to 5, 9,998 more times
            i = 10000 (was 2)
        7 |   return i
            returns 10000 (time)`,
  { env: { PLAYBYPLAY_REPEAT: "2" } },
);

shows(
  "shows the line of an error even if it ran too often",
  `function names(users) {
  'use trace'
  for (const user of users) {
    user.name.trim()
  }
}
try { names([{ name: '' }, { name: '' }, {}]) } catch {}`,
  `
    names #1 app.mjs:1
            users = [{ name: '' }, { name: '' }, {}]
        3 |   for (const user of users) {
            user = { name: '' }
        4 |     user.name.trim()
            ... lines 3 to 4, 2 more times
            user = {} (was { name: '' })
        4 |     user.name.trim()
            throws TypeError: Cannot read properties of undefined (reading 'trim') (time)`,
  { env: { PLAYBYPLAY_REPEAT: "1" } },
);

shows(
  "shows only some calls of a function, and later only errors",
  `const check = (value) => {
  'use trace'
  if (value === 3) throw new Error('three')
}
for (const value of [1, 2, 3]) try { check(value) } catch {}`,
  `
    check #1 app.mjs:1
            value = 1
        3 |   if (value === 3) throw new Error('three')
            returns undefined (time)

    check ran 1 times. From now on it only shows errors.

    check #3 goes on
            throws Error: three (time)`,
  { env: { PLAYBYPLAY_CALLS: "1" } },
);

shows(
  "shows `this` and the variables from outside that the function changes",
  `let total = 0
class Cart {
  items = []
  add(price) {
    'use trace'
    this.items.push(price)
    total += price
  }
}
new Cart().add(5)`,
  `
    Cart.add #1 app.mjs:4
            price = 5
            this = Cart { items: [] }
            total = 0
        6 |     this.items.push(price)
            this = Cart { items: [5] } (was Cart { items: [] })
        7 |     total += price
            total = 5 (was 0)
            returns undefined (time)`,
);

shows(
  "says when a generator is closed before its end",
  `function* numbers() {
  'use trace'
  yield 1
  yield 2
}
for (const number of numbers()) break`,
  `
    numbers #1 app.mjs:1
        3 |   yield 1
            stops early (time)`,
);

shows(
  "shows a parameter and a result that are missing, but not a var before its line",
  `function find(list, wanted) {
  'use trace'
  var found = list.find((item) => item === wanted)
  return found
}
find([1])`,
  `
    find #1 app.mjs:1
            list = [1]
            wanted = undefined
        3 |   var found = list.find((item) => item === wanted)
            found = undefined
        4 |   return found
            returns undefined (time)`,
);

shows(
  "shows the result of a function that has another one with the name of a variable",
  `function odd(isEmpty) {
  'use trace'
  var name = 1
  function name() {}
  if (isEmpty) return
  return name
}
odd(true)
odd(false)`,
  `
    odd #1 app.cjs:1
            isEmpty = true
            name = [Function name]
        3 |   var name = 1
            name = 1 (was [Function name])
        5 |   if (isEmpty) return
            returns undefined (time)

    odd #2 app.cjs:1
            isEmpty = false
            name = [Function name]
        3 |   var name = 1
            name = 1 (was [Function name])
        5 |   if (isEmpty) return
        6 |   return name
            returns 1 (time)`,
  { name: "app.cjs" },
);

shows(
  "hides secrets, also the ones that a function returns",
  `function getToken(password) {
  'use trace'
  const headers = { cookie: password }
  return password + headers.cookie
}
getToken('hunter2')`,
  `
    getToken #1 app.mjs:1
            password = <hidden>
        3 |   const headers = { cookie: password }
            headers = { cookie: <hidden> }
        4 |   return password + headers.cookie
            returns <hidden> (time)`,
);

shows(
  "shows the original line of TypeScript",
  `const double = (value: number): number => {
  'use trace'
  const result: number = value * 2
  return result as number
}
double(2)`,
  `
    double #1 app.mts:1
            value = 2
        3 |   const result: number = value * 2
            result = 4
        4 |   return result as number
            returns 4 (time)`,
  {
    name: "app.mts",
    args: process.features.typescript ? [] : ["--experimental-strip-types"],
  },
);

shows(
  "shows what the last line of a `finally` changes, also if the function returns or fails",
  `const state = { busy: true }
function run(task) {
  'use trace'
  try {
    return task()
  } finally {
    state.busy = false
  }
}
run(() => 1)
state.busy = true
try { run(null) } catch {}`,
  `
    run #1 app.mjs:2
            task = [Function]
            state = { busy: true }
        5 |     return task()
        7 |     state.busy = false
            state = { busy: false } (was { busy: true })
            returns 1 (time)

    run #2 app.mjs:2
            task = null
            state = { busy: true }
        5 |     return task()
        7 |     state.busy = false
            state = { busy: false } (was { busy: true })
            throws TypeError: task is not a function (time)`,
);

shows(
  "shows the first round of a `do` in one line under its own line",
  `function count(n) {
  'use trace'
  do { n-- } while (n > 1)
  do n++; while (n < 2)
  do {
    n--
  } while (n > 1)
}
count(3)`,
  `
    count #1 app.mjs:1
            n = 3
        3 |   do { n-- } while (n > 1)
            n = 2 (was 3)
        3 |   do { n-- } while (n > 1)
            n = 1 (was 2)
        4 |   do n++; while (n < 2)
            n = 2 (was 1)
        6 |     n--
            n = 1 (was 2)
        7 |   } while (n > 1)
            returns undefined (time)`,
);

shows(
  "shows that a function lost its `this`",
  `const counter = {
  count: 5,
  read() {
    'use trace'
    return this.count
  },
  readStrictly() {
    'use strict'
    'use trace'
    return this.count
  },
}
const { read, readStrictly } = counter
read()
try { readStrictly() } catch {}`,
  `
    read #1 app.cjs:3
            this = globalThis
        5 |     return this.count
            returns undefined (time)

    readStrictly #1 app.cjs:7
            this = undefined
       10 |     return this.count
            throws TypeError: Cannot read properties of undefined (reading 'count') (time)`,
  { name: "app.cjs" },
);

shows(
  "shows a variable from outside when something inside it changes, whoever does it",
  `import { join } from 'node:path'
const defaults = { size: 1, tags: ['base'] }
const seen = new Set()
const limits = { max: 3 }
const log = { write(text) { this.last = text } }
class Server { visits = 0 }
const server = new Server()
function open(name) {
  'use trace'
  const options = { ...defaults, name }
  options.tags.push('own')
  if (seen.size < limits.max) seen.add(name)
  log.write(join(name))
  server.visits += 0
}
open('b')`,
  `
    open #1 app.mjs:8
            name = 'b'
            server = Server { visits: 0 }
       10 |   const options = { ...defaults, name }
            options = { size: 1, tags: ['base'], name: 'b' }
       11 |   options.tags.push('own')
            options = { size: 1, tags: ['base', 'own'], name: 'b' } (was { size: 1, tags: ['base'], name: 'b' })
            defaults = { size: 1, tags: ['base', 'own'] } (was { size: 1, tags: ['base'] })
       12 |   if (seen.size < limits.max) seen.add(name)
            seen = Set(1) { 'b' } (was Set(0) {})
       13 |   log.write(join(name))
            log = { write: [Function write], last: 'b' } (was { write: [Function write] })
       14 |   server.visits += 0
            returns undefined (time)`,
);

shows(
  "shows the variables from outside that others change",
  `const jobs = []
for (var i = 0; i < 2; i++) {
  jobs.push((name) => {
    'use trace'
    return name + i
  })
}
jobs[0]('job')`,
  `
    (anonymous) #1 app.mjs:3
            name = 'job'
            i = 2
        5 |     return name + i
            returns 'job2' (time)`,
);

shows(
  "shows where a pattern goes on the next time",
  `const digits = /\\d+/g
function isNumber(text) {
  'use trace'
  return digits.test(text)
}
isNumber('123')
isNumber('45')`,
  `
    isNumber #1 app.mjs:2
            text = '123'
        4 |   return digits.test(text)
            digits = /\\d+/g { lastIndex: 3 } (was /\\d+/g)
            returns true (time)

    isNumber #2 app.mjs:2
            text = '45'
        4 |   return digits.test(text)
            digits = /\\d+/g (was /\\d+/g { lastIndex: 3 })
            returns false (time)`,
);

shows(
  "shows the end of a long text, and that its middle changed",
  `function page(name) {
  'use trace'
  let html = '<p>'.padEnd(100, '-')
  html += name
  html = html.replace(/-(?=-{40}u)/, '=')
}
page()`,
  `
    page #1 app.mjs:1
            name = undefined
        3 |   let html = '<p>'.padEnd(100, '-')
            html = '<p>${"-".repeat(47)}'... 20 more characters ...'${"-".repeat(30)}'
        4 |   html += name
            html = '<p>${"-".repeat(47)}'... 29 more characters ...'${"-".repeat(21)}undefined' (changed)
        5 |   html = html.replace(/-(?=-{40}u)/, '=')
            html = '<p>${"-".repeat(47)}'... 29 more characters ...'${"-".repeat(21)}undefined' (changed)
            returns undefined (time)`,
);

shows(
  "shows the private fields of `this` that the function uses, without running getters",
  `class Base {}
class Account extends Base {
  #balance
  #password = 'hunter2'
  #unused = 1
  constructor(balance) {
    'use trace'
    super()
    this.#balance = balance
  }
  get #isRich() { return this.#balance > 1000 }
  add(amount) {
    'use trace'
    this.#balance += amount
    return this.#isRich && this.#password.length
  }
}
new Account(10).add('5')`,
  `
    new Account #1 app.mjs:6
            balance = 10
        8 |     super()
            this = Account {}
            this.#balance = undefined
        9 |     this.#balance = balance
            this.#balance = 10 (was undefined)
            returns undefined (time)

    Account.add #1 app.mjs:12
            amount = '5'
            this = Account {}
            this.#balance = 10
            this.#password = <hidden>
       14 |     this.#balance += amount
            this.#balance = '105' (was 10)
       15 |     return this.#isRich && this.#password.length
            returns false (time)`,
);

shows(
  "shows the properties of an array that the program takes for an object",
  `function count(words) {
  'use trace'
  const times = []
  for (const word of words) times[word] = (times[word] ?? 0) + 1
  return times
}
count(['a', 'a'])`,
  `
    count #1 app.mjs:1
            words = ['a', 'a']
        3 |   const times = []
            times = []
        4 |   for (const word of words) times[word] = (times[word] ?? 0) + 1
            word = 'a'
            times = Array(0) { a: 1 } (was [])
        4 |   for (const word of words) times[word] = (times[word] ?? 0) + 1
            times = Array(0) { a: 2 } (was Array(0) { a: 1 })
        5 |   return times
            returns Array(0) { a: 2 } (time)`,
);

test("says how long a slow line took", (t) => {
  const source = `async function wait() {
  'use trace'
  await new Promise((resolve) => setTimeout(resolve, 60))
  return 1
}
await wait()`;
  assert.match(trace(t, source).stderr, /setTimeout\(resolve, 60\)\)\n {8}took \d\d+ ms\n {4}4 \| {3}return 1/);
});

test("says that an endless loop is still running", (t) => {
  const source = `function endless() {
  'use trace'
  let rounds = 0
  const end = Date.now() + 1500
  while (Date.now() < end) rounds++
}
endless()`;
  const news = /\.\.\. line 5, [\d,]+ more times and still running\n {8}rounds = \d+ \(was \d+\)/;
  assert.match(trace(t, source).trace, news);
});

test("has colors only if it should", (t) => {
  const source = "(() => { 'use trace' })()";
  const hasColors = (env) => trace(t, source, { env }).trace.includes("\x1b[");
  assert.equal(hasColors({}), false);
  assert.equal(hasColors({ FORCE_COLOR: "1" }), true);
  assert.equal(hasColors({ FORCE_COLOR: "1", NO_COLOR: "1" }), false);
});

test("does not use the functions that the program replaces", (t) => {
  const source = `const calls = []
for (const [owner, name] of [[Object, 'keys'], [Object, 'is'], [Array, 'isArray']]) {
  const original = owner[name]
  owner[name] = (...args) => { calls.push(name); return original(...args) }
}
function read(user) {
  'use trace'
  let id = 1
  id = 2
}
read({ tags: ['a'] })
process.stdout.write(calls.join())`;
  const { stdout, trace: text } = trace(t, source);
  assert.equal(stdout, "");
  assert.match(text, /user = \{ tags: \['a'\] \}/);
});

shows(
  "shows where a long or deep value changed",
  `const board = Array.from({ length: 5 }, () => Array(20).fill(0))
const cart = { lines: [{ sku: 'a', product: { price: 10, amount: 1 } }] }
const state = { user: { cart }, seen: new Map([['b', []]]) }
function change() {
  'use trace'
  board[3][15]++
  state.user.cart.lines[0].product.amount = 2
  state.seen.get('b').push({ 'a b': 1 })
  delete state.user.cart.lines[0].sku
  state.user.cart.lines = [1, 2, 3, 4, 5]
}
change()`,
  `
    change #1 app.mjs:4
            board = [${`[${"0, ".repeat(10)}... 10 more], `.repeat(5).slice(0, 159)}...
            state = { user: { cart: { lines: [...] } }, seen: Map(1) { 'b' => [] } }
        6 |   board[3][15]++
            board[3][15] = 1 (was 0)
        7 |   state.user.cart.lines[0].product.amount = 2
            state.user.cart.lines[0].product.amount = 2 (was 1)
        8 |   state.seen.get('b').push({ 'a b': 1 })
            state.seen.get('b')[0] = { 'a b': 1 }
        9 |   delete state.user.cart.lines[0].sku
            state.user.cart.lines[0].sku is gone (was 'a')
       10 |   state.user.cart.lines = [1, 2, 3, 4, 5]
            state.user.cart.lines[0] = 1 (changed)
            state.user.cart.lines[1] = 2
            state.user.cart.lines[2] = 3
            ... 2 more changes in state
            returns undefined (time)`,
);

shows(
  "watches the expressions of the directive, also the ones that cannot be read yet",
  `class Account {
  #balance = 5
  pay(orders) {
    'use trace: this.#balance, order.user.city, orders.length > 1'
    for (const order of orders) {
      this.#balance -= order.price
    }
  }
}
new Account().pay([{ price: 2, user: { city: 'Rome' } }, { price: 1 }])`,
  `
    Account.pay #1 app.mjs:3
            orders = [{ price: 2, user: { city: 'Rome' } }, { price: 1 }]
            orders.length > 1 = true
            this = Account {}
            this.#balance = 5
        5 |     for (const order of orders) {
            order = { price: 2, user: { city: 'Rome' } }
            order.user.city = 'Rome'
        6 |       this.#balance -= order.price
            this.#balance = 3 (was 5)
        5 |     for (const order of orders) {
            order = { price: 1 } (was { price: 2, user: { city: 'Rome' } })
            order.user.city = [TypeError: Cannot read properties of undefined (reading 'city')] (was 'Rome')
        6 |       this.#balance -= order.price
            this.#balance = 2 (was 3)
            returns undefined (time)`,
);

shows(
  "watches a variable from outside, and hides it if its name is the one of a secret",
  `const settings = { rate: 2, password: 'hunter2' }
const slow = () => { settings.rate = 3; settings.password = null }
function run() {
  'use trace: settings.rate, settings.password'
  slow()
}
run()`,
  `
    run #1 app.mjs:3
            settings.rate = 2
            settings.password = <hidden>
        5 |   slow()
            settings.rate = 3 (was 2)
            settings.password = null (changed)
            returns undefined (time)`,
);

test("says why an expression cannot be watched, and traces the function without it", (t) => {
  const reasonOf = (watched) => {
    const { trace: text } = trace(t, `function f(a) {\n  "use trace: ${watched}"\n  { let b = 1 }\n}\nf(1)`);
    assert.match(text, /a = 1\n/);
    return text.match(/^playbyplay: app.mjs:1: (.*)/)?.[1];
  };
  const onlyReads = "cannot read the 'use trace' of f: it can only have variables, properties and operators";
  for (const text of ["a.save()", "a = 2", "a++", "delete a.b", "() => a", "arguments"]) {
    assert.equal(reasonOf(text), onlyReads, text);
  }
  assert.equal(reasonOf("a b"), `cannot read the 'use trace' of f: it cannot read "b"`);
  assert.match(reasonOf("a."), /^cannot read the 'use trace' of f: Unexpected token/);
  assert.match(reasonOf("await a"), /^cannot read the 'use trace' of f: /);
  assert.equal(reasonOf("a\\n.b"), "cannot read the 'use trace' of f: it has more than one line");
  assert.equal(reasonOf("a.#b"), "cannot read a.#b in f: it is not there");
  assert.equal(reasonOf("b.c"), undefined);
});

shows(
  "only shows the calls for which the condition holds",
  `const orders = Array.from({ length: 5000 }, (_, id) => ({ id, coupon: id === 3210 ? 'half' : null }))
function discount(order, rate) {
  'use trace if order.id === 3210: order.coupon'
  if (order.id < 0) throw new Error('wrong')
  return rate * Number(order.coupon)
}
for (const order of [{ id: -1 }, ...orders]) try { discount(order, 2) } catch {}`,
  `
    discount #3212 app.mjs:2
            order = { id: 3210, coupon: 'half' }
            rate = 2
            order.coupon = 'half'
        4 |   if (order.id < 0) throw new Error('wrong')
        5 |   return rate * Number(order.coupon)
            returns NaN (time)`,
);

shows(
  "says once that a condition fails, or that it cannot be read",
  `function first(user) {
  'use trace if user.name.length > 3'
}
function second(user) {
  'use trace if age > 3'
  let age = 2
}
first({}); first({}); first({ name: 'Anna' }); second(1)`,
  `
    playbyplay: app.mjs:4: cannot read age > 3 in second: it is not there
    first is not shown when its condition fails: TypeError: Cannot read properties of undefined (reading 'length')

    first #3 app.mjs:1
            user = { name: 'Anna' }
            returns undefined (time)

    second #1 app.mjs:4
            user = 1
        6 |   let age = 2
            age = 2
            returns undefined (time)`,
);

shows(
  "traces a whole file, without the short functions that have no name",
  `#!/usr/bin/env node
'use trace'
const priceOf = (item) => item.price
const sum = (items) => {
  return items.map((item) => priceOf(item)).length
}
sum([{ price: 2 }])`,
  `
    sum #1 app.mjs:4
            items = [{ price: 2 }]
        5 |   return items.map((item) => priceOf(item)).length

    priceOf #1 app.mjs:3
            item = { price: 2 }
        3 | const priceOf = (item) => item.price
            returns 2 (time)

    sum #1 goes on
            returns 1 (time)`,
);

shows(
  "shows a variable from outside if the function deletes something in it",
  `const cache = { a: 1, b: { c: 2 } }
function forget() {
  'use trace'
  delete cache.a
  delete cache.b?.c
}
forget()`,
  `
    forget #1 app.mjs:2
            cache = { a: 1, b: { c: 2 } }
        4 |   delete cache.a
            cache = { b: { c: 2 } } (was { a: 1, b: { c: 2 } })
        5 |   delete cache.b?.c
            cache = { b: {} } (was { b: { c: 2 } })
            returns undefined (time)`,
);
