const { spawnSync } = require("node:child_process");

// Keep local and hosted core checks on the same sequence. Build, PWA and
// browser checks run separately because they require a production server.
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const checks = [
  ["run", "lint"],
  ["run", "typecheck"],
  ["run", "format:check:changed"],
  ["test"],
  ["test", "with-los-angeles"],
];
for (const args of checks) {
  const secondTimezone = args[0] === "test" && args[1] === "with-los-angeles";
  const command = secondTimezone ? ["test"] : args;
  const env = secondTimezone ? { ...process.env, TZ: "America/Los_Angeles" } : process.env;
  console.log(`\n== npm ${command.join(" ")}${secondTimezone ? " (America/Los_Angeles)" : ""} ==`);
  const result = spawnSync(npm, command, {
    env,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) process.exit(result.status || 1);
}
