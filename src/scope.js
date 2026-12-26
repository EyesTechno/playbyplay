// A scope says which variables can be read at a place of a function. It is a Map from their names to:
//
//   key        different for two variables with the same name
//   isHoisted  if it is a `var` whose line did not run yet
//
// It never has a variable of `let`, `const` or `class` before its line, because reading it would throw.
import { declarationNames } from "./syntax.js";

export function createScope({ params, vars }) {
  const scope = new Map();
  for (const name of params) scope.set(name, { key: name, isHoisted: false });
  for (const name of vars) {
    // `var` with the name of a parameter is the same variable.
    if (!scope.has(name)) scope.set(name, { key: name, isHoisted: true });
  }
  return scope;
}

export function withoutNames(scope, names) {
  const copy = new Map(scope);
  for (const name of names) copy.delete(name);
  return copy;
}

// `place` makes their keys different from others with the same names.
export function withNames(scope, names, place) {
  const copy = new Map(scope);
  for (const name of names) copy.set(name, { key: `${name}@${place}`, isHoisted: false });
  return copy;
}

// Adds what `let`, `const` or `var` declare, once their line has run.
export function withDeclaration(scope, declaration) {
  const names = declarationNames(declaration);
  if (declaration.kind !== "var") return withNames(scope, names, declaration.start);
  const copy = new Map(scope);
  for (const name of names) copy.set(name, { key: name, isHoisted: false });
  return copy;
}

// What a place tells the tracer about its variables, in the order of their values.
export const describeScope = (scope) => [...scope].map(([name, variable]) => ({ name, ...variable }));

export const readScope = (scope) => `[${[...scope.keys()].join()}]`;
