// module.registerHooks is in Node.js since 22.15 and 23.5.
export function isSupported(version) {
  const [major, minor] = version.split(".").map(Number);
  if (major === 22) return minor >= 15;
  if (major === 23) return minor >= 5;
  return major > 23;
}
