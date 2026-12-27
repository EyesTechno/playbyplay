// Whether the tracer is working. If the program puts a function of its own in the place of one of JavaScript, such as
// Map.prototype.get, the tracer can call it. Following that call would make it call the function again, without an end.
export let isBusy = false;

// The program must not notice an error in the tracer, for example if there is no space left for more calls.
export function safely(action) {
  const wasBusy = isBusy;
  isBusy = true;
  try {
    action();
  } catch {
    // The trace misses something, and the program goes on.
  }
  isBusy = wasBusy;
}
