#!/usr/bin/env node
export let count = 0;
export default function increase() {
  "use trace";
  count++;
  return count;
}
