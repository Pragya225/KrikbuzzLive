// Sliding window limit per logged-in user. Use after requireAuth.
// Counts are kept in memory, so each server instance has its own.
export function rateLimit({ limit, windowMs }) {
  const hits = new Map(); // userId -> timestamps inside the window

  // forget users who have been quiet, so the map does not keep growing
  setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, times] of hits) {
      if (times.at(-1) <= cutoff) hits.delete(key);
    }
  }, windowMs).unref();

  return (req, res, next) => {
    const now = Date.now();
    const recent = (hits.get(req.user.id) ?? []).filter(
      (t) => now - t < windowMs,
    );

    if (recent.length >= limit) {
      const retryAfter = Math.ceil((recent[0] + windowMs - now) / 1000);
      res.set("Retry-After", String(retryAfter));
      return res
        .status(429)
        .json({ error: `Too many messages. Try again in ${retryAfter}s` });
    }

    recent.push(now);
    hits.set(req.user.id, recent);
    next();
  };
}
