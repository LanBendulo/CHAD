// Runs after `next build`. Lists every file of the site and writes the service worker to its root.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, renameSync, rmdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const out = "out";
const walk = (dir) => readdirSync(join(out, dir)).flatMap((name) => {
  const path = `${dir}/${name}`;
  return statSync(join(out, path)).isDirectory() ? walk(path) : [path];
});

// Next.js on Windows writes `__next.train/__PAGE__.txt` instead of `__next.train.__PAGE__.txt` (vercel/next.js#85374).
if (process.platform === "win32") {
  for (const path of walk("").filter((p) => /\/__next\.[^/]+\//.test(p))) {
    const at = path.search(/\/__next\.[^/]+\//) + 1;
    renameSync(join(out, path), join(out, path.slice(0, at) + path.slice(at).replaceAll("/", ".")));
    const folder = join(out, path.slice(0, path.lastIndexOf("/")));
    if (existsSync(folder) && readdirSync(folder).length === 0) rmdirSync(folder);
  }
}

const files = walk("").filter((path) => !/^\/(404|_not-found|sw\.js)/.test(path) && !path.endsWith(".map")).sort();
const hash = createHash("sha256").update(readFileSync("src/sw.js"));
for (const path of files) hash.update(path).update(readFileSync(join(out, path)));
const version = hash.digest("hex").slice(0, 12);

// Pages are stored by their address, since that is what the browser asks for.
const addresses = files.map((path) => (path === "/index.html" ? "/" : path.replace(/\.html$/, "")));
const worker = readFileSync("src/sw.js", "utf8").replace("__VERSION__", version).replace("__FILES__", JSON.stringify(addresses));
writeFileSync(join(out, "sw.js"), worker);
const size = files.reduce((sum, path) => sum + statSync(join(out, path)).size, 0);
console.log(`Service worker ${version}: ${files.length} files, ${Math.round(size / 1024)} KB offline`);
