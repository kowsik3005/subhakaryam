import { addDays, today } from "./format";
import type { Booking, HoldState, LineItem, RunRow, Task } from "./types";

/** Standard checklist, dated back from the event day. "hall" applies only with a hall; a category applies only when booked. */
const TASK_TEMPLATE: [number, string, string][] = [
  [-60, "Hall confirmed in writing by the hall manager", "hall"],
  [-45, "Every service has a person assigned", ""],
  [-30, "Vendor advances paid and agreements signed", ""],
  [-30, "Decoration design approved by customer", "Decoration"],
  [-21, "Second instalment collected", ""],
  [-14, "Menu and plate count final with caterer", "Catering"],
  [-14, "Guest count confirmed", ""],
  [-10, "Makeup artist confirmed, trial if needed", "Makeup"],
  [-7, "Every vendor and backup confirmed", ""],
  [-7, "Day plan shared with family and vendors", ""],
  [-3, "Balance payment collected", ""],
  [-3, "Venue check: power, water, parking", ""],
  [-1, "Call every vendor for arrival time", ""],
  [-1, "Emergency kit packed", ""],
  [1, "All vendors settled", ""],
  [2, "Final bill and feedback form sent", ""],
];

export function standardTasks(b: Pick<Booking, "date" | "hallId" | "items">): Task[] {
  const cats = new Set((b.items || []).map((i) => i.cat));
  const now = today();
  return TASK_TEMPLATE.filter(([, , c]) => (c === "hall" ? !!b.hallId || cats.has("Hall") : c ? cats.has(c) : true)).map(([d, title]) => {
    let due = addDays(b.date, d);
    if (d < 0 && due < now) due = now;
    return { title, due, done: false, customer: !/vendor|advances paid|Emergency/i.test(title) };
  });
}

/** Builds a minute-by-minute plan for the day from the booked services and the first timed function. */
export function standardRunsheet(b: Pick<Booking, "date" | "functions" | "items">, vendorName: (id: string) => string | undefined): RunRow[] {
  const fd = (b.functions || []).filter((f) => f.time && (!f.date || f.date === b.date)).sort((x, y) => x.time.localeCompare(y.time));
  const [h, m] = (fd[0]?.time || "18:00").split(":").map(Number);
  const at = (n: number) => {
    const t = (((h * 60 + m + n) % 1440) + 1440) % 1440;
    return String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0");
  };
  const it = b.items || [];
  const who = (c: string) => {
    const i = it.find((x) => x.cat === c);
    return i ? (i.vstatus === "self" ? "Our team" : vendorName(i.vendorId) || c) : "";
  };
  const has = (c: string) => it.some((x) => x.cat === c);
  const r: RunRow[] = [];
  const add = (n: number, what: string, w: string) => r.push({ time: at(n), what, who: w });
  add(-300, "Our coordinator reaches venue; power and access check", "Our coordinator");
  if (has("Tent, sound and lights")) add(-270, "Tent, seating and lights setup", who("Tent, sound and lights"));
  if (has("Decoration")) add(-240, "Decoration setup", who("Decoration"));
  if (has("Catering")) add(-180, "Caterer arrives; counters set", who("Catering"));
  if (has("Makeup")) add(-150, "Makeup starts", who("Makeup"));
  if (has("Tent, sound and lights")) add(-90, "Sound check", who("Tent, sound and lights"));
  add(-60, "Final check: stage, seating, water, restrooms", "Our coordinator");
  if (has("Photo and video")) add(-45, "Photographer briefed on key moments", who("Photo and video"));
  add(0, "Guests arrive", "Family");
  fd.forEach((f) => r.push({ time: f.time, what: `${f.name} begins`, who: "Family" }));
  if (has("Entertainment")) add(30, "Anchor and games", who("Entertainment"));
  if (has("Catering")) add(90, "Food service", who("Catering"));
  add(210, "Function closes", "");
  add(225, "Teardown and venue handover", "Our coordinator");
  return r.sort((x, y) => x.time.localeCompare(y.time));
}

/** NE-YYMM-NNN, numbered within the month. */
export function nextBookingCode(existing: string[], on: string = today()): string {
  const ym = on.slice(2, 7).replace("-", "");
  const prefix = `NE-${ym}-`;
  const max = existing.filter((c) => c.startsWith(prefix)).reduce((m, c) => Math.max(m, Number(c.slice(prefix.length)) || 0), 0);
  return prefix + String(max + 1).padStart(3, "0");
}

export function newTrackToken(): string {
  const a = new Uint8Array(18);
  crypto.getRandomValues(a);
  return Array.from(a, (x) => x.toString(16).padStart(2, "0")).join("");
}

export const newId = (): string => crypto.randomUUID();

/** Hall lines are services in the "Hall" category. */
export const isHallItem = (i: Pick<LineItem, "cat">) => i.cat === "Hall";

/** The date a service happens: its function's date, else the event's main date. */
export function itemDate(b: Pick<Booking, "date" | "functions">, i: Pick<LineItem, "fn">): string {
  return b.functions.find((f) => f.name === i.fn)?.date || b.date;
}

/** Guests at the function a service belongs to, else the event's guest count. */
export function itemGuests(b: Pick<Booking, "guests" | "functions">, i: Pick<LineItem, "fn">): number {
  return b.functions.find((f) => f.name === i.fn)?.guests || b.guests || 0;
}

export interface DesiredHold {
  hallId: string;
  date: string;
  state: HoldState;
}

/**
 * The hall calendar entries this booking should own: one per hall per date, from its hall
 * services. "Held" until the hall manager confirms, then "booked". Cancelled bookings hold nothing.
 */
export function desiredHolds(b: Booking): DesiredHold[] {
  if (b.status === "cancelled") return [];
  const out = new Map<string, DesiredHold>();
  const add = (hallId: string, date: string, booked: boolean) => {
    if (!hallId || !date) return;
    const k = `${hallId}_${date}`;
    const prev = out.get(k);
    out.set(k, { hallId, date, state: booked || prev?.state === "booked" ? "booked" : "held" });
  };
  for (const i of b.items) if (isHallItem(i) && i.hallId) add(i.hallId, itemDate(b, i), ["confirmed", "advance", "done"].includes(i.vstatus));
  return [...out.values()];
}

/** Parses "₹1,20,000 per day" style rent text into a number, or 0. */
export const rentNumber = (rent: string) => Number(String(rent || "").replace(/[^\d.]/g, "").split(".")[0]) || 0;
