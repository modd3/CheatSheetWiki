import type { RequestHandler } from 'express';

interface Bucket {
  count: number;
  resetAt: number;
}

export function createRateLimit(options: { limit: number; windowMs: number; message?: string }): RequestHandler {
  const buckets = new Map<string, Bucket>();
  let requestsSinceCleanup = 0;

  return (req, res, next) => {
    if (req.method !== 'POST') {
      next();
      return;
    }

    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }

    if (++requestsSinceCleanup >= 256 || buckets.size > 10_000) {
      requestsSinceCleanup = 0;
      for (const [ip, entry] of buckets) {
        if (entry.resetAt <= now) buckets.delete(ip);
      }
      while (buckets.size > 10_000) {
        const oldest = buckets.keys().next().value;
        if (oldest === undefined) break;
        buckets.delete(oldest);
      }
    }

    if (bucket.count >= options.limit) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))));
      res.status(429).json({
        error: options.message ?? 'Too many guestbook submissions. Please try again later.',
      });
      return;
    }

    bucket.count += 1;
    next();
  };
}
