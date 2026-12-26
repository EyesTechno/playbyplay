// `this`, `arguments` and new.target, in sloppy mode.
function sloppy(a, b) {
  "use trace";
  a = 5;
  arguments[1] = 6;
  return [this === globalThis, a, b, arguments.length, arguments[0], [...arguments], arguments.callee === sloppy];
}
function strict(a) {
  "use trace";
  "use strict";
  a = 5;
  return [this, a, arguments[0]];
}
function strictFirst() {
  "use strict";
  "use trace";
  return this;
}
function primitive() {
  "use trace";
  return typeof this;
}
function Old(x) {
  "use trace";
  if (!new.target) return new Old(x);
  this.x = x;
}
Old.prototype.get = function () {
  "use trace";
  const inner = () => {
    "use trace";
    return [this.x, arguments.length];
  };
  return inner("ignored");
};
console.log(sloppy(1, 2, 3), strict(1), strictFirst(), primitive.call("text"), primitive.call(null));
console.log(Old(3), new Old(4).get(1, 2), Old.length, sloppy.length, sloppy.name);
console.log(this === module.exports, Object.keys(globalThis).length, Object.keys(module.children));
function duplicated(a, a) {
  "use trace";
  return a;
}
console.log(duplicated(1, 2));
