import type { VercelRequest, VercelResponse } from "@vercel/node";
import { enquirySchema, storedNeeds } from "../src/lib/enquiry.js";
import { clientIp, json, methodGuard, rateLimited } from "./_lib/http.js";
import { db } from "./_lib/db.js";

/**
 * POST /api/enquiries
 * Validates a website enquiry and stores it for the team. The browser never holds database
 * credentials: this function connects as `nandan_api`, a login that can only call
 * submit_enquiry() and get_tracking().
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ["POST"])) return;
  if (rateLimited(`enq:${clientIp(req)}`, 5, 10 * 60_000)) return json(res, 429, { error: "too_many_requests" });

  const body = typeof req.body === "string" ? safeParse(req.body) : req.body;
  const parsed = enquirySchema.safeParse(body ?? {});
  if (!parsed.success) return json(res, 422, { error: "invalid", issues: parsed.error.flatten().fieldErrors });

  const e = parsed.data;
  if (e.website) return json(res, 201, { ok: true, stored: false }); // honeypot: pretend success

  const pool = db();
  if (!pool) return json(res, 201, { ok: true, stored: false, mode: "demo" });

  let id: string;
  try {
    // submit_enquiry is the only write the website's database login is allowed to make.
    const r = await pool.query<{ id: string }>(
      "select public.submit_enquiry($1, $2, $3, $4::date, $5, $6, $7) as id",
      [e.name, e.phone, e.eventType, e.eventDate, e.guests, e.area, storedNeeds(e)],
    );
    id = r.rows[0].id;
  } catch (err) {
    console.error("enquiry insert failed", (err as Error).message);
    return json(res, 502, { error: "storage_failed" });
  }
  return json(res, 201, { ok: true, stored: true, id });
}

function safeParse(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
