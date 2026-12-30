// Checks how the built app behaves in Safari's engine: wheels, timer, undo and sheets. Run `npm run build` first.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { webkit } from "playwright";
import handler from "serve-handler";

const server = createServer((req, res) => handler(req, res, { public: "out", cleanUrls: true }));
await new Promise((done) => server.listen(0, done));
const base = `http://localhost:${server.address().port}`;
const browser = await webkit.launch();

const checks = {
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
    assert.equal(await timer.textContent(), "2:00");
    await page.clock.fastForward(50_000);
    assert.equal(await timer.textContent(), "1:10");
    await button("15 seconds more").click();
    await page.clock.runFor(300);
    assert.equal(await timer.textContent(), "1:25");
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
    assert.equal(Number(before.replace(",", "")) - Number((await left.textContent()).replace(",", "")), 330);
    assert.equal(await page.getByRole("progressbar", { name: "Meals logged" }).getAttribute("aria-valuetext"), "Food done");
    await button("Undo").click();
    assert.equal(await left.textContent(), before);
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

const results = await Promise.all(Object.entries(checks).map(async ([name, check]) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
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
