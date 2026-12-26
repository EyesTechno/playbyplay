// Functions and variables that are used before their line, in sloppy mode.
function hoisted() {
  "use trace";
  const early = [typeof later, before(), value];
  var value = 1;
  function before() {
    return "ready";
  }
  if (value) {
    var inner = 2;
    function inBlock() {
      return "block";
    }
  }
  return [early, inner, inBlock(), typeof notHere];
  var later = 3;
}
function sameName(a) {
  "use trace";
  var x = 1;
  function x() {}
  function a() {
    return "function";
  }
  return [typeof x, typeof a, typeof arguments[0]];
}
function twice() {
  "use trace";
  return f();
  function f() {
    return 1;
  }
  function f() {
    return 2;
  }
}
function replaced() {
  "use trace";
  function f() {
    return "outer";
  }
  {
    function f() {
      return "inner";
    }
  }
  return f();
}
function ownArguments() {
  "use trace";
  function arguments() {}
  return typeof arguments;
}
function param(x) {
  "use trace";
  var x;
  if (true) function y() { return x }
  return y();
}
function failing() {
  "use trace";
  function f() {}
  var f;
  throw new Error("still thrown");
}
console.log(hoisted(), sameName(1), twice(), replaced(), ownArguments(), param(4));
try {
  failing();
} catch (error) {
  console.log(error.message);
}
