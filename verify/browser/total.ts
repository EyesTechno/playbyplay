export function total(prices: number[]): number {
  "use trace";
  let sum: number = 0;
  // The lines have to be the ones of this file.
  for (const price of prices) sum += price;
  return sum;
}
