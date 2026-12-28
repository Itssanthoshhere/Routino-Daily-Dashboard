const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const prettier = require("prettier");

function git(...args) {
  return execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trimEnd();
}
function exists(revision) {
  try {
    git("rev-parse", "--verify", revision + "^{commit}");
    return true;
  } catch {
    return false;
  }
}
async function main() {
  let base = process.env.FORMAT_BASE_SHA;
  if (!base || /^0+$/.test(base)) {
    try {
      base = git("merge-base", "HEAD", "origin/main");
    } catch {
      base = exists("HEAD^") ? "HEAD^" : "HEAD";
    }
  }
  if (!exists(base))
    throw new Error("Formatting base commit is unavailable. Fetch Git history first.");
  const names = [
    ...git("diff", "--name-only", "--diff-filter=ACMR", "-z", base, "--").split("\0"),
    ...git("ls-files", "--others", "--exclude-standard", "-z").split("\0"),
  ];
  const failures = [];
  for (const file of new Set(names.filter(Boolean))) {
    if (!fs.existsSync(file)) continue;
    const info = await prettier.getFileInfo(file, { ignorePath: ".prettierignore" });
    if (info.ignored || !info.inferredParser) continue;
    const options = await prettier.resolveConfig(file);
    if (!(await prettier.check(fs.readFileSync(file, "utf8"), { ...options, filepath: file })))
      failures.push(file);
  }
  if (failures.length) {
    console.error("Files need formatting:\n" + failures.join("\n"));
    process.exitCode = 1;
  } else {
    console.log("Changed files are formatted.");
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
