// An error that ends the program.
function crash(user) {
  "use trace";
  const name = user.name;
  return name.toUpperCase();
}
console.log("before");
crash({});
