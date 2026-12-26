import { Call } from "./call.js";
import { Describer } from "./describe.js";
import { QuietCall } from "./quiet-call.js";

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
  const totals = new Map();
  const describer = new Describer({ isProxy, showSecrets });
  const tools = { sites, describer, onEvent, now, repeat };

  // Returns the number of a place in the code. The code only has the number.
  const addSite = (site) => sites.push(site) - 1;

  // Starts a call of a function. The code uses the methods of the result.
  const enter = (siteId, values, readers) => {
    const { name, file, line } = sites[siteId];
    const total = totals.get(siteId) ?? { calls: 0, errors: 0 };
    totals.set(siteId, total);
    total.calls++;
    const call = { name, number: total.calls, file, line };
    if (total.calls <= calls) return new Call(call, tools, { siteId, values, readers });
    if (total.calls === calls + 1) onEvent({ type: "quiet", call, calls });
    return new QuietCall(call, tools, total);
  };

  return { addSite, enter };
}

const defaultNow = () => performance.now();
