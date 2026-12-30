const { spawnSync } = require("node:child_process");
const { performance } = require("node:perf_hooks");

// These harnesses use synthetic data and mocked database calls only.
const scripts = ["scripts/test-phase1-empty-transfer.cjs", "scripts/test-phase1-core-cache.cjs"];
const measurements = [];
for (const script of scripts) {
  const start = performance.now();
  const result = spawnSync(process.execPath, [script], { encoding: "utf8" });
  if (result.status !== 0) {
    process.stderr.write(result.stderr || result.stdout || String(result.error));
    process.exit(1);
  }
  const blocks = result.stdout.match(/^\{\n[\s\S]*?^\}/gm) || [];
  if (!blocks.length) throw new Error(`No measurement emitted by ${script}`);
  measurements.push({
    script,
    harnessElapsedMs: Math.round(performance.now() - start),
    results: blocks.map((block) => JSON.parse(block)),
  });
}
console.log(
  JSON.stringify(
    {
      kind: "synthetic-mocked-query-results",
      node: process.version,
      byteUnit: "UTF-8 JSON serialized query-result bytes, not network billing",
      timingUnit: "whole harness milliseconds, not application latency",
      measurements,
    },
    null,
    2,
  ),
);
