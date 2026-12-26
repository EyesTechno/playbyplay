// The program could change it later.
const { stringify } = JSON;

// Turns an event of core.js into a line for other programs. Several processes and threads can write to the same file,
// and each one counts its own calls, so `source` says which one it is: { process, thread }.
export const toJsonLine = (event, source) => `${stringify({ ...source, ...event })}\n`;
