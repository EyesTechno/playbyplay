import { expect, test, vi } from "vitest";
import { firstName, Total, total, waitFor } from "./cart";

// Vitest runs these two before the imports.
const one = vi.hoisted(() => {
  "use trace";
  return 1;
});
vi.mock("./tax", () => ({
  taxOf: () => {
    "use trace";
    return one;
  },
}));

test("does not see the trace in its console and its clock", () => {
  const error = vi.spyOn(console, "error");
  vi.useFakeTimers();
  expect(total([{ kind: 0, price: 5 }, { kind: 1, price: 10 }])).toBe(16);
  expect(error).not.toHaveBeenCalled();
  vi.useRealTimers();
});

test("shows JSX", () => {
  expect(Total({ items: [] })).toBe("<b>0</b>");
});

test("finds the place of an inline snapshot", () => {
  "use trace";
  expect({ a: 1 }).toMatchInlineSnapshot(`
    {
      "a": 1,
    }
  `);
});

test("waits", () => waitFor(1100));

test("fails", () => {
  firstName({});
});
