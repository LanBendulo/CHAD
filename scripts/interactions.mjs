// Checks how the built app behaves in Safari's engine: setup, saving, backup, wheels, timer, undo and sheets.
// Run `npm run build` first.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { webkit } from "playwright";
import handler from "serve-handler";
import { backupFile, reads, seed } from "./fixture.mjs";

const server = createServer((req, res) => handler(req, res, { public: "out", cleanUrls: true }));
await new Promise((done) => server.listen(0, done));
const base = `http://localhost:${server.address().port}`;
const browser = await webkit.launch();

const setUp = async (page, button) => {
  await button("Set up in Safari instead").click();
  await page.getByText("Female", { exact: true }).click();
  await page.getByLabel("Age").fill("30");
  await page.getByLabel("Height").fill("165");
  await page.getByLabel("Weight").fill("60,5");
  await page.getByText("Lightly active").click();
  await page.getByText("Maintain", { exact: true }).click();
  await button("See my targets").click();
};

/** These start with an empty phone. */
const fresh = {
  async "setup: explains installing, checks answers, saves, and survives a restart"(page, button) {
    await page.goto(base);
    await page.getByRole("heading", { name: "Add CHAD to your Home Screen" }).waitFor();
    assert.equal(await page.getByRole("navigation").count(), 0);
    await button("Set up in Safari instead").click();
    await button("See my targets").click();
    await page.getByText("Answer every question to continue.").waitFor();
    await page.getByLabel("Age").fill("5");
    await page.getByText("Enter a whole number from").waitFor();
    await page.reload();
    await setUp(page, button);
    // 10 x 60.5 + 6.25 x 165 - 5 x 30 - 161 = 1325.25, x 1.375 = 1822.
    await page.getByText("1,820", { exact: true }).waitFor();
    await button("Change these").click();
    await page.getByLabel("Calories").fill("1900");
    await page.getByText("You can still save this.").waitFor();
    await button("Start using CHAD").click();
    await page.getByTestId("calories").waitFor();
    await reads(page.getByTestId("calories"), "1,900");
    await page.getByText("No routine yet.").waitFor();
    await page.reload();
    await reads(page.getByTestId("calories"), "1,900");
    await button("Add food to lunch").click();
    await page.getByText("No foods yet.").waitFor();
    await button("Done", { exact: true }).click();
    await page.goto(`${base}/workout`);
    await page.getByText("You need a routine first.").waitFor();
  },

  async "restore on a new phone: refuses bad files, shows what's inside, then opens the app"(page, button) {
    await page.goto(base);
    await button("Set up in Safari instead").click();
    await button("Restore from a backup").click();
    const file = page.locator("input[type=file]");
    const choose = (text) => file.setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from(text) });
    await choose("not a backup");
    await page.getByText("This file can't be read.").waitFor();
    await choose('{"app":"other"}');
    await page.getByText("This isn't a CHAD backup.").waitFor();
    await choose(backupFile());
    await page.getByText("12 saved foods").waitFor();
    await page.getByText("1 day of food logged").waitFor();
    await button("Restore this backup").click();
    await page.getByText("Push day").first().waitFor();
  },

  async "preview address: sends me to the main one instead of collecting data"(page) {
    const preview = "https://chad-tracker-preview.vercel.app";
    await page.route(`${preview}/**`, async (route) => route.fulfill({ response: await route.fetch({ url: route.request().url().replace(preview, base) }) }));
    await page.goto(preview);
    const link = page.getByRole("link", { name: "Open the main address" });
    assert.equal(await link.getAttribute("href"), "https://chad-tracker-five.vercel.app");
  },

  async "storage failure: says nothing was deleted and offers another try"(page, button) {
    await page.addInitScript(() => { IDBFactory.prototype.open = () => { throw new DOMException("blocked", "UnknownError"); }; });
    await page.goto(base);
    await page.getByText("Nothing has been deleted.").waitFor();
    await button("Try again").waitFor();
  },
};

