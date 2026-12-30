// Draws the app icons from Tuko himself. Run again only if Tuko or the icon changes.
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { webkit } from "playwright";

const code = ts.transpileModule(readFileSync("src/components/tuko.tsx", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
const part = { exports: {} };
new Function("require", "module", "exports", code)(createRequire(import.meta.url), part, part.exports);
const tuko = renderToStaticMarkup(createElement(part.exports.Tuko, { pose: "clinging" }));
const colors = [...readFileSync("src/app/globals.css", "utf8").matchAll(/--color-tuko[\w-]*: [^;]+;/g)].map((m) => m[0]).join("");

mkdirSync("public", { recursive: true });
const browser = await webkit.launch();
const page = await browser.newPage();
for (const [path, size] of [["public/icon-512.png", 512], ["public/icon-192.png", 192], ["src/app/apple-icon.png", 180], ["src/app/icon.png", 64]]) {
  await page.setViewportSize({ width: size, height: size });
  // The Grip Bar on the left, with Tuko holding on. Everything important stays inside the middle 80%.
  await page.setContent(`<style>:root{${colors}}body{margin:0;background:#0d1416;overflow:hidden}.tuko-lid{transform:scaleY(0)}
    i{position:absolute;inset:0 auto 0 0;width:${size * 0.235}px;background:#ff8552}
    svg{position:absolute;overflow:visible;left:${size * 0.095}px;top:${size * 0.11}px;width:${size * 0.77}px;height:${size * 0.77}px}</style><i></i>${tuko}`);
  await page.screenshot({ path });
}
await browser.close();
