import { total } from "./total";

type User = { name?: { first: string } };

// A proxy that says what the program does with it, as the state of some frameworks.
const reads: string[] = [];
const prices = new Proxy([10, 20], {
  ownKeys: (target) => (reads.push("keys"), Reflect.ownKeys(target)),
  get: (target, key) => (reads.push(String(key)), Reflect.get(target, key)),
});

function first(user: User): string {
  "use trace";
  return user.name!.first;
}

function errorOf(action: () => unknown): string {
  try {
    return String(action());
  } catch (error) {
    return (error as Error).message;
  }
}

const results = [total(prices), errorOf(() => first({})), reads.join()];
document.title = JSON.stringify(results);
