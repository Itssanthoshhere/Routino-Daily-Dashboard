const { spawn, spawnSync } = require("node:child_process");
const { createServer } = require("node:net");

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const nextCli = require.resolve("next/dist/bin/next");
const port = 3100;
const baseUrl = `http://localhost:${port}`;

function run(command, args, env = process.env) {
  console.log(`\n== ${command} ${args.join(" ")} ==`);
  const result = spawnSync(command, args, {
    env,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(`${command} exited with status ${result.status ?? "unknown"}.`);
}

async function assertPortAvailable() {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", (error) => {
      if (error.code === "EADDRINUSE") reject(new Error(`Port ${port} is already in use.`));
      else reject(error);
    });
    server.listen(port, "127.0.0.1", () => server.close(resolve));
  });
}

async function waitForPreview(server) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null || server.signalCode !== null)
      throw new Error("Production preview exited before it became ready.");
    try {
      const response = await fetch(`${baseUrl}/manifest.webmanifest`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Production preview did not become ready at ${baseUrl}.`);
}

async function verifyPwa() {
  await assertPortAvailable();
  console.log(`\n== Production PWA checks at ${baseUrl} ==`);
  const server = spawn(process.execPath, [nextCli, "start", "--port", String(port)], {
    env: process.env,
    stdio: "inherit",
  });
  try {
    await waitForPreview(server);
    run(npm, ["run", "test:pwa"]);
  } finally {
    if (server.exitCode === null && server.signalCode === null) {
      server.kill("SIGTERM");
      await new Promise((resolve) => server.once("exit", resolve));
    }
  }
}

async function main() {
  run(npm, ["run", "verify:core"]);
  run(npm, ["audit", "--audit-level=high"]);
  run(npm, ["run", "build", "--", "--webpack"]);
  await verifyPwa();
  console.log("\nVerification passed. Run `npm run test:mobile` separately for the browser suite.");
}

main().catch((error) => {
  console.error(`\nVerification failed: ${error.message}`);
  process.exitCode = 1;
});
