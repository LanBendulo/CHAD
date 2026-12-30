// Walks through the built app at 390px in Safari's engine, in dark and light, and saves images to `screenshots`.
// Also checks touch targets, sideways overflow and text contrast. Run `npm run build` first.
import { mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { webkit } from "playwright";
import handler from "serve-handler";
import { backupFile, seed } from "./fixture.mjs";

const dir = "screenshots";
mkdirSync(dir, { recursive: true });
const server = createServer((req, res) => handler(req, res, { public: "out", cleanUrls: true }));
await new Promise((done) => server.listen(0, done));
const base = `http://localhost:${server.address().port}`;
const browser = await webkit.launch();
const problems = [];

// Stands in for an iPhone's safe areas, which a desktop browser doesn't have.
const phone = (top, bottom) => `:root{--safe-top:${top}px!important;--safe-bottom:${bottom}px!important}`;

async function audit(page, name) {
  const found = await page.evaluate(() => {
    const out = [];
    if (document.documentElement.scrollWidth > innerWidth) out.push(`page is ${document.documentElement.scrollWidth}px wide`);
    const dialog = document.querySelector("dialog[open]");
    const root = dialog ?? document.body;
    const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden" && (dialog || !el.closest("dialog")); };
    for (const el of root.querySelectorAll("button, a, input:not(.sr-only), label:has(input.sr-only)")) {
      if (!visible(el)) continue;
      const box = (el.closest("label") ?? el).getBoundingClientRect();
      if (box.width < 43.5 || box.height < 43.5) out.push(`small target ${Math.round(box.width)}x${Math.round(box.height)}: ${el.ariaLabel || el.textContent || el.name}`);
    }
    const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const rgb = (c) => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = c; canvas.fillRect(0, 0, 1, 1); return [...canvas.getImageData(0, 0, 1, 1).data]; };
    const lum = ([r, g, b]) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (walker.nextNode()) {
      const el = walker.currentNode.parentElement;
      if (!walker.currentNode.data.trim() || !visible(el) || el.closest(".sr-only, script, style, :disabled")) continue;
      let at = el, bg;
      while (at && !(bg = rgb(getComputedStyle(at).backgroundColor))[3]) { bg = null; at = at.parentElement; }
      const [a, b] = [lum(rgb(getComputedStyle(el).color)), lum(bg ?? rgb(getComputedStyle(document.documentElement).backgroundColor))].sort((x, y) => y - x);
      const ratio = (a + 0.05) / (b + 0.05);
      const line = `contrast ${ratio.toFixed(1)}: ${walker.currentNode.data.trim().slice(0, 30)}`;
      if (ratio < 4.5 && !seen.has(line)) { seen.add(line); out.push(line); }
    }
    return out;
  });
  problems.push(...found.map((f) => `${name}: ${f}`));
}

