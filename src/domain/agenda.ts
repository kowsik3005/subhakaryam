import type { Booking, DB, Enquiry } from "./types";

/** One thing on a given day: an event, one of its functions, a task due, or an enquiry's wished-for date. */
export interface AgendaEntry {
  date: string;
  kind: "event" | "function" | "task" | "enquiry";
  title: string;
  sub: string;
  to: string;
  draft?: boolean;
}

const evName = (b: Booking) => b.title || b.customer?.name || b.type || "Event";

/**
 * Everything dated between `from` and `to` (inclusive, YYYY-MM-DD), read straight from the stored
 * records and never written back. Cancelled events are left out; drafts are kept and marked.
 */
export function agenda(db: DB, from: string, to: string): AgendaEntry[] {
  const inRange = (d: string | undefined) => !!d && d >= from && d <= to;
  const out: AgendaEntry[] = [];
  for (const b of Object.values(db.bookings || {})) {
    if (!b || b.status === "cancelled") continue;
    const link = `/event/${b.id}`;
    if (inRange(b.date)) out.push({ date: b.date, kind: "event", title: evName(b), sub: [b.type, b.startTime].filter(Boolean).join(" · "), to: link, draft: b.draft });
    for (const f of b.functions || []) {
      if (inRange(f.date) && f.date !== b.date) out.push({ date: f.date, kind: "function", title: `${f.name || "Function"}: ${evName(b)}`, sub: f.time || b.type, to: link, draft: b.draft });
    }
    if (b.status === "active")
      for (const t of b.tasks || []) if (!t.done && inRange(t.due)) out.push({ date: t.due, kind: "task", title: t.title, sub: evName(b), to: link, draft: b.draft });
  }
  for (const e of Object.values(db.enquiries || {})) {
    if (!e || (e.status !== "new" && e.status !== "contacted") || !inRange(e.eventDate)) continue;
    out.push({ date: e.eventDate, kind: "enquiry", title: `Enquiry: ${e.name}`, sub: e.eventType, to: "/clients?tab=enquiries" });
  }
  const order = { event: 0, function: 1, enquiry: 2, task: 3 } as const;
  return out.sort((a, b) => a.date.localeCompare(b.date) || order[a.kind] - order[b.kind] || a.title.localeCompare(b.title));
}

/** Confirmed or draft events already on the date an enquiry asks for. */
export function enquiryClashes(db: DB, e: Pick<Enquiry, "eventDate">): Booking[] {
  if (!e.eventDate) return [];
  return Object.values(db.bookings || {}).filter(
    (b) => b && b.status !== "cancelled" && (b.date === e.eventDate || (b.functions || []).some((f) => f.date === e.eventDate)),
  );
}

/** Where enquiries come from, and how many of each became bookings. Older ones without a source count as Website. */
export function enquirySources(db: DB, from = "", to = ""): { source: string; total: number; booked: number }[] {
  const m = new Map<string, { total: number; booked: number }>();
  for (const e of Object.values(db.enquiries || {})) {
    if (!e) continue;
    const day = (e.createdAt || "").slice(0, 10);
    if ((from && day < from) || (to && day > to)) continue;
    const s = !e.source || e.source === "website" ? "Website" : e.source;
    const r = m.get(s) || { total: 0, booked: 0 };
    r.total++;
    if (e.status === "converted") r.booked++;
    m.set(s, r);
  }
  return [...m.entries()].map(([source, r]) => ({ source, ...r })).sort((a, b) => b.total - a.total);
}

/** Monday-first grid of 6 weeks covering the month of `ym` (YYYY-MM). */
export function monthGrid(ym: string): string[] {
  const [y, m] = ym.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const start = new Date(first.getTime() - lead * 86_400_000);
  return Array.from({ length: 42 }, (_, i) => new Date(start.getTime() + i * 86_400_000).toISOString().slice(0, 10));
}

export function shiftMonth(ym: string, n: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

/** Report table: enquiries by where they came from, with how many became bookings. */
export function enquiryReport(db: DB, r: { from: string; to: string }): { title: string; head: string[]; money: number[]; rows: (string | number)[][]; total?: (string | number)[]; note?: string } {
  const src = enquirySources(db, r.from, r.to);
  const pct = (b: number, t: number) => (t ? `${Math.round((b / t) * 100)}%` : "—");
  const rows = src.map((x) => [x.source, x.total, x.booked, pct(x.booked, x.total)]);
  const T = src.reduce((s, x) => s + x.total, 0);
  const B = src.reduce((s, x) => s + x.booked, 0);
  return { title: "Enquiries by source", head: ["Source", "Enquiries", "Became bookings", "Conversion"], money: [], rows, total: ["Total", T, B, pct(B, T)], note: "By the date each enquiry came in. Older enquiries saved before sources were tracked count as Website." };
}
