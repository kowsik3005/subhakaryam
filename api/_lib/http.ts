import type { VercelRequest, VercelResponse } from "@vercel/node";

export function json(res: VercelResponse, status: number, body: unknown, cache = "no-store") {
  res.setHeader("Cache-Control", cache);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.status(status).send(JSON.stringify(body));
}

export function methodGuard(req: VercelRequest, res: VercelResponse, allowed: string[]): boolean {
  if (allowed.includes(req.method || "")) return true;
  res.setHeader("Allow", allowed.join(", "));
  json(res, 405, { error: "method_not_allowed" });
  return false;
}

export function clientIp(req: VercelRequest): string {
  const f = req.headers["x-forwarded-for"];
  return (Array.isArray(f) ? f[0] : f || "").split(",")[0].trim() || "unknown";
}

/**
 * Fixed-window limiter held in the function instance's memory. It blunts bursts from one
 * client; for a hard global limit, back it with a shared store such as Vercel KV / Upstash.
 */
const hits = new Map<string, { n: number; reset: number }>();
export function rateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
    return false;
  }
  h.n += 1;
  return h.n > limit;
}
