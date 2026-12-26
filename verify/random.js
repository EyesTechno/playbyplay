// Random choices that are always the same for the same seed.
export class Random {
  constructor(seed) {
    this.state = seed;
  }

  // From 0 to limit - 1, with the method called mulberry32.
  number(limit) {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) % limit;
  }

  chance(percent) {
    return this.number(100) < percent;
  }

  pick(list) {
    return list[this.number(list.length)];
  }
}
