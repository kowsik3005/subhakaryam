import type { VercelRequest, VercelResponse } from "@vercel/node";
import { callTokenFn, demoChat } from "../_lib/link.js";
import { clientIp, json, methodGuard, rateLimited } from "../_lib/http.js";

/**
 * GET  /api/chat/:token[?seen=1]   the messages behind a client's or vendor's private link
 * POST /api/chat/:token {text}     writes one message
 * The database decides which chat a link opens, and refuses closed events and flooding.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ["GET", "POST"])) return;
  res.setHeader("X-Robots-Tag", "noindex");
  const token = String(req.query.token || "");
  // Per link as well as per address: many phones on one mobile network share an address.
  const who = `${clientIp(req)}:${token.slice(0, 16)}`;
  const post = req.method === "POST";
  if (rateLimited(`chat${post ? "w" : "r"}:${who}`, post ? 10 : 60, 60_000)) return json(res, 429, { error: "too_many_requests" });

  let text = "";
  if (post) {
    const body = typeof req.body === "string" ? safeParse(req.body) : req.body;
    text = typeof body?.text === "string" ? body.text.trim() : "";
    if (!text || text.length > 1000) return json(res, 422, { error: "invalid" });
  }
  if (token === "demo") return json(res, 200, demoChat(text));
  return post ? callTokenFn(res, "send_chat", token, text) : callTokenFn(res, "get_chat", token, req.query.seen === "1");
}

function safeParse(s: string): { text?: unknown } | null {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
