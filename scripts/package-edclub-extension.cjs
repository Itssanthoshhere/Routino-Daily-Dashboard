const fs = require("node:fs"),
  path = require("node:path"),
  { execFileSync } = require("node:child_process");
const root = path.resolve(__dirname, ".."),
  dir = path.join(root, "extensions/edclub-sync"),
  out = path.join(root, "public/downloads/routino-edclub-sync.zip");
fs.mkdirSync(path.dirname(out), { recursive: true });
if (fs.existsSync(out)) fs.unlinkSync(out);
const files = ["manifest.json", "collector.js", "popup.html", "popup.css", "popup.js"];
execFileSync("zip", ["-X", "-j", out, ...files.map((f) => path.join(dir, f))], { stdio: "pipe" });
console.log("Packaged public/downloads/routino-edclub-sync.zip");
