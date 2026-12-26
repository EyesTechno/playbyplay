function leave(code) {
  "use trace";
  try {
    process.exitCode = 1;
    process.exit(code);
  } finally {
    console.log("never");
  }
}
process.on("exit", (code) => console.log("exit", code));
leave(3);
