// The program must not notice an error in the tracer, for example if there is no space left for more calls.
export function safely(action) {
  try {
    action();
  } catch {
    // The trace misses something, and the program goes on.
  }
}
