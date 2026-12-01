import type { VercelRequest, VercelResponse } from "@vercel/node";
import type { TrackingView } from "../../src/domain/types.js";
import { demoTracking } from "../_lib/demo.js";
import { clientIp, json, methodGuard, rateLimited } from "../_lib/http.js";
import { db } from "../_lib/db.js";

/**
 * GET /api/track/:token
 * Returns the customer-safe view of one booking. The database function get_tracking
 * decides what is visible (no costs, margins, vendor phones or internal notes).
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ["GET"])) return;
  res.setHeader("X-Robots-Tag", "noindex");
  if (rateLimited(`trk:${clientIp(req)}`, 60, 60_000)) return json(res, 429, { error: "too_many_requests" });

  const token = String(req.query.token || "");
  if (token === "demo") return json(res, 200, demoTracking(), "public, max-age=60");
  if (!/^[a-f0-9]{24,128}$/i.test(token)) return json(res, 404, { status: "invalid" });

  const pool = db();
  if (!pool) return json(res, 404, { status: "invalid" });

  let data: unknown;
  try {
    data = (await pool.query("select public.get_tracking($1) as v", [token])).rows[0]?.v;
  } catch (err) {
    console.error("get_tracking failed", (err as Error).message);
    return json(res, 502, { error: "lookup_failed" });
  }
  const view = data as TrackingView;
  if (view.status === "invalid") return json(res, 404, view);
  // Short private cache: customers refresh often, data changes rarely.
  return json(res, 200, view, "private, max-age=15");
}
