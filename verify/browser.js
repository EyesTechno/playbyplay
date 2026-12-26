// Opens the page in verify/browser with and without the trace in three browsers, and compares what it does. It is for
// the container of Playwright:
//
//   npm install --no-save playwright@1.66.1
//   node verify/browser.js
import { join } from "node:path";
import * as playwright from "playwright";
import { createServer } from "vite";
import playbyplay from "../src/vite.js";

const EXPECTED = [/total #1/, /prices.* = \[Proxy\]/, /5 \|.*for \(const price of prices\)/, /returns.* 30/, /throws/];

async function openPage(browser, plugins) {
  const server = await createServer({
    root: join(import.meta.dirname, "browser"),
    configFile: false,
    logLevel: "warn",
    plugins,
  });
  await server.listen();
  const page = await browser.newPage();
  const messages = [];
  page.on("console", (message) => messages.push(message.text()));
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => document.title !== "loading");
  const result = await page.title();
  await server.close();
  return { result, text: messages.join("\n") };
}

for (const name of ["chromium", "firefox", "webkit"]) {
  const browser = await playwright[name].launch();
  const plain = await openPage(browser, []);
  const traced = await openPage(browser, [playbyplay()]);
  const missing = EXPECTED.filter((pattern) => !pattern.test(traced.text));
  if (traced.result !== plain.result) throw new Error(`${name}: ${traced.result} is not ${plain.result}`);
  if (missing.length > 0) throw new Error(`${name}: the console does not have ${missing.join(", ")}:\n${traced.text}`);
  console.log(`${name} ${browser.version()}: the same with and without a trace`);
  await browser.close();
}