async function walk(theme, { rem, width = 390, height = 844, safe = [59, 34], tag = theme } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => problems.push(`${tag}: page error ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`${tag}: console ${m.text()} ${m.location().url}`);
  });
  const poses = {};
  const shot = async (name) => {
    await page.waitForTimeout(450);
    for (const el of await page.locator("[data-tuko]").all()) poses[await el.getAttribute("data-tuko")] = await el.evaluate((n) => n.outerHTML);
    await audit(page, `${tag} ${name}`);
    await page.screenshot({ path: `${dir}/${name}-${tag}.png` });
  };
  const button = (name, options) => page.getByRole("button", { name, ...options });

  const style = () => page.addStyleTag({ content: phone(...safe) + (rem ? `html{font-size:${rem}px!important}` : "") });
  const paint = () => page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
  await page.goto(base);
  await style();
  await button("Set up in Safari instead").waitFor();
  await paint(); // Before setup the app is always dark; this shows the light colors too.
  await shot("a-install");
  await button("Set up in Safari instead").click();
  await shot("b-about");
  await button("See my targets").click();
  await shot("b-about-errors");
  await page.evaluate(() => scrollTo(0, 0));
  await page.getByText("Male", { exact: true }).click();
  await page.getByLabel("Age").fill("28");
  await page.getByLabel("Height").fill("172");
  await page.getByLabel("Weight").fill("74");
  await page.getByText("Moderately active").click();
  await page.getByText("Lose", { exact: true }).click();
  await shot("b-about-filled");
  await button("See my targets").click();
  await shot("c-targets");
  await button("Change these").click();
  await page.getByLabel("Calories").fill("2400");
  await shot("c-targets-change");
  await button("Start using CHAD").click();
  await page.getByText("No routine yet").waitFor();
  await paint();
  await shot("d-today-empty");
  await button("Add food to lunch").click();
  await shot("d-food-empty");
  await page.evaluate(() => new Promise((done) => { const r = indexedDB.deleteDatabase("chad"); r.onsuccess = r.onerror = done; }));

  await seed(page, base);
  await style();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByText(theme === "dark" ? "Dark" : "Light", { exact: true }).click();
  await shot("8-settings");
  await page.evaluate(() => scrollTo(0, 9999));
  await shot("8-settings-end");
  await button("Restore from a backup").click();
  await shot("8-restore");
  await page.locator("input[type=file]").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from(backupFile()) });
  await button("Continue").waitFor();
  await shot("8-restore-review");
  await button("Continue").click();
  await shot("8-restore-confirm");
  await button("Cancel").click();
  await page.getByRole("link", { name: "Daily targets" }).click();
  await shot("8-targets");
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("link", { name: "Train" }).click();
  await shot("9-train");
  await page.getByRole("link", { name: "Today" }).click();
  await shot("1-today");
  await page.evaluate(() => scrollTo(0, 9999));
  await shot("1-today-end");
  await page.evaluate(() => scrollTo(0, 0));
  await button("Add", { exact: true }).last().click();
  await shot("2-add");
  await button("Log food").click();
  await shot("3-food");
  if (!(await page.getByRole("searchbox").evaluate((el) => el === document.activeElement))) problems.push(`${tag}: search is not focused`);
  await button(/^Add Steamed rice/).first().click();
  await shot("3-food-added");
  await button(/^Banana/).first().click();
  await shot("3-food-quantity");
  await button("Back").click();
  await button("Done", { exact: true }).last().click();
  await button("Start workout").click();
  await shot("4-live-first-set");
  await button("Log set").click();
  await shot("5-rest");
  await button("Skip rest").click();
  await shot("4-live-second-set");
  await button("More", { exact: true }).click();
  await shot("6-more");
  await button("Done", { exact: true }).last().click();
  for (let i = 0; i < 13 && (await page.getByTestId("set-entry").count()); i++) {
    await button("Log set").click();
    await button("Skip rest").or(button("Finish workout")).first().waitFor();
    if (await button("Skip rest").count()) await button("Skip rest").click();
    await page.getByTestId("set-entry").or(button("Finish workout")).first().waitFor();
  }
  await shot("6-all-done");
  await button("Finish workout").click();
  await shot("7-today-celebrating");
  await page.waitForTimeout(1500);
  await button("Done for today").click();
  await shot("7-today-finished");
  if (tag === theme) {
    await page.evaluate((all) => {
      document.body.innerHTML = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:36px 10px;padding:80px 24px">${Object.entries(all).map(([n, s]) => `<figure style="text-align:center">${s.replace(/class="[^"]*"/, 'class="tuko" style="width:150px;overflow:visible"')}<figcaption style="margin-top:12px">${n}</figcaption></figure>`).join("")}</div>`;
    }, poses);
    await page.screenshot({ path: `${dir}/0-tuko-${tag}.png` });
  }
  await context.close();
}

const results = await Promise.allSettled([
  walk("dark"),
  walk("light"),
  walk("dark", { rem: 23, tag: "large-text" }),
  walk("light", { width: 375, height: 667, safe: [20, 0], tag: "small-phone" }),
]);
for (const r of results) if (r.status === "rejected") problems.push(String(r.reason).split("\n").slice(0, 4).join(" "));
await browser.close();
server.close();
console.log(problems.length ? `${problems.length} problems\n${[...new Set(problems)].join("\n")}` : "No problems found");
process.exit(problems.length ? 1 : 0);
