import type { VercelRequest, VercelResponse } from "@vercel/node";
import { enquirySchema } from "../src/lib/enquiry.js";
import { clientIp, json, methodGuard, rateLimited } from "./_lib/http.js";
import { supabaseAdmin } from "./_lib/supabase.js";

/**
 * POST /api/enquiries
 * Validates a website enquiry and stores it for the team. The browser never holds database
 * credentials: only this function, with the service role key, can insert enquiries.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!methodGuard(req, res, ["POST"])) return;
  if (rateLimited(`enq:${clientIp(req)}`, 5, 10 * 60_000)) return json(res, 429, { error: "too_many_requests" });

  const body = typeof req.body === "string" ? safeParse(req.body) : req.body;
  const parsed = enquirySchema.safeParse(body ?? {});
  if (!parsed.success) return json(res, 422, { error: "invalid", issues: parsed.error.flatten().fieldErrors });

  const e = parsed.data;
  if (e.website) return json(res, 201, { ok: true, stored: false }); // honeypot: pretend success

  const db = supabaseAdmin();
  if (!db) return json(res, 201, { ok: true, stored: false, mode: "demo" });

  const { data, error } = await db
    .from("enquiries")
    .insert({ name: e.name, phone: e.phone, event_type: e.eventType, event_date: e.eventDate, guests: e.guests, area: e.area, needs: e.needs })
    .select("id")
    .single();
  if (error) {
    console.error("enquiry insert failed", error.message);
    return json(res, 502, { error: "storage_failed" });
  }
  return json(res, 201, { ok: true, stored: true, id: data.id });
}

function safeParse(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
