function windows(list) {
  "use trace";
  let sum = 0
  for (const item of list) {
    sum += item
  }
  try {
    null.x
  } catch (error) {
    return [sum, error.stack.split("\n")[1].match(/\d+:\d+/)[0]]
  }
}
console.log(windows([1, 2]))