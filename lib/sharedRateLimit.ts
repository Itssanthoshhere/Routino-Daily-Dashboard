import { createHash } from "node:crypto";

const localBuckets = new Map<string, { startedAt: number; count: number }>();
const windowMs = 60_000;
const defaultLimit = 20;
const redisScript = `local count = redis.call('INCR', KEYS[1]);
if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); end;
return count`;

/**
 * Consume one fixed-window account attempt. A configured Redis backend is
 * authoritative; failures throw so callers can fail closed. Without Redis,
 * use a bounded process-local fallback to preserve existing behavior.
 */
export async function consumeAccountRateLimit(
  namespace: string,
  account: string,
  limit = defaultLimit,
): Promise<boolean> {
  const normalizedAccount = account.trim().toLowerCase();
  if (!normalizedAccount || !/^[a-z0-9][a-z0-9:_-]{0,63}$/i.test(namespace))
    throw new Error("Invalid rate-limit identity.");
  if (!Number.isSafeInteger(limit) || limit < 1) throw new Error("Invalid rate limit.");

  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  // Without shared Redis this remains a bounded per-process safeguard, not a
  // global serverless limit. The authenticated link-title endpoint still works.
  if (!url && !token) return consumeLocal(`${namespace}:${normalizedAccount}`, limit);
  if (!url || !token) throw new Error("Shared rate-limit storage is misconfigured.");

  const accountHash = createHash("sha256").update(normalizedAccount).digest("hex");
  const key = `routino:rate:${namespace}:${accountHash}`;
  const response = await fetch(url.replace(/\/$/, ""), {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(["EVAL", redisScript, 1, key, String(windowMs)]),
    cache: "no-store",
    signal: AbortSignal.timeout(2_000),
  });
  if (!response.ok) throw new Error("Shared rate-limit storage is unavailable.");
  const result = (await response.json()) as { result?: unknown; error?: unknown };
  const count = Number(result.result);
  if (result.error || !Number.isSafeInteger(count) || count < 1)
    throw new Error("Shared rate-limit storage returned an invalid response.");
  return count <= limit;
}

function consumeLocal(key: string, limit: number): boolean {
  const now = Date.now();
  for (const [bucketKey, bucket] of Array.from(localBuckets))
    if (now - bucket.startedAt >= windowMs) localBuckets.delete(bucketKey);
  const bucket = localBuckets.get(key);
  if (bucket && bucket.count >= limit) return false;
  if (localBuckets.size >= 256 && !bucket) localBuckets.delete(localBuckets.keys().next().value!);
  localBuckets.set(
    key,
    bucket ? { ...bucket, count: bucket.count + 1 } : { startedAt: now, count: 1 },
  );
  return true;
}
