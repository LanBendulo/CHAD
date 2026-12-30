// Proves that CHAD opens and works with no internet, and that updates wait for a workout to end.
// `npm run offline` tests the local build. `npm run offline -- https://address` tests a live site.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { chromium, webkit } from "playwright";
import handler from "serve-handler";
import { reads, seed } from "./fixture.mjs";

const live = process.argv[2]?.replace(/\/$/, "");

async function site() {
  if (live) return { base: live };
  const state = { newVersion: false };
  const server = createServer((req, res) => {
    if (state.newVersion && req.url === "/sw.js") {
      // The same worker under another version name stands in for a new release.
      res.setHeader("content-type", "application/javascript");
      return res.end(readFileSync("out/sw.js", "utf8").replace(/const VERSION = "\w+"/, 'const VERSION = "next"'));
    }
    return handler(req, res, { public: "out", cleanUrls: true });
  });
  await new Promise((done) => server.listen(0, done));
  return { state, server, base: `http://localhost:${server.address().port}` };
}

const stop = (server) => new Promise((done) => { server.close(done); server.closeAllConnections(); });

async function offline(browser) {
  const { base, server } = await site();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  await seed(page, base);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  // Airplane mode: the browser goes offline, and locally the server is gone too.
  await context.setOffline(true);
  if (server) await stop(server);
  await assert.rejects(page.evaluate(() => fetch("/not-stored-anywhere")), "the network is still reachable");
  await page.close();

  const again = await context.newPage();
  again.setDefaultTimeout(8000);
  const errors = [];
  again.on("pageerror", (e) => errors.push(e.message));
  for (const [path, text] of [["/", "Push day"], ["/train", "Train"], ["/progress", "Progress"], ["/settings", "Works offline"], ["/settings/targets", "Daily targets"], ["/settings/details", "Your details"], ["/workout", "Push day"]]) {
    await again.goto(base + path);
    await again.getByText(text).first().waitFor();
  }
  const tap = (name, options) => again.getByRole("button", { name, ...options }).first().click();
  await tap("Start Push day");
  await tap("Log set");
  await again.getByRole("timer").waitFor(); // It shows only once the set is saved.
  await again.reload();
  await again.getByRole("timer").waitFor();
  await again.goto(base);
  await tap("Add food to dinner");
  await tap(/^Add Chicken adobo/);
  await tap("Done", { exact: true });
  await reads(again.getByTestId("calories"), "853");
  await again.reload();
  await reads(again.getByTestId("calories"), "853");
  await again.getByText("In progress. 1 of 13 sets.").waitFor();
  await again.getByRole("link", { name: "Settings" }).click();
  await again.getByText("Works offline").waitFor();
  assert.deepEqual(errors, []);
  await context.close();
}

async function updates(browser) {
  const { base, server, state } = await site();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  let page = await context.newPage();
  page.setDefaultTimeout(15_000);
  const tap = (name, options) => page.getByRole("button", { name, ...options }).first().click();
  const version = () => page.evaluate(async () => (await (await caches.open("chad-current")).match("/version")).text());
  await seed(page, base);
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const first = await version();
  await tap("Start workout");
  await tap("Log set");
  state.newVersion = true;
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration.update();
    while (!registration.waiting) await new Promise((r) => setTimeout(r, 50));
    window.sameApp = true;
  });
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => window.sameApp), true, "the app refreshed during a workout");
  // Even closing and reopening the app keeps the old version until the workout ends.
  await page.close();
  page = await context.newPage();
  await page.goto(`${base}/workout`);
  await page.getByRole("timer").waitFor();
  assert.equal(await version(), first, "the version changed during a workout");
  await tap("More", { exact: true });
  await tap("Finish workout now");
  await page.getByTestId("calories").waitFor();
  await page.close();
  page = await context.newPage();
  await page.goto(base);
  await page.getByText("Training done").or(page.getByText("Push day")).first().waitFor();
  const until = Date.now() + 8000;
  while ((await version().catch(() => first)) !== "next") {
    assert.ok(Date.now() < until, "the new version never started");
    await page.waitForTimeout(100);
  }
  await page.getByTestId("calories").waitFor();
  await context.close();
  await stop(server);
}

const browsers = await Promise.all([webkit.launch(), chromium.launch()]);
const jobs = browsers.flatMap((browser) => {
  const engine = browser.browserType().name();
  return [[`${engine}: opens and works offline`, offline(browser)], ...(live ? [] : [[`${engine}: updates wait for a workout to end`, updates(browser)]])];
});
let ok = true;
for (const [name, job] of jobs) {
  await job.then(() => console.log("pass", name), (e) => { ok = false; console.log("FAIL", name, "\n   ", e.stack.split("\n").filter((l) => !l.includes("node_modules")).slice(0, 10).join("\n    ")); });
}
await Promise.all(browsers.map((b) => b.close()));
process.exit(ok ? 0 : 1);
