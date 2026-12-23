/**
 * Cross-event views of the same records the event workspace uses: per-client and per-vendor
 * accounts, receivables, payables, the transaction ledger and report tables. Everything is
 * derived from financeOf, so these pages always agree with the event workspace and Overview.
 */
import { KIND_LABEL } from "./constants";
import { financeOf, payeeOf, type EventFinance, type VendorAccount } from "./finance";
import { rupees, today } from "./format";
import { lineTotal, scheduleStatus } from "./money";
import type { Booking, Client, DB, ISODate } from "./types";

const P = (x: number) => Math.round((Number(x) || 0) * 100);
const R = (p: number) => p / 100;
const sum = <T,>(rows: T[], f: (r: T) => number) => R(rows.reduce((s, r) => s + P(f(r)), 0));

/* ---------- Periods ---------- */

export type PeriodKey = "all" | "thisMonth" | "lastMonth" | "thisQuarter" | "thisYear" | "lastYear" | "fy" | "custom";
export const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "thisMonth", label: "This month" },
  { key: "lastMonth", label: "Last month" },
  { key: "thisQuarter", label: "This quarter" },
  { key: "fy", label: "This financial year" },
  { key: "thisYear", label: "This year" },
  { key: "lastYear", label: "Last year" },
  { key: "all", label: "All time" },
  { key: "custom", label: "Custom" },
];

