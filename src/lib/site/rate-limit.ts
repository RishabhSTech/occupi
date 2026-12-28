/** Fixed-window limiter, in memory (best effort per server instance). `allow(key)` is false once `limit` hits were seen in the window. */
export function createRateLimiter(opts: { limit: number; windowMs: number; maxKeys?: number }) {
  const hits = new Map<string, { start: number; count: number }>();
  const maxKeys = opts.maxKeys ?? 10_000;
  return function allow(key: string, now: number = Date.now()): boolean {
    if (hits.size >= maxKeys) {
      for (const [k, v] of hits) if (now - v.start >= opts.windowMs) hits.delete(k);
      if (hits.size >= maxKeys) hits.clear();
    }
    const entry = hits.get(key);
    if (!entry || now - entry.start >= opts.windowMs) {
      hits.set(key, { start: now, count: 1 });
      return true;
    }
    entry.count++;
    return entry.count <= opts.limit;
  };
}
