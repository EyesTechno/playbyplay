// Lines without semicolons, where the next one could join them.
function lines(a) {
  'use trace'
  let x = a
  let y = x
  ;[x, y] = [y + 1, x + 2]
  const f = () => x
  /re/g.test('re') && f()
  x
  ++y
  if (x) y++
  else y--
  var t = `a
  ${y}
  b`
  do x++; while (x < 5) y++
  if (x) { } else { }
  ;(function () { x++ })()
  // return here
  return x + /* comment ) } */ y +
    t.length
}
function empty() { 'use trace' }
function onlyComment() {
  'use trace' // nothing
}
function bare(n) {
  'use trace'
  if (n) return
  else return void 0
}
function strings() {
  'other directive'; 'use trace'
  return"text"
}
const regex = () => {
  'use trace'
  return/a+/.exec('caat')[0]
}
const array = () => { 'use trace'
  return[1,
    2] }
const comma = () => { 'use trace'; return 1, 2 }
const parens = () => { 'use trace'; return (1, (2, 3)); }
const nested = () => { 'use trace'; return (1, 2)
  + 3 }
console.log(lines(1), empty(), onlyComment(), bare(1), bare(0), strings(), regex(), array(), comma(), parens(), nested())