export interface Range {
  from: ISODate | "";
  to: ISODate | "";
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Inclusive date range for a period, relative to `on`. "all" is open on both ends. */
export function periodRange(key: PeriodKey, custom: Range = { from: "", to: "" }, on: ISODate = today()): Range {
  const [y, m] = on.split("-").map(Number);
  const mk = (a: Date, b: Date): Range => ({ from: iso(a), to: iso(b) });
  switch (key) {
    case "thisMonth":
      return mk(new Date(y, m - 1, 1), new Date(y, m, 0));
    case "lastMonth":
      return mk(new Date(y, m - 2, 1), new Date(y, m - 1, 0));
    case "thisQuarter": {
      const q = Math.floor((m - 1) / 3) * 3;
      return mk(new Date(y, q, 1), new Date(y, q + 3, 0));
    }
    case "thisYear":
      return mk(new Date(y, 0, 1), new Date(y, 11, 31));
    case "lastYear":
      return mk(new Date(y - 1, 0, 1), new Date(y - 1, 11, 31));
    case "fy": {
      // Indian financial year: 1 April to 31 March.
      const start = m >= 4 ? y : y - 1;
      return mk(new Date(start, 3, 1), new Date(start + 1, 2, 31));
    }
    case "custom":
      return custom;
    default:
      return { from: "", to: "" };
  }
}

export const inRange = (d: string | undefined, r: Range) => (!r.from || (!!d && d >= r.from)) && (!r.to || (!!d && d <= r.to));

/* ---------- Transactions (cash that actually moved) ---------- */

export interface Tx {
  id: string;
  /** Which record it is, so the UI can open the right form. */
  src: "payment" | "vpayment" | "expense";
  date: string;
  at: string;
  dir: "in" | "out";
  amount: number;
  title: string;
  sub: string;
  bookingId: string;
  mode: string;
  /** Client name, vendor name or payee, for search. */
  party: string;
}

/** Every rupee that moved: client payments and refunds, vendor payments, paid expenses. Drafts excluded. */
export function transactions(db: DB): Tx[] {
  const ev = (id: string) => db.bookings[id];
  const evName = (id: string) => (ev(id) ? `${ev(id).customer.name} · ${ev(id).type}` : "General");
  const rows: Tx[] = [];
  for (const p of Object.values(db.payments)) {
    if (ev(p.bookingId)?.draft) continue;
    const refund = p.kind === "refund";
    const who = ev(p.bookingId)?.customer.name || "client";
    rows.push({ id: p.id, src: "payment", date: p.date, at: p.at, dir: refund ? "out" : "in", amount: p.amount, title: refund ? `Refund to ${who}` : `${KIND_LABEL[p.kind] || "Payment"} from ${who}`, sub: `${ev(p.bookingId)?.type || "Event"}${p.receiptNo ? ` · ${p.receiptNo}` : ""}`, bookingId: p.bookingId, mode: p.mode, party: who });
  }
  for (const p of Object.values(db.vpayments)) {
    if (ev(p.bookingId)?.draft) continue;
    const who = (p.hallId ? db.halls[p.hallId]?.name : db.vendors[p.vendorId]?.name) || "vendor";
    const back = p.kind === "refund";
    rows.push({ id: p.id, src: "vpayment", date: p.date, at: p.at, dir: back ? "in" : "out", amount: p.amount, title: back ? `Refund from ${who}` : `Paid ${who}`, sub: evName(p.bookingId), bookingId: p.bookingId, mode: p.mode, party: who });
  }
  for (const e of Object.values(db.expenses)) {
    if (e.status !== "paid" || (e.bookingId && ev(e.bookingId)?.draft)) continue;
    rows.push({ id: e.id, src: "expense", date: e.date, at: e.at, dir: "out", amount: e.amount, title: e.title || e.category, sub: `${e.category} · ${evName(e.bookingId)}`, bookingId: e.bookingId, mode: e.mode, party: e.paidTo });
  }
  return rows.sort((a, b) => b.date.localeCompare(a.date) || (b.at || "").localeCompare(a.at || ""));
}

export const txTotals = (rows: Tx[]) => {
  const inn = sum(rows.filter((r) => r.dir === "in"), (r) => r.amount);
  const out = sum(rows.filter((r) => r.dir === "out"), (r) => r.amount);
  return { inn, out, net: R(P(inn) - P(out)) };
};

/* ---------- Events with their finance ---------- */

export interface EventRow {
  b: Booking;
  f: EventFinance;
}
/** Confirmed (non-draft) events with finance, optionally limited to an event-date range. */
export function eventRows(db: DB, r: Range = { from: "", to: "" }, keep: (b: Booking) => boolean = () => true): EventRow[] {
  return Object.values(db.bookings)
    .filter((b) => !b.draft && keep(b) && (!r.from && !r.to ? true : inRange(b.date, r)))
    .map((b) => ({ b, f: financeOf(db, b) }))
    .sort((x, y) => (x.b.date || "9").localeCompare(y.b.date || "9"));
}

/* ---------- Clients ---------- */

export interface ClientAccount {
  client: Client;
  events: EventRow[];
  contract: number;
  received: number;
  outstanding: number;
  lastDate: string;
  nextDate: string;
}

/** Bookings that belong to a client: linked by id, or (older records) same phone digits. */
export function clientBookings(db: DB, c: Client): Booking[] {
  const digits = c.phone.replace(/\D/g, "").slice(-10);
  return Object.values(db.bookings).filter((b) => b.clientId === c.id || (!b.clientId && digits.length >= 6 && (b.customer.phone || "").replace(/\D/g, "").slice(-10) === digits));
}

export function clientAccount(db: DB, c: Client, on: ISODate = today()): ClientAccount {
  const events = clientBookings(db, c)
    .map((b) => ({ b, f: financeOf(db, b) }))
    .sort((x, y) => (y.b.date || "").localeCompare(x.b.date || ""));
  const live = events.filter((e) => !e.b.draft);
  const dates = live.map((e) => e.b.date).filter(Boolean) as string[];
  return {
    client: c,
    events,
    contract: sum(live, (e) => e.f.contract),
    received: sum(live, (e) => e.f.received),
    outstanding: sum(live, (e) => Math.max(0, e.f.clientBalance)),
    lastDate: dates.filter((d) => d < on).sort().pop() || "",
    nextDate: dates.filter((d) => d >= on).sort()[0] || "",
  };
}

/* ---------- Vendors and halls ---------- */

export interface PayeeEvent {
  b: Booking;
  acc: VendorAccount;
}
export interface PayeeAccount {
  id: string;
  kind: "vendor" | "hall";
  events: PayeeEvent[];
  agreed: number;
  paid: number;
  balance: number;
  overpaid: number;
  upcoming: number;
}

/** Everything a vendor (or hall) is booked for and paid, across all confirmed events. */
export function payeeAccount(db: DB, id: string, kind: "vendor" | "hall", on: ISODate = today()): PayeeAccount {
  const events: PayeeEvent[] = [];
  for (const b of Object.values(db.bookings)) {
    if (b.draft) continue;
    const acc = financeOf(db, b).vendors.find((v) => v.payeeId === id && v.kind === kind);
    if (acc) events.push({ b, acc });
  }
  events.sort((x, y) => (y.b.date || "").localeCompare(x.b.date || ""));
  return {
    id,
    kind,
    events,
    agreed: sum(events, (e) => e.acc.agreed),
    paid: sum(events, (e) => e.acc.paid),
    balance: sum(events, (e) => e.acc.balance),
    overpaid: sum(events, (e) => e.acc.overpaid),
    upcoming: events.filter((e) => e.b.status !== "cancelled" && !!e.b.date && e.b.date >= on).length,
  };
}

/* ---------- Receivables and payables ---------- */

export interface Receivable {
  b: Booking;
  f: EventFinance;
  due: number;
  /** Instalment amount already past its due date and not covered. */
  overdue: number;
  nextDue: string;
}

export function receivables(db: DB, on: ISODate = today()): Receivable[] {
  return eventRows(db)
    .filter(({ b, f }) => b.status !== "cancelled" && f.clientBalance > 0)
    .map(({ b, f }) => {
      const st = scheduleStatus(b.schedule, f.received, on);
      const open = st.filter((s) => s.st !== "paid");
      // Anything scheduled before today and not yet covered by what came in.
      const overdue = sum(st.filter((s) => s.st !== "paid" && !!s.due && s.due < on), (s) => s.amt - s.got);
      return { b, f, due: f.clientBalance, overdue: Math.min(overdue, f.clientBalance), nextDue: open.map((s) => s.due).filter(Boolean).sort()[0] || b.date || "" };
    })
    .sort((x, y) => y.overdue - x.overdue || (x.nextDue || "9").localeCompare(y.nextDue || "9"));
}

export interface Payable {
  key: string;
  type: "vendor" | "hall" | "expense";
  /** Vendor id, hall id or expense id. */
  id: string;
  name: string;
  b?: Booking;
  services: string;
  amount: number;
  /** Event date, or the expense's date. */
  date: string;
  /** When it must be paid: the date promised on the service, else `date`. */
  due: string;
}

export function payables(db: DB): Payable[] {
  const rows: Payable[] = [];
  for (const { b, f } of eventRows(db)) {
    for (const v of f.vendors) {
      if (v.balance <= 0) continue;
      const name = (v.kind === "hall" ? db.halls[v.payeeId]?.name : db.vendors[v.payeeId]?.name) || "Unknown";
      rows.push({ key: `${b.id}:${v.kind}:${v.payeeId}`, type: v.kind, id: v.payeeId, name, b, services: v.services.join(", "), amount: v.balance, date: b.date, due: promised(b, v.payeeId, v.kind) || b.date });
    }
  }
  for (const e of Object.values(db.expenses)) {
    if (e.status !== "unpaid" || (e.bookingId && db.bookings[e.bookingId]?.draft)) continue;
    rows.push({ key: `exp:${e.id}`, type: "expense", id: e.id, name: e.paidTo || e.title || e.category, b: e.bookingId ? db.bookings[e.bookingId] : undefined, services: `${e.title || e.category} (${e.category})`, amount: e.amount, date: e.date, due: e.date });
  }
  return rows.sort((a, b) => (a.due || "9").localeCompare(b.due || "9"));
}

/** Earliest payment date promised to this vendor or hall on this event, or "". */
const promised = (b: Booking, id: string, kind: "vendor" | "hall"): string =>
  b.items
    .filter((i) => i.payBy && payeeOf(i)?.id === id && payeeOf(i)?.kind === kind)
    .map((i) => i.payBy as string)
    .sort()[0] || "";

export interface PayeeDues {
  key: string;
  type: Payable["type"];
  id: string;
  name: string;
  rows: Payable[];
  amount: number;
  /** Part of `amount` whose due date has passed. */
  overdue: number;
  nextDue: string;
}

/** Unpaid bills gathered per vendor or hall, most urgent first. Each unpaid expense stays on its own. */
export function duesByPayee(rows: Payable[], on: ISODate = today()): PayeeDues[] {
  const m = new Map<string, Payable[]>();
  for (const r of rows) {
    const k = `${r.type}:${r.id}`;
    m.set(k, [...(m.get(k) || []), r]);
  }
  return [...m.entries()]
    .map(([key, rs]) => ({
      key,
      type: rs[0].type,
      id: rs[0].id,
      name: rs[0].name,
      rows: rs,
      amount: sum(rs, (r) => r.amount),
      overdue: sum(rs.filter((r) => !!r.due && r.due < on), (r) => r.amount),
      nextDue: rs.map((r) => r.due).filter(Boolean).sort()[0] || "",
    }))
    .sort((a, b) => (a.nextDue || "9").localeCompare(b.nextDue || "9") || b.amount - a.amount);
}

/** Shares one payment over several bills, earliest due first, never more than each bill. `left` is what no bill needs. */
export function spreadPayment(rows: Payable[], amount: number): { parts: { row: Payable; amount: number }[]; left: number } {
  let left = Math.max(0, P(amount));
  const parts: { row: Payable; amount: number }[] = [];
  for (const row of [...rows].sort((a, b) => (a.due || "9").localeCompare(b.due || "9"))) {
    const take = Math.min(left, P(row.amount));
    if (take > 0) parts.push({ row, amount: R(take) });
    left -= take;
  }
  return { parts, left: R(left) };
}

/* ---------- Reports ---------- */

export interface ReportTable {
  title: string;
  head: string[];
  /** Columns holding money (right-aligned, formatted). */
  money: number[];
  rows: (string | number)[][];
  total?: (string | number)[];
  note?: string;
}

export function eventReport(db: DB, r: Range): ReportTable {
  const rows = eventRows(db, r);
  return {
    title: "Event-wise profit",
    head: ["Date", "Event", "Client", "Status", "Contract", "Received", "Balance", "Expected cost", "Expected profit", "Actual profit"],
    money: [4, 5, 6, 7, 8, 9],
    rows: rows.map(({ b, f }) => [b.date, `${b.type}${b.title ? ` – ${b.title}` : ""}`, b.customer.name, b.status === "cancelled" ? "Cancelled" : f.realized ? "Done" : "Upcoming", f.contract, f.received, Math.max(0, f.clientBalance), f.expectedCost, f.expectedProfit, f.realized ? f.actualProfit : ""]),
    total: ["", `${rows.length} events`, "", "", sum(rows, (x) => x.f.contract), sum(rows, (x) => x.f.received), sum(rows, (x) => Math.max(0, x.f.clientBalance)), sum(rows, (x) => x.f.expectedCost), sum(rows, (x) => x.f.expectedProfit), rows.some((x) => x.f.realized) ? sum(rows, (x) => (x.f.realized ? x.f.actualProfit : 0)) : ""],
    note: "Actual profit is blank until the event has taken place.",
  };
}

export function monthReport(db: DB, r: Range): ReportTable {
  const by = new Map<string, { rev: number; cost: number; inn: number; out: number; n: number }>();
  const get = (m: string) => by.get(m) || (by.set(m, { rev: 0, cost: 0, inn: 0, out: 0, n: 0 }), by.get(m)!);
  for (const { b, f } of eventRows(db, r)) {
    if (!b.date) continue;
    const m = get(b.date.slice(0, 7));
    m.rev += P(f.contract);
    m.cost += P(f.expectedCost);
    m.n++;
  }
  for (const e of Object.values(db.expenses)) if (!e.bookingId && e.status !== "estimate" && inRange(e.date, r)) get(e.date.slice(0, 7)).cost += P(e.amount);
  for (const t of transactions(db)) if (inRange(t.date, r)) get(t.date.slice(0, 7))[t.dir === "in" ? "inn" : "out"] += P(t.amount);
  const ms = [...by.keys()].sort();
  const label = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  const rows = ms.map((m) => {
    const x = by.get(m)!;
    return [label(m), x.n, R(x.rev), R(x.cost), R(x.rev - x.cost), R(x.inn), R(x.out), R(x.inn - x.out)];
  });
  const tot = (i: number) => R(rows.reduce((s, x) => s + P(x[i] as number), 0));
  return {
    title: "Monthly summary",
    head: ["Month", "Events", "Revenue", "Costs", "Profit", "Cash in", "Cash out", "Net cash"],
    money: [2, 3, 4, 5, 6, 7],
    rows,
    total: ["Total", rows.reduce((s, x) => s + (x[1] as number), 0), tot(2), tot(3), tot(4), tot(5), tot(6), tot(7)],
    note: "Revenue and costs follow the event's month (general expenses their own date). Cash follows the payment date.",
  };
}

export function vendorReport(db: DB, r: Range): ReportTable {
  const by = new Map<string, { name: string; cat: string; n: number; agreed: number; paid: number; bal: number; over: number }>();
  for (const { b, f } of eventRows(db, r)) {
    for (const v of f.vendors) {
      const key = `${v.kind}:${v.payeeId}`;
      const name = (v.kind === "hall" ? db.halls[v.payeeId]?.name : db.vendors[v.payeeId]?.name) || "Unknown";
      const x = by.get(key) || { name, cat: v.kind === "hall" ? "Hall" : db.vendors[v.payeeId]?.cat || "", n: 0, agreed: 0, paid: 0, bal: 0, over: 0 };
      x.n++;
      x.agreed += P(v.agreed);
      x.paid += P(v.paid);
      x.bal += P(v.balance);
      x.over += P(v.overpaid);
      by.set(key, x);
      void b;
    }
  }
  const rows = [...by.values()].sort((a, b) => b.agreed - a.agreed).map((x) => [x.name, x.cat, x.n, R(x.agreed), R(x.paid), R(x.bal), R(x.over)]);
  const tot = (i: number) => R(rows.reduce((s, x) => s + P(x[i] as number), 0));
  return { title: "Vendor-wise spending", head: ["Vendor / hall", "Category", "Events", "Agreed", "Paid", "Still to pay", "Paid extra"], money: [3, 4, 5, 6], rows, total: ["Total", "", rows.reduce((s, x) => s + (x[2] as number), 0), tot(3), tot(4), tot(5), tot(6)] };
}

export function serviceReport(db: DB, r: Range): ReportTable {
  const by = new Map<string, { n: number; rev: number; cost: number }>();
  for (const { b } of eventRows(db, r, (b) => b.status !== "cancelled")) {
    for (const i of b.items) {
      const k = i.cat || "Other";
      const x = by.get(k) || { n: 0, rev: 0, cost: 0 };
      x.n++;
      x.rev += P(lineTotal(i));
      x.cost += P(i.cost);
      by.set(k, x);
    }
  }
  const rows = [...by.entries()].sort((a, b) => b[1].rev - a[1].rev).map(([k, x]) => [k, x.n, R(x.rev), R(x.cost), R(x.rev - x.cost), x.rev > 0 ? `${Math.round(((x.rev - x.cost) / x.rev) * 1000) / 10}%` : "—"]);
  const tot = (i: number) => R(rows.reduce((s, x) => s + P(x[i] as number), 0));
  const rev = tot(2);
  const mar = tot(4);
  return {
    title: "Service-wise revenue",
    head: ["Service category", "Lines", "Charged to clients", "Our cost", "Margin", "Margin %"],
    money: [2, 3, 4],
    rows,
    total: ["Total", rows.reduce((s, x) => s + (x[1] as number), 0), rev, tot(3), mar, rev > 0 ? `${Math.round((mar / rev) * 1000) / 10}%` : "—"],
    note: "Before event discounts. Excludes cancelled events.",
  };
}

export function pendingReport(db: DB, r: Range, on: ISODate = today()): ReportTable {
  const rec = receivables(db, on).filter((x) => inRange(x.b.date, r));
  const pay = payables(db).filter((x) => inRange(x.date, r));
  const rows: (string | number)[][] = [
    ...rec.map((x) => ["Client owes us", x.b.customer.name, `${x.b.type} · ${x.b.code}`, x.b.date, x.due, x.overdue || ""]),
    ...pay.map((x) => ["We owe", x.name, x.b ? `${x.b.customer.name} · ${x.services}` : x.services, x.date, x.amount, ""]),
  ];
  return {
    title: "Pending payments",
    head: ["Direction", "Who", "For", "Event date", "Amount", "Overdue"],
    money: [4, 5],
    rows,
    total: ["", "", `To collect ${rupees(sum(rec, (x) => x.due))} · to pay ${rupees(sum(pay, (x) => x.amount))}`, "", R(P(sum(rec, (x) => x.due)) - P(sum(pay, (x) => x.amount))), sum(rec, (x) => x.overdue)],
    note: "Total amount = to collect − to pay.",
  };
}

export function performanceReport(db: DB, r: Range): ReportTable {
  const by = new Map<string, { n: number; rev: number; profit: number; guests: number }>();
  for (const { b, f } of eventRows(db, r, (b) => b.status !== "cancelled")) {
    const k = b.type || "Other";
    const x = by.get(k) || { n: 0, rev: 0, profit: 0, guests: 0 };
    x.n++;
    x.rev += P(f.contract);
    x.profit += P(f.expectedProfit);
    x.guests += b.guests || 0;
    by.set(k, x);
  }
  const rows = [...by.entries()].sort((a, b) => b[1].rev - a[1].rev).map(([k, x]) => [k, x.n, R(x.rev), R(Math.round(x.rev / x.n)), R(x.profit), x.rev > 0 ? `${Math.round((x.profit / x.rev) * 1000) / 10}%` : "—", x.guests ? Math.round(x.guests / x.n) : "—"]);
  const n = rows.reduce((s, x) => s + (x[1] as number), 0);
  const rev = R(rows.reduce((s, x) => s + P(x[2] as number), 0));
  const pr = R(rows.reduce((s, x) => s + P(x[4] as number), 0));
  return {
    title: "Performance by event type",
    head: ["Event type", "Events", "Revenue", "Avg. value", "Expected profit", "Margin", "Avg. guests"],
    money: [2, 3, 4],
    rows,
    total: ["Total", n, rev, n ? R(Math.round(P(rev) / n)) : 0, pr, rev > 0 ? `${Math.round((pr / rev) * 1000) / 10}%` : "—", ""],
    note: "Excludes cancelled events.",
  };
}

export function cashReport(db: DB, r: Range): ReportTable {
  const rows = transactions(db).filter((t) => inRange(t.date, r));
  const t = txTotals(rows);
  return {
    title: "Transactions",
    head: ["Date", "Description", "Event / category", "Mode", "In", "Out"],
    money: [4, 5],
    rows: rows.map((x) => [x.date, x.title, x.sub, x.mode, x.dir === "in" ? x.amount : "", x.dir === "out" ? x.amount : ""]),
    total: ["", `${rows.length} entries`, `Net ${rupees(t.net)}`, "", t.inn, t.out],
  };
}


