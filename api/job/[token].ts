import type { VercelRequest, VercelResponse } from "@vercel/node";
import { callTokenFn, demoJob } from "../_lib/link.js";
import { clientIp, json, methodGuard, rateLimited } from "../_lib/http.js";

/**
 * GET  /api/job/:token           a vendor's own work on one event
 * POST /api/job/:token {reply}   "yes" or "no"
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ["GET", "POST"])) return;
  res.setHeader("X-Robots-Tag", "noindex");
  const token = String(req.query.token || "");
  if (rateLimited(`job:${clientIp(req)}:${token.slice(0, 16)}`, 40, 60_000)) return json(res, 429, { error: "too_many_requests" });
  let reply = "";
  if (req.method === "POST") {
    const body = typeof req.body === "string" ? safeParse(req.body) : req.body;
    reply = body?.reply === "yes" || body?.reply === "no" ? body.reply : "";
    if (!reply) return json(res, 422, { error: "invalid" });
  }
  if (token === "demo") return json(res, 200, demoJob(reply));
  return reply ? callTokenFn(res, "respond_job", token, reply) : callTokenFn(res, "get_job", token);
}

function safeParse(s: string): { reply?: unknown } | null {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
