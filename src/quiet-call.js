import { safely } from "./safely.js";

const MAX_ERRORS = 10;

// A call that is not shown, because the condition of its function does not hold. It has the same methods as Call.
export class HiddenCall {
  r;

  line() {}
  nextRound() {}
  look() {}
  result() {}
  exit() {}

  end() {
    this.r = undefined;
  }

  fail(error) {
    return error;
  }
}

// A call of a function that already ran many times. It only says if it fails.
export class QuietCall extends HiddenCall {
  // `total` has the numbers of all the calls of the function.
  constructor(call, tools, total) {
    super();
    this.call = call;
    this.tools = tools;
    this.total = total;
    this.start = tools.now();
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
