// Tiny in-memory rate limiter (per server instance). Good enough to stop one
// browser from flooding the log table; not a security boundary.

const buckets = new Map<string, { count: number; resetAt: number }>();

/** Returns true if `key` is still under `limit` calls in the current window. */
export function allow(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    if (buckets.size > 5000) buckets.clear(); // bound memory
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

/** Best-effort client IP from proxy headers. */
export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "inconnu";
}
