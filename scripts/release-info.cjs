const { execFileSync } = require("node:child_process");
const fs = require("node:fs");

function releaseInfo(env = process.env) {
  let localCommit = null;
  try {
    localCommit = execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    // A deployment bundle may not contain Git metadata.
  }
  const sha = (value) =>
    typeof value === "string" && /^[a-f0-9]{40}$/i.test(value) ? value : null;
  const marker =
    fs.readFileSync("lib/releaseNotes.ts", "utf8").match(/version: "([0-9.]+)"/)?.[1] || null;
  return {
    releaseMarker: marker,
    localCommit: sha(localCommit),
    vercelReportedCommit: sha(env.VERCEL_GIT_COMMIT_SHA),
    vercelReportedDeploymentId: /^dpl_[a-z0-9]+$/i.test(env.VERCEL_DEPLOYMENT_ID || "")
      ? env.VERCEL_DEPLOYMENT_ID
      : null,
  };
}
if (require.main === module) console.log(JSON.stringify(releaseInfo(), null, 2));
module.exports = { releaseInfo };
