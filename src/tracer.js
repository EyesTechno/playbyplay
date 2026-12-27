import { Call } from "./call.js";
import { Describer } from "./describe.js";
import { HiddenCall, QuietCall } from "./quiet-call.js";
import { isBusy, safely } from "./safely.js";

// Follows the functions that rewrite.js changed, and says what they do with events. See core.js.
//
//   onEvent      gets the events
//   isProxy      says if an object is a proxy
//   now          the time in milliseconds
//   showSecrets  also show variables with names such as password
//   repeat       how many times a call shows the same line
//   calls        how many calls of each function it shows
export function createTracer({ onEvent, isProxy, now = defaultNow, showSecrets = false, repeat = 10, calls = 50 }) {
  const sites = [];
  const describer = new Describer({ isProxy, showSecrets });
  const tools = { sites, describer, onEvent, now, repeat };

  // Returns the number of a place in the code. The code only has the number.
  const addSite = (site) => sites.push(site) - 1;

  // If the condition of a function fails, it is said once.
  const holds = (condition, call, total) => {
    try {
      return Boolean(condition());
    } catch (error) {
      if (!total.hasFailed) safely(() => onEvent({ type: "condition", call, text: describer.describe(error) }));
      total.hasFailed = true;
      return false;
    }
  };

  // Starts a call of a function. The code uses the methods of the result.
  const enter = (siteId, values, getReaders, condition) => {
    if (isBusy) return new HiddenCall();
    const site = sites[siteId];
    site.total ??= { calls: 0, shown: 0, errors: 0, hasFailed: false };
    const { name, file, line, total } = site;
    total.calls++;
    const call = { name, number: total.calls, file, line };
    if (condition && !holds(condition, call, total)) return new HiddenCall();
    total.shown++;
    if (total.shown <= calls) return new Call(call, tools, { siteId, values, getReaders });
    if (total.shown === calls + 1) safely(() => onEvent({ type: "quiet", call, calls }));
    return new QuietCall(call, tools, total);
  };

  return { addSite, enter };
}

const defaultNow = () => performance.now();
