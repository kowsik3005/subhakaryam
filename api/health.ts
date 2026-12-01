import type { VercelRequest, VercelResponse } from "@vercel/node";

/** GET /api/health — uptime probe for monitoring. */
export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ ok: true, service: "nandan-events-desk", database: process.env.VITE_SUPABASE_URL ? "configured" : "demo", time: new Date().toISOString() });
}
