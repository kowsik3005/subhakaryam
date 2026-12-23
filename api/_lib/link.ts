import type { VercelResponse } from "@vercel/node";
import type { ChatView, JobView } from "../../src/lib/chat.js";
import { db } from "./db.js";
import { json } from "./http.js";

const CALLS = {
  get_chat: "select public.get_chat($1, $2) as v",
  send_chat: "select public.send_chat($1, $2) as v",
  get_job: "select public.get_job($1) as v",
  respond_job: "select public.respond_job($1, $2) as v",
} as const;
const HTTP: Record<string, number> = { ok: 200, invalid: 404, bad_message: 422, bad_reply: 422, slow_down: 429 };

/** Runs one of the token-checked database functions and answers with what it returned. */
export async function callTokenFn(res: VercelResponse, fn: keyof typeof CALLS, token: string, ...args: unknown[]) {
  const pool = db();
  if (!pool || !/^[a-f0-9]{24,128}$/i.test(token)) return json(res, 404, { status: "invalid" });
  try {
    const v = (await pool.query(CALLS[fn], [token, ...args])).rows[0]?.v as { status: string };
    return json(res, HTTP[v.status] ?? 200, v);
  } catch (err) {
    // The database has not been updated for chat yet: the page then leaves the chat out.
    if ((err as { code?: string }).code === "42883") return json(res, 404, { status: "off" });
    console.error(`${fn} failed`, (err as Error).message);
    return json(res, 502, { error: "lookup_failed" });
  }
}

const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
const day = (d: number) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);

/** Samples for the link "demo". Nothing is stored. */
export function demoChat(text: string): ChatView {
  return {
    status: "ok",
    messages: [
      { id: "1", mine: true, text: "Can we add a flower swing for Haldi?", at: ago(190), seen: true },
      { id: "2", mine: false, text: "Yes, we can. We will send you two designs this evening.", at: ago(170), seen: true },
      ...(text ? [{ id: "3", mine: true, text, at: ago(0), seen: false }] : []),
    ],
  };
}

export function demoJob(reply: string): JobView {
  return {
    status: "ok",
    business: { name: process.env.VITE_BUSINESS_NAME || "Nandan Events", phone: process.env.VITE_WHATSAPP || "916301727020" },
    vendor: "Sample Decorator",
    event: { type: "Wedding", client: "Sample family", guests: 600 },
    jobs: [
      { name: "Haldi decoration", details: "Yellow drapes, marigold strings, floor seating", qty: 1, fn: "Haldi", days: [day(43)], time: "07:00", arrive: true, guests: 60, lead: "Team lead", place: "Client's home, sample street" },
      { name: "Stage decoration", details: "Marigold and jasmine, gold drapes", qty: 1, fn: "Reception", days: [day(45)], time: "14:00", arrive: true, guests: 600, lead: "Team lead", place: "Sample Kalyana Mandapam A" },
    ],
    agreed: 53000,
    paid: 15000,
    reply: reply as JobView["reply"],
    changed: false,
  };
}
