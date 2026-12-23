import { payeeOf } from "./finance";
import { isHallItem, itemDate, itemGuests } from "./planning";
import type { Booking, DB, LineItem } from "./types";

/**
 * Every service of every event as one flat list of jobs, so a day with several events, or a
 * vendor working on several of them, can be seen in one place. Read-only: nothing is written back.
 */
export type JobState = "open" | "waiting" | "ready";

export interface Job {
  key: string;
  b: Booking;
  /** Index of the service in the event's own list, so the usual service form can open it. */
  index: number;
  i: LineItem;
  /** Every day this job is on. A whole-event service runs on each day of the event. */
  dates: string[];
  /** Arrival time if set, else when its function (or the event) starts. */
  time: string;
  guests: number;
  place: string;
  /** Vendor or hall id; "" when it is ours or nobody's yet. */
  payeeId: string;
  who: string;
  phone: string;
  state: JobState;
}

const uniq = <T,>(xs: T[]) => [...new Set(xs)];
export const eventName = (b: Booking) => b.title || b.customer?.name || b.type || b.code;
export const isWholeEvent = (b: Booking, i: Pick<LineItem, "fn">) => !b.functions.some((f) => f.name === i.fn);

/** The days a service is needed: its function's date, or every day of the event for a whole-event service. */
export function jobDates(b: Booking, i: LineItem): string[] {
  if (!isWholeEvent(b, i)) return [itemDate(b, i)].filter(Boolean);
  return uniq([b.date, ...b.functions.map((f) => f.date)].filter(Boolean)).sort();
}

/** Every day of an event: its main date and each function's date. */
export const eventDates = (b: Booking): string[] => uniq([b.date, ...b.functions.map((f) => f.date || b.date)].filter(Boolean)).sort();

/**
 * Where a function happens: the hall booked for it, else one booked for the whole event, else a hall
 * booked for another function that same day, else the customer's place.
 */
export function placeOf(db: DB, b: Booking, fn = "Whole event"): string {
  const halls = b.items.filter((i) => isHallItem(i) && i.hallId);
  const date = itemDate(b, { fn });
  const hall = halls.find((i) => i.fn === fn) || halls.find((i) => isWholeEvent(b, i)) || halls.find((i) => itemDate(b, i) === date);
  return (hall && db.halls[hall.hallId!]?.name) || b.venue || b.address || "";
}

const stateOf = (i: LineItem): JobState => {
  const assigned = isHallItem(i) ? !!i.hallId : !!i.vendorId;
  if (!assigned) return "open";
  return i.vendorId === "self" || ["confirmed", "advance", "done", "self"].includes(i.vstatus) ? "ready" : "waiting";
};

/** Jobs of every live event (drafts, finished and cancelled ones left out), earliest first. */
export function allJobs(db: DB): Job[] {
  const out: Job[] = [];
  for (const b of Object.values(db.bookings)) {
    if (b.draft || b.status !== "active") continue;
    b.items.forEach((i, index) => {
      const payee = payeeOf(i);
      const rec = payee?.kind === "hall" ? db.halls[payee.id] : payee ? db.vendors[payee.id] : undefined;
      const fn = b.functions.find((f) => f.name === i.fn);
      out.push({
        key: `${b.id}:${index}`, b, index, i,
        dates: jobDates(b, i),
        time: i.arrive || (fn ? fn.time : b.startTime) || "",
        guests: itemGuests(b, i),
        place: placeOf(db, b, i.fn),
        payeeId: payee?.id || "",
        who: i.vendorId === "self" ? "Our team" : payee ? rec?.name || "Unknown" : "",
        phone: rec?.phone || "",
        state: stateOf(i),
      });
    });
  }
  return out.sort((x, y) => (x.dates[0] || "9").localeCompare(y.dates[0] || "9") || (x.time || "99").localeCompare(y.time || "99"));
}

/* ---------- Clashes ---------- */

export interface Clash {
  key: string;
  date: string;
  vendorId: string;
  name: string;
  jobs: Job[];
}

export const clashKey = (vendorId: string, date: string) => `${vendorId}|${date}`;

/**
 * Vendors on two or more different events the same day, from `from` onwards. It stays listed until
 * someone marks that the vendor can handle all of them; adding one more event lists it again.
 */