/** These start with the restored test backup. */
const seeded = {
  async "backup: downloads a full file, and a canceled share doesn't count"(page, button) {
    await page.addInitScript(() => {
      navigator.canShare = () => window.sharing;
      navigator.share = async ({ files }) => {
        window.shared = { name: files[0].name, text: await files[0].text() };
        if (window.cancel) throw new DOMException("", "AbortError");
      };
    });
    await page.goto(`${base}/settings`);
    await page.getByText("Last backup: ").waitFor();
    await page.goto(base);
    await button("Add food to dinner").click();
    await button(/^Add Banana/).click();
    await button("Done", { exact: true }).click();
    await button("Undo").click();
    await page.goto(`${base}/settings`);
    const [download] = await Promise.all([page.waitForEvent("download"), button("Back up now").click()]);
    assert.match(download.suggestedFilename(), /^CHAD-backup-\d{4}-\d\d-\d\d\.json$/);
    const saved = JSON.parse(await readFile(await download.path(), "utf8"));
    assert.equal(saved.tables.entries.length, 4);
    assert.equal(saved.tables.deletions.length, 1);
    await page.getByText("Backup made.").waitFor();
    await page.evaluate(() => { window.sharing = window.cancel = true; });
    await button("Back up now").click();
    await page.getByText("Backup canceled.").waitFor();
    await page.evaluate(() => { window.cancel = false; });
    await button("Back up now").click();
    await page.getByText("Backup made.").waitFor();
    assert.equal(JSON.parse(await page.evaluate(() => window.shared.text)).app, "CHAD");
  },

  async "restore over current data: asks first, then replaces everything"(page, button) {
    await page.goto(base);
    const before = await page.getByTestId("calories").textContent();
    await button("Add food to dinner").click();
    await button(/^Add Banana/).click();
    await button("Done", { exact: true }).click();
    const after = (Number(before.replace(",", "")) - 105).toLocaleString("en-US");
    await reads(page.getByTestId("calories"), after);
    await page.getByRole("link", { name: "Settings" }).click();
    await button("Restore from a backup").click();
    await page.locator("input[type=file]").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from(backupFile()) });
    await button("Back up current data first").waitFor();
    await button("Continue").click();
    await page.getByText("Replace everything on this phone?").waitFor();
    await button("Cancel").click();
    await page.getByRole("link", { name: "Today", exact: true }).first().click();
    await reads(page.getByTestId("calories"), after);
    await page.getByRole("link", { name: "Settings" }).click();
    await button("Restore from a backup").click();
    await page.locator("input[type=file]").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from(backupFile()) });
    await button("Continue").click();
    await button("Replace my data").click();
    await page.locator("dialog[open]").waitFor({ state: "detached" });
    await page.getByRole("link", { name: "Today", exact: true }).first().click();
    await reads(page.getByTestId("calories"), before);
  },

  async "recovery: a refresh mid-workout keeps every set and the rest timer"(page, button) {
    await page.goto(`${base}/workout`);
    await button("Start Push day").click();
    await button("Log set").click();
    await page.getByRole("timer").waitFor();
    await page.reload();
    await page.getByRole("timer").waitFor();
    await button("Skip rest").click();
    await page.getByLabel("Set 1, done, 60 kg for 10").waitFor();
    await page.getByLabel("Set 2, current").waitFor();
    await page.goto(`${base}/settings`);
    await button("Restore from a backup").click();
    await page.getByText("Finish your workout first").waitFor();
  },

  async "targets: new details change the suggestion, not the target, until I accept it"(page, button) {
    await page.goto(`${base}/settings/details`);
    await page.getByLabel("Weight").fill("80");
    await button("Save and see suggestion").click();
    await page.getByRole("heading", { name: "Daily targets" }).waitFor();
    assert.equal(await page.getByLabel("Calories").inputValue(), "2200");
    const suggest = button(/^Use suggested/);
    const kcal = (await suggest.textContent()).match(/[\d,]+(?= kcal)/)[0];
    await suggest.click();
    await button("Save targets").click();
    await page.getByText(`${kcal} kcal`).waitFor();
    await page.getByText("80 kg").waitFor();
  },

  async "wheel: spinning, buttons and typing all set what gets logged"(page, button) {
    await page.goto(`${base}/workout`);
    await button("Start Push day").click();
    const weight = page.getByRole("spinbutton", { name: "Weight" });
    const reps = page.getByRole("spinbutton", { name: "Reps" });
    const is = async (wheel, value) => {
      await page.waitForFunction(([el, v]) => el.getAttribute("aria-valuenow") === v, [await wheel.elementHandle(), String(value)]);
      await page.waitForTimeout(400);
      assert.equal(await wheel.getAttribute("aria-valuenow"), String(value), "value moved after settling");
      assert.equal(await wheel.evaluate((el) => { // The number in the middle is the one that counts.
        const box = el.getBoundingClientRect();
        return document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2).textContent;
      }), String(value));
    };
    await is(weight, 60);
    for (let i = 0; i < 4; i++) await button("More weight").click({ delay: 0 });
    await is(weight, 70);
    await button("Less weight").click();
    await is(weight, 67.5);
    await weight.evaluate((el) => el.scrollBy({ top: 56 * 3, behavior: "smooth" }));
    await is(weight, 75);
    await weight.click();
    await page.getByLabel("Weight, type a number").fill("61,3");
    await page.keyboard.press("Enter");
    await is(weight, 61.3);
    await button("More weight").click();
    await is(weight, 62.5);
    await weight.click();
    await page.getByLabel("Weight, type a number").fill("abc");
    await page.keyboard.press("Enter");
    await is(weight, 62.5);
    await reps.press("ArrowDown");
    await is(reps, 9);
    // Typing, then tapping Log set without leaving the field first.
    await reps.click();
    await page.getByLabel("Reps, type a number").fill("7");
    await button("Log set").click();
    await button("Skip rest").click();
    await page.getByLabel("Set 1, done, 62.5 kg for 7").waitFor();
    // Pressing a button and logging at once must log the new number, not the one still in view.
    await button("More weight").click();
    await button("Log set").click();
    await button("Skip rest").click();
    await page.getByLabel("Set 2, done, 65 kg for 7").waitFor();
  },

  async "rest: right after the clock jumps, adjusts, and moves on by itself"(page, button) {
    await page.clock.install();
    await page.goto(`${base}/workout`);
    await button("Start Push day").click();
    await button("Log set").click();
    const timer = page.getByRole("timer");
    await reads(timer, "2:00");
    await page.clock.fastForward(50_000);
    assert.equal(await timer.textContent(), "1:10");
    await button("15 seconds more").click();
    await timer.and(page.getByText(/^1:2[2-5]$/)).waitFor(); // The clock keeps ticking while the change is saved.
    assert.equal(await page.locator("[data-tuko=resting]").count(), 1);
    await button("Undo").click();
    await page.getByLabel("Set 1, current").waitFor();
    await button("Log set").click();
    await page.clock.fastForward(121_000);
    await page.getByLabel("Set 2, current").waitFor();
    assert.equal(await page.getByTestId("set-entry").locator("..").locator("[data-tuko]").count(), 0, "Tuko is on the set entry screen");
  },

  async "food: two taps to re-log, undo restores the day"(page, button) {
    await page.goto(base);
    const left = page.getByTestId("calories");
    const before = await left.textContent();
    await button("Add food to dinner").click();
    assert.equal(await page.evaluate(() => document.activeElement.type), "search");
    await button(/^Add Chicken adobo/).click();
    await button("Done", { exact: true }).click();
    await page.getByText("Breakfast, lunch and dinner are logged").or(page.getByText("Food is done for today")).waitFor();
    await reads(left, (Number(before.replace(",", "")) - 330).toLocaleString("en-US"));
    assert.equal(await page.getByRole("progressbar", { name: "Meals logged" }).getAttribute("aria-valuetext"), "Food done");
    await button("Undo").click();
    await reads(left, before);
    await button("Add food to dinner").click();
    await page.keyboard.type("zzz");
    await page.getByText("No food matches “zzz”.").waitFor();
  },

  async "sheets: one at a time, closed by Escape, a tap outside or a drag"(page, button) {
    await page.goto(base);
    const open = page.locator("dialog[open]");
    const add = () => button("Add", { exact: true }).click();
    await add();
    await button("Log food").click();
    await page.waitForTimeout(500);
    assert.equal(await open.count(), 1);
    assert.equal(await open.getAttribute("aria-label"), "Log food");
    await page.keyboard.press("Escape");
    await open.waitFor({ state: "detached" });
    await add();
    await page.waitForTimeout(400);
    await page.mouse.click(200, 100);
    await open.waitFor({ state: "detached" });
    await add();
    await page.waitForTimeout(400);
    const { x, y } = await open.locator("h2").boundingBox();
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 200, { steps: 6 });
    await page.mouse.up();
    await open.waitFor({ state: "detached" });
  },

  async "tuko off: gone everywhere, and the screens still work"(page, button) {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(base);
    await page.getByRole("link", { name: "Settings" }).click();
    await page.getByRole("switch", { name: "Show Tuko" }).click();
    await page.getByRole("link", { name: "Today", exact: true }).first().click();
    await page.getByTestId("sentence").waitFor();
    assert.equal(await page.locator("[data-tuko]").count(), 0);
    await button("Start workout").click();
    await button("Log set").click();
    await page.getByRole("timer").waitFor();
    assert.equal(await page.locator("[data-tuko]").count(), 0);
  },

  async "today: bar, resume, finish and undo finish"(page, button) {
    await page.goto(base);
    await button("Done for today").click();
    await page.getByText("Food is done for today, and Push day is next.").waitFor();
    await button("Mark food as not done").click();
    await button("Start workout").click();
    await button("Log set").click();
    await page.getByRole("link", { name: /Back to Today/ }).click();
    await page.getByText("In progress. 1 of 13 sets.").waitFor();
    await button("Resume workout").click();
    await button("More", { exact: true }).click();
    await button("Finish workout now").click();
    await page.locator("[data-tuko=celebrating]").waitFor();
    await button("Undo").click();
    await page.getByText("In progress. 1 of 13 sets.").waitFor();
  },
};

const results = await Promise.all(Object.entries({ ...fresh, ...seeded }).map(async ([name, check]) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    if (name in seeded) await seed(page, base);
    await check(page, (label, options) => page.getByRole("button", { name: label, ...options }).first());
    assert.deepEqual(errors, []);
    return [true, name];
  } catch (error) {
    return [false, `${name}\n    ${String(error.stack).split("\n").filter((l) => !l.includes("node_modules")).slice(0, 12).join("\n    ")}`];
  } finally {
    await context.close();
  }
}));
await browser.close();
server.close();
for (const [ok, text] of results) console.log(ok ? "pass" : "FAIL", text);
process.exit(results.every(([ok]) => ok) ? 0 : 1);
