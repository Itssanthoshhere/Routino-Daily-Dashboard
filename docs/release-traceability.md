# Release traceability

Run `npm run release:info` from the repository root to print the current
release marker and Git commit. If Vercel system variables are available, the
command also reports the deployment ID and commit supplied by that environment.
Missing or invalid values appear as null.

This command makes no network requests and does not inspect credentials.
Environment metadata is a hint. Confirm the actual production alias and
deployment in the Vercel dashboard before declaring a release deployed.
The release marker is a product note and can be shared by multiple commits.
