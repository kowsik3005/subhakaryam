import type { VercelRequest, VercelResponse } from "@vercel/node";
import { json } from "./_lib/http.js";
import { supabaseAdmin } from "./_lib/supabase.js";

export default function handler(_req: VercelRequest, res: VercelResponse) {
  json(res, 200, { ok: true, service: "subhakaryam-customer", database: supabaseAdmin() ? "configured" : "demo", time: new Date().toISOString() });
}
