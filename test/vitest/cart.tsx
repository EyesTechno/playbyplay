// Comments, types and JSX are not in the code that runs, and the lines have to be the ones of this file.
/** @jsxRuntime classic */
/** @jsx element */
import { taxOf } from "./tax";

enum Kind {
  Book,
  Food,
}

export type Item = { kind: Kind; price: number };

const element = (tag: string, _props: unknown, ...children: unknown[]) => `<${tag}>${children.join("")}</${tag}>`;

export function total(items: Item[]): number {
  "use trace";
  let sum: number = 0;

  // Books have no tax.
  for (const { kind, price } of items) {
    if (kind === Kind.Book) sum += price;
    else sum += price + taxOf(price);
  }
  return sum as number;
}

export function Total({ items }: { items: Item[] }) {
  "use trace: typeof taxOf, items.length";
  return (
    <b>
      {total(items)}
    </b>
  );
}

export function firstName(user: { name?: { first: string } }): string {
  "use trace";
  const name = user.name!; return name.first;
}

export function waitFor(milliseconds: number) {
  "use trace";
  const end = performance.now() + milliseconds;
  while (performance.now() < end) {
    end;
  }
}
