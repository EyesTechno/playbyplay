// Functions of the program in the place of the ones of JavaScript, which the trace also uses.
let gets = 0;
const { get } = Map.prototype;
Map.prototype.get = function (key) {
  "use trace";
  for (const step of [1, 2]) gets += step;
  return get.call(this, key);
};
const { push } = Array.prototype;
Array.prototype.push = function (...items) {
  "use trace";
  return push.apply(this, items);
};
function find(ages, names) {
  "use trace";
  const found = [];
  for (const name of names) found.push(ages.get(name));
  return found;
}
console.log(find(new Map([["Ana", 3]]), ["Ana", "Leo"]), gets > 0);
