// Each round of a loop has its own variables.
function closures() {
  "use trace";
  const made = [];
  for (let i = 0; i < 3; i++) made.push(() => i++);
  for (let i = 0, step = () => i; i < 3; i++) made.push(step);
  for (const key in { a: 1, b: 2 }) made.push(() => key);
  for (const [a, b = a] of [[1], [2, 3]]) made.push(() => a + b);
  let n = 0;
  while (n < 2) {
    const copy = n++;
    made.push(() => copy);
  }
  for (var shared = 0; shared < 2; shared++) made.push(() => shared);
  return [made.map((read) => read()), made.map((read) => read())];
}
function counter() {
  "use trace";
  let count = 0;
  return {
    add() {
      "use trace";
      return ++count;
    },
    get count() {
      "use trace";
      return count;
    },
    set count(value) {
      "use trace";
      count = value;
    },
  };
}
const one = counter();
const two = counter();
one.add();
one.add();
two.count = 10;
two.add();
console.log(closures(), one.count, two.count);
