function pick(how) {
  "use trace";
  const steps = [];
  for (let i = 0; i < 3; i++) {
    try {
      steps.push(`try ${i}`);
      if (how === "continue") continue;
      if (how === "break") break;
      if (how === "return") return steps;
      if (how === "throw") throw new Error("thrown");
      if (how === "override") return "not this";
    } catch ({ message, name: kind = "none" }) {
      steps.push(message, kind);
    } finally {
      steps.push(`finally ${i}`);
      if (how === "override") return ["this", ...steps];
    }
  }
  return steps;
}
function noParam() {
  "use trace";
  try { throw 1 } catch { return "caught" } finally { try { throw 2 } catch (e) { console.log(e) } }
}
console.log(["continue", "break", "return", "throw", "override", "none"].map((how) => pick(how)), noParam());
