import type { VercelRequest, VercelResponse } from "@vercel/node";
import { db } from "./_lib/db.js";
import { json } from "./_lib/http.js";

/** GET /api/health — liveness, plus a real round-trip to the database when one is configured. */
export default async function handler(_req: VercelRequest, res: VercelResponse) {
  const pool = db();
  let database = "demo";
  if (pool) {
    try {
      await pool.query("select 1");
      database = "ok";
    } catch (e) {
      console.error("health db check failed", (e as Error).message);
      database = "unreachable";
    }
  }
  json(res, database === "unreachable" ? 503 : 200, { ok: database !== "unreachable", service: "nandan-events", database, time: new Date().toISOString() });
}
