// Variables before their declaration.
const attempt = (run) => {
  try {
    return run();
  } catch (error) {
    return `${error.name}: ${error.message}`;
  }
};
function dead() {
  "use trace";
  const read = () => later;
  const first = attempt(read);
  let later = 1;
  return [first, attempt(read)];
}
function shadow(x) {
  "use trace";
  const found = [x];
  {
    found.push(attempt(() => x));
    let x = 2;
    found.push(x);
  }
  for (const x of [x => x]) found.push(typeof x);
  found.push(attempt(() => { for (const y of [y]) found.push(y) }));
  return found;
}
function hidden(x, y) {
  "use trace";
  const found = [];
  for (const item of [1, 2]) {
    let x = item;
    found.push(x);
  }
  try {
    throw 3;
  } catch (error) {
    const y = error;
    found.push(y);
  }
  return [...found, x, y];
}
function cases(which) {
  "use trace";
  switch (which) {
    case 1:
      let a = 1;
      const b = a + 1;
      return b;
    case 2:
      a = 5;
      return a;
    default:
      class C {}
      return typeof C;
  }
}
function classes() {
  "use trace";
  const early = attempt(() => new Late());
  class Late {
    static self = Late.name;
  }
  return [early, Late.self];
}
function typeOf() {
  "use trace";
  const result = attempt(() => typeof value);
  let value;
  return result;
}
function outside() {
  "use trace";
  ready = true;
  return ready;
}
console.log(hidden(8, 9), dead(), shadow(1), attempt(() => cases(1)), attempt(() => cases(2)), cases(3), classes(), typeOf());
console.log(attempt(outside));
let ready = false;
console.log(outside(), ready);
