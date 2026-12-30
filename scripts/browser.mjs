// Runs all browser checks at the same time. Run `npm run build` first.
import { spawn } from "node:child_process";

const results = await Promise.all(["interactions", "screenshots", "offline"].map((name) => new Promise((done) => {
  const child = spawn(process.execPath, [`scripts/${name}.mjs`]);
  let text = "";
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (part) => { text += part; });
  child.on("close", (code) => { console.log(`\n${name}: ${code === 0 ? "passed" : "FAILED"}\n${text.trim()}`); done(code); });
})));
process.exit(results.every((code) => code === 0) ? 0 : 1);
