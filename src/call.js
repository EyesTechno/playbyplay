import { safely } from "./safely.js";
import { SkippedLines } from "./skipped-lines.js";
import { Variables } from "./variables.js";

const SLOW_MILLISECONDS = 10;

// One call of a function. The code that rewrite.js adds uses `r` and the methods up to exit().
export class Call {
  // Without it, the code only uses `r`, fail() and exit().
  on = true;
  // What the function returns.
  r;
  // How it ends: "return", "error", or "stop" if a generator is closed before its end.
  ending = "stop";
  error;
  lastSiteId;
  variables;
  timesOfSites = new Map();
  // The lines without events since the last one with them, if there are any.
  skipped;

  constructor(call, tools, { siteId, values, getReaders }) {
    const { describer, now, sites } = tools;
    const { outerNames, quietNames } = sites[siteId];
    this.call = call;
    this.tools = tools;
    this.start = now();
    safely(() => {
      this.variables = new Variables({ describer, readers: getReaders(), outerNames, quietNames });
      this.send("call");
      this.sendVariables(siteId, values);
    });
    this.lineStart = now();
  }

  // A line is about to run.
  line(siteId, values) {
    safely(() => {
      const times = (this.timesOfSites.get(siteId) ?? 0) + 1;
      this.timesOfSites.set(siteId, times);
      this.lastSiteId = siteId;
      // Without a line of its own to show, it is no reason to stop skipping.
      const canWait = this.skipped && !this.tools.sites[siteId].isShown;
      if (times > this.tools.repeat || canWait) this.skip(siteId, values);
      else this.show(siteId, values);
    });
    if (!this.skipped) this.lineStart = this.tools.now();
  }

  // A round of a loop. The line before the loop already showed the first one.
  nextRound(siteId, values) {
    const isFirst = this.lastSiteId === this.tools.sites[siteId].firstRound;
    if (!isFirst) {
      this.line(siteId, values);
      return;
    }
    safely(() => {
      this.timesOfSites.set(siteId, (this.timesOfSites.get(siteId) ?? 0) + 1);
    });
    this.lastSiteId = siteId;
  }

  // The last chance to see some variables.
  look(siteId, values) {
    if (this.skipped) return;
    safely(() => this.update(siteId, values));
    this.lineStart = this.tools.now();
  }

  // The function ends without a value.
  end(siteId, values) {
    this.r = undefined;
    this.result(siteId, values);
  }

  // The function returns `r`. A `finally` of the program can still change it, so it is exit() that shows it.
  result(siteId, values) {
    this.ending = "return";
    safely(() => this.update(siteId, values));
    this.lineStart = this.tools.now();
  }

  // Returns the error, to throw it again.
  fail(error, siteId, values) {
    this.ending = "error";
    this.error = error;
    safely(() => {
      // The line with the error is the most important one, also if it ran too often to show it.
      if (this.skipped) this.show(this.skipped.siteId, this.skipped.values);
      this.update(siteId, values);
    });
    this.lineStart = this.tools.now();
    return error;
  }

  exit() {
    safely(() => {
      const milliseconds = this.tools.now() - this.start;
      this.finishLine();
      this.send(this.ending, { milliseconds, ...this.describeEnding() });
    });
  }

  describeEnding() {
    const { describer } = this.tools;
    if (this.ending === "stop") return {};
    if (this.ending === "error") return { text: describer.describe(this.error) };
    // What getToken() returns is a secret too.
    return { text: describer.describeNamed(this.call.name, this.r) };
  }

  send(type, more) {
    this.tools.onEvent({ type, call: this.call, ...more });
  }

  show(siteId, values) {
    this.update(siteId, values);
    const { isShown, line, text, isCut } = this.tools.sites[siteId];
    if (isShown) this.send("line", { line, text, isCut });
  }

  // Sends what happened since the last event.
  update(siteId, values) {
    this.finishLine();
    this.sendVariables(siteId, values);
  }

  sendVariables(siteId, values) {
    const { variables } = this.tools.sites[siteId];
    for (const { type, ...change } of this.variables.changes(variables, values)) this.send(type, change);
  }

  finishLine() {
    if (this.skipped) {
      this.send("repeat", { ...this.skipped.summary(), isRunning: false });
      this.skipped = undefined;
      return;
    }
    const milliseconds = this.tools.now() - this.lineStart;
    if (milliseconds >= SLOW_MILLISECONDS) this.send("slow", { milliseconds });
  }

  // Only counts, so that long loops are not slow. It asks for the time once, which takes longer than all the rest.
  skip(siteId, values) {
    const { now, sites } = this.tools;
    this.lineStart = now();
    this.skipped ??= new SkippedLines(this.lineStart);
    this.skipped.add(siteId, sites[siteId].line, values);
    // Without this, an endless loop would look as if nothing happened.
    if (!this.skipped.isNewsTime(this.lineStart)) return;
    this.send("repeat", { ...this.skipped.summary(), isRunning: true });
    this.sendVariables(siteId, values);
    this.lineStart = now();
  }
}
