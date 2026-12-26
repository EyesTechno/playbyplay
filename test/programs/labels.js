function labels() {
  "use trace";
  const found = [];
  outer: for (let i = 0; i < 4; i++) {
    inner: for (let j = 0; j < 4; j++) {
      if (j === 2) continue outer;
      if (i === 2) break outer;
      if (i === 1) continue inner;
      found.push([i, j]);
    }
  }
  block: {
    found.push("in");
    if (found.length) break block;
    found.push("never");
  }
  a: b: while (true) {
    do {
      if (found.length > 8) break a;
      found.push("do");
      continue b;
    } while (false);
  }
  let k = 5;
  countdown: while (k --> 0) if (k % 2) continue countdown; else found.push(k);
  each: for (const x of [1, 2, 3]) { for (const y in { p: 1, q: 2 }) { if (x === 2) continue each; found.push(x + y) } }
  for (;;) { break }
  for (;;) if (found.push("last")) break;
  for (let z = 0; z < 2; z++);
  for (const unused of [1, 2]);
  return found;
}
console.log(labels());
