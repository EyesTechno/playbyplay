// Only Node.js can tell if an object is a proxy. In a browser this remembers the ones that are made from now on, so
// that showing a value does not run their code. Returns a function that says if an object is one of them.
export function watchProxies() {
  const proxies = new WeakSet();
  const { revocable } = Proxy;

  const makeRevocable = (...args) => {
    const result = revocable(...args);
    proxies.add(result.proxy);
    return result;
  };

  globalThis.Proxy = new Proxy(Proxy, {
    construct(target, args) {
      const proxy = Reflect.construct(target, args);
      proxies.add(proxy);
      return proxy;
    },
    get: (target, key) => (key === "revocable" ? makeRevocable : target[key]),
  });

  return (object) => proxies.has(object);
}
