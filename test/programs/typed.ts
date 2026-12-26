// Node.js removes the types, and the lines and columns stay.
type User = { id: number; tags: string[] };
interface Box<T> {
  value: T;
}
declare const unused: number;
class Store<T extends User> {
  private items: Map<number, T> = new Map();
  add(this: Store<T>, item: T): this {
    "use trace";
    const box: Box<T> = { value: item };
    this.items.set(box.value.id, box.value as T);
    return this satisfies Store<T>;
  }
  get size(): number {
    "use trace";
    return this.items.size;
  }
}
function find<T>(list: readonly T[], test: (item: T) => boolean): T | undefined {
  "use trace";
  for (const item of list) if (test(item)) return item!;
  return undefined as T | undefined;
}
function fails(user?: User): string {
  "use trace";
  const tags: string[] = (user as User).tags;
  return tags.join<string>?.(",");
}
const store = new Store<User>().add({ id: 1, tags: [] }).add({ id: 2, tags: ["a"] });
console.log(store.size, find([1, 2, 3], (n: number) => n > 1), find<string>([], Boolean));
try {
  fails();
} catch (error: unknown) {
  console.log((error as Error).stack!.replaceAll(import.meta.url, "file"));
}
