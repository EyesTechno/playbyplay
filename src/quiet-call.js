import { safely } from "./safely.js";

const MAX_ERRORS = 10;

// A call of a function that already ran many times. It has the same methods as Call, but it only says if it fails.
export class QuietCall {
  r;

  // `total` has the numbers of all the calls of the function.
  constructor(call, tools, total) {
    this.call = call;
    this.tools = tools;
    this.total = total;
    this.start = tools.now();
  }

  line() {}
  nextRound() {}
  look() {}
  result() {}
  exit() {}

  end() {
    this.r = undefined;
  }

  fail(error) {
    this.total.errors++;
    if (this.total.errors > MAX_ERRORS) return error;
    safely(() => {
      const { describer, now, onEvent } = this.tools;
      onEvent({ type: "error", call: this.call, text: describer.describe(error), milliseconds: now() - this.start });
    });
    return error;
  }
}