export function vendorClashes(jobs: Job[], from = ""): Clash[] {
  const by = new Map<string, Clash>();
  for (const j of jobs) {
    if (!j.payeeId || isHallItem(j.i)) continue;
    for (const date of j.dates) {
      if (date < from) continue;
      const key = clashKey(j.payeeId, date);
      const c = by.get(key) || { key, date, vendorId: j.payeeId, name: j.who, jobs: [] };
      c.jobs.push(j);
      by.set(key, c);
    }
  }
  return [...by.values()]
    .filter((c) => new Set(c.jobs.map((j) => j.b.id)).size > 1 && !c.jobs.every((j) => j.i.clashOk?.includes(c.key)))
    .sort((x, y) => x.date.localeCompare(y.date) || x.name.localeCompare(y.name));
}

/** Other events (drafts included) that already use this vendor on any of these days. */
export function vendorBusyOn(db: DB, vendorId: string, dates: string[], exceptBooking = ""): Booking[] {
  if (!vendorId || vendorId === "self" || !dates.length) return [];
  return Object.values(db.bookings).filter((o) => o.id !== exceptBooking && o.status === "active" && o.items.some((i) => i.vendorId === vendorId && jobDates(o, i).some((d) => dates.includes(d))));
}

/* ---------- One day ---------- */

export interface DayEvent {
  b: Booking;
  functions: { name: string; time: string; guests: number; place: string }[];
  jobs: Job[];
}

/** Everything happening on one date, event by event in starting order. */
export function dayEvents(db: DB, jobs: Job[], date: string): DayEvent[] {
  const start = (e: DayEvent) => e.functions.map((f) => f.time).filter(Boolean).sort()[0] || e.b.startTime || "99";
  return Object.values(db.bookings)
    .filter((b) => !b.draft && b.status === "active" && eventDates(b).includes(date))
    .map((b) => ({
      b,
      functions: b.functions
        .filter((f) => (f.date || b.date) === date)
        .map((f) => ({ name: f.name, time: f.time, guests: f.guests || b.guests, place: placeOf(db, b, f.name) }))
        .sort((x, y) => (x.time || "99").localeCompare(y.time || "99")),
      jobs: jobs.filter((j) => j.b.id === b.id && j.dates.includes(date)).sort((x, y) => (x.time || "99").localeCompare(y.time || "99")),
    }))
    .sort((x, y) => start(x).localeCompare(start(y)));
}

export interface JobGroup {
  key: string;
  name: string;
  phone: string;
  jobs: Job[];
  events: number;
}

/** The same jobs grouped by who does them ("who") or by our own person in charge ("lead"). Unassigned come first. */
export function groupJobs(jobs: Job[], by: "who" | "lead"): JobGroup[] {
  const m = new Map<string, JobGroup>();
  for (const j of jobs) {
    const lead = (j.i.lead || "").trim();
    const key = by === "lead" ? lead.toLowerCase() : j.payeeId || (j.i.vendorId === "self" ? "self" : "");
    const name = by === "lead" ? lead || "Nobody in charge yet" : j.who || "Not assigned yet";
    const g = m.get(key) || { key, name, phone: by === "who" ? j.phone : "", jobs: [], events: 0 };
    g.jobs.push(j);
    m.set(key, g);
  }
  const out = [...m.values()];
  for (const g of out) {
    g.jobs.sort((x, y) => (x.time || "99").localeCompare(y.time || "99"));
    g.events = new Set(g.jobs.map((j) => j.b.id)).size;
  }
  return out.sort((x, y) => Number(!!x.key) - Number(!!y.key) || x.name.localeCompare(y.name));
}

/**
 * One WhatsApp message with all of a vendor's jobs for a day, across events. No money in it, and the
 * customer appears by name only, so it is safe for the vendor to pass on to their own workers.
 */
export function jobSheetText(name: string, dateLabel: string, jobs: Job[], business: string): string {
  const lines = jobs.map((j, k) =>
    [
      `${k + 1}. ${j.time ? `${j.time} - ` : ""}${j.i.name}`,
      `   For: ${eventName(j.b)}${isWholeEvent(j.b, j.i) ? "" : ` (${j.i.fn})`}`,
      `   Place: ${j.place || "to be confirmed"}`,
      j.guests ? `   Guests: about ${j.guests}` : "",
      j.i.lead ? `   Our person: ${j.i.lead}` : "",
    ].filter(Boolean).join("\n"),
  );
  return `Namaskaram ${name} garu. Your work with ${business} on ${dateLabel}:\n\n${lines.join("\n\n")}\n\nPlease confirm.`;
}
