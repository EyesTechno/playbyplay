// The names that functions get from where they are.
function names() {
  "use trace";
  const arrow = () => {};
  let later;
  later = function () {};
  const object = { method() {}, arrow: () => {}, ["com" + "puted"]: class {} };
  return [arrow.name, later.name, object.method.name, object.arrow.name, object.computed.name];
}
function returnsArrow() {
  "use trace";
  return () => {};
}
function returnsClass() {
  "use trace";
  return class {};
}
function returnsFunction() {
  "use trace";
  return (function () {});
}
const value = function () {
  "use trace";
  return value.name;
};
console.log(names(), [returnsArrow().name, returnsClass().name, returnsFunction().name], value(), returnsArrow.length);
