/**
 * Every money figure in the app comes from here, so the dashboard, an event, the finance
 * ledger and reports always agree. Arithmetic is done in whole paise to avoid float drift.
 *
 * The three profit figures, in plain words:
 *  - Expected profit = contract value − everything we expect to spend, estimates included.
 *  - Actual profit   = recognised revenue − costs actually incurred (agreed vendor bills and
 *                      recorded expenses, estimates left out). Revenue is recognised once the
 *                      event has taken place (or closed); until then actual profit is 0 and
 *                      `realized` is false, so an upcoming event never shows "profit earned".
 *  - Cash position   = money received − money paid out. This is cash in hand, not profit.
 *
 * Vendor and hall bills come only from the event's services (what we agreed to pay) and
 * vendor payments (what we paid). Other spending (transport, fuel, food…) comes only from
 * expenses. Nothing is counted in both places.
 */
import { today } from "./format";
import { lineTotal } from "./money";
import type { Booking, DB, Expense, LineItem, Payment, VendorPayment } from "./types";

const toP = (x: number | string | undefined | null) => Math.round((Number(x) || 0) * 100);
const toR = (p: number) => p / 100;
const sumP = <T,>(rows: T[], f: (r: T) => number | string | undefined) => rows.reduce((s, r) => s + toP(f(r)), 0);
const signed = (r: { amount: number; kind?: string }) => (r.kind === "refund" ? -1 : 1) * (Number(r.amount) || 0);

export interface VendorAccount {
  /** Vendor id or hall id. */
  payeeId: string;
  kind: "vendor" | "hall";
  services: string[];
  /** What we agreed to pay them for this event. */
  agreed: number;
  /** What we actually paid (net of any money they returned). */
  paid: number;
  /** Still to pay. */
  balance: number;
  /** Paid more than agreed. */
  overpaid: number;
  payments: VendorPayment[];
}

export interface EventFinance {
  /** Total of all services before discount. */
  services: number;
  discount: number;
  /** What the client has agreed to pay. For a cancelled event: what we kept. */
  contract: number;
  /** Money in from the client, refunds subtracted. */
  received: number;
  refunded: number;
  /** Contract − received. Negative means the client paid more than owed. */
  clientBalance: number;

  vendors: VendorAccount[];
  /** Total agreed with outside vendors and halls. */
  vendorAgreed: number;
  vendorPaid: number;
  vendorBalance: number;
  vendorOverpaid: number;
  /** For each vendor the larger of agreed and paid: paying more than agreed is still a cost. */
  vendorCost: number;
  /** Costs of services we deliver ourselves. */
  inHouseCost: number;
  /** Costs typed on services with nobody assigned yet. */
  unassignedCost: number;

  expenses: Expense[];
  expenseEstimated: number;
  expenseUnpaid: number;
  expensePaid: number;

  expectedCost: number;
  actualCost: number;
  expectedProfit: number;
  /** Profit earned so far: 0 until the event has taken place. */
  actualProfit: number;
  /** The event has happened or closed, so its revenue counts as earned. */
  realized: boolean;
  /** Expected profit as a % of contract value; 0 when there is no contract value. */
  margin: number;
  /** Actual profit as a % of contract value, once realized. */
  actualMargin: number;

  cashIn: number;
  cashOut: number;
  cashPosition: number;
  /** Everything we still owe: vendor balances and unpaid expense bills. */
  payable: number;
  /** True once the event has happened or closed, so "actual" is final. */
  final: boolean;
}

/** The outside vendor or hall paid for a service, or null when it is ours or unassigned. */
export function payeeOf(i: LineItem): { id: string; kind: "vendor" | "hall" } | null {
  if (i.cat === "Hall") return i.hallId ? { id: i.hallId, kind: "hall" } : null;
  return i.vendorId && i.vendorId !== "self" ? { id: i.vendorId, kind: "vendor" } : null;
}

export function eventFinance(b: Booking, payments: Payment[], vpayments: VendorPayment[], expenses: Expense[], on: string = today()): EventFinance {
  const pays = payments.filter((p) => p.bookingId === b.id);
  const vpays = vpayments.filter((p) => p.bookingId === b.id);
  const exps = expenses.filter((e) => e.bookingId === b.id);
  const cancelled = b.status === "cancelled";

  const servicesP = sumP(b.items || [], lineTotal);
  const discountP = toP(b.discount);
  const refundedP = sumP(pays.filter((p) => p.kind === "refund"), (p) => p.amount);
  const receivedP = sumP(pays, signed);

  const accounts = new Map<string, VendorAccount & { agreedP: number; paidP: number }>();
  for (const i of b.items || []) {
    const k = payeeOf(i);
    if (!k) continue;
    const key = `${k.kind}:${k.id}`;
    const a = accounts.get(key) || { payeeId: k.id, kind: k.kind, services: [], agreed: 0, paid: 0, balance: 0, overpaid: 0, payments: [], agreedP: 0, paidP: 0 };
    a.agreedP += toP(i.cost);
    a.services.push(i.name);
    accounts.set(key, a);
  }
  // Payments to someone no longer on any service still count: the money has left.
  for (const p of vpays) {
    const k = p.hallId ? { id: p.hallId, kind: "hall" as const } : { id: p.vendorId, kind: "vendor" as const };
    const key = `${k.kind}:${k.id}`;
    const a = accounts.get(key) || { payeeId: k.id, kind: k.kind, services: [], agreed: 0, paid: 0, balance: 0, overpaid: 0, payments: [], agreedP: 0, paidP: 0 };
    a.paidP += toP(signed(p));
    a.payments.push(p);
    accounts.set(key, a);
  }
  const vendors: VendorAccount[] = [...accounts.values()].map(({ agreedP, paidP, ...a }) => {
    // A cancelled event's agreements are void: only what was actually paid is a cost.
    const ag = cancelled ? 0 : agreedP;
    return { ...a, agreed: toR(ag), paid: toR(paidP), balance: toR(Math.max(0, ag - paidP)), overpaid: cancelled ? 0 : toR(Math.max(0, paidP - ag)), payments: a.payments.sort((x, y) => x.date.localeCompare(y.date)) };
  });
  const agreedSum = vendors.reduce((s, v) => s + toP(v.agreed), 0);
  const paidSum = vendors.reduce((s, v) => s + toP(v.paid), 0);
  const vendorCostP = vendors.reduce((s, v) => s + Math.max(toP(v.agreed), toP(v.paid)), 0);

  const inHouseP = cancelled ? 0 : sumP((b.items || []).filter((i) => i.vendorId === "self" && i.cat !== "Hall"), (i) => i.cost);
  const unassignedP = cancelled ? 0 : sumP((b.items || []).filter((i) => !payeeOf(i) && i.vendorId !== "self"), (i) => i.cost);

  const estP = cancelled ? 0 : sumP(exps.filter((e) => e.status === "estimate"), (e) => e.amount);
  const unpaidP = sumP(exps.filter((e) => e.status === "unpaid"), (e) => e.amount);
  const paidExpP = sumP(exps.filter((e) => e.status === "paid"), (e) => e.amount);

  const contractP = cancelled ? Math.max(0, receivedP) : Math.max(0, servicesP - discountP);
  const actualCostP = vendorCostP + inHouseP + unpaidP + paidExpP;
  const expectedCostP = actualCostP + unassignedP + estP;
  const cashOutP = paidSum + paidExpP;
  const final = cancelled || b.status === "finished" || !!b.eventDone;
  const realized = final || (!!b.date && b.date < on);
  const actualProfitP = realized ? contractP - actualCostP : 0;

  return {
    services: toR(servicesP),
    discount: toR(discountP),
    contract: toR(contractP),
    received: toR(receivedP),
    refunded: toR(refundedP),
    clientBalance: toR(contractP - receivedP),
    vendors,
    vendorAgreed: toR(agreedSum),
    vendorPaid: toR(paidSum),
    vendorBalance: vendors.reduce((s, v) => s + v.balance, 0),
    vendorOverpaid: vendors.reduce((s, v) => s + v.overpaid, 0),
    vendorCost: toR(vendorCostP),
    inHouseCost: toR(inHouseP),
    unassignedCost: toR(unassignedP),
    expenses: exps.sort((x, y) => y.date.localeCompare(x.date)),
    expenseEstimated: toR(estP),
    expenseUnpaid: toR(unpaidP),
    expensePaid: toR(paidExpP),
    expectedCost: toR(expectedCostP),
    actualCost: toR(actualCostP),
    expectedProfit: toR(contractP - expectedCostP),
    actualProfit: toR(actualProfitP),
    realized,
    margin: contractP > 0 ? Math.round(((contractP - expectedCostP) / contractP) * 1000) / 10 : 0,
    actualMargin: realized && contractP > 0 ? Math.round((actualProfitP / contractP) * 1000) / 10 : 0,
    cashIn: toR(receivedP),
    cashOut: toR(cashOutP),
    cashPosition: toR(receivedP - cashOutP),
    payable: toR(vendors.reduce((s, v) => s + toP(v.balance), 0) + unpaidP),
    final,
  };
}

type Bag<T> = Record<string, T>;
const EMPTY: never[] = [];
const groups = new WeakMap<object, Map<string, unknown[]>>();
/**
 * One booking's rows from a collection, without scanning the whole collection each time. The store
 * replaces a collection whenever anything in it changes, so its identity is a safe cache key.
 */
export function rowsFor<T extends { bookingId: string }>(bag: Bag<T>, bookingId: string): T[] {
  let g = groups.get(bag) as Map<string, T[]> | undefined;
  if (!g) {
    g = new Map();
    for (const r of Object.values(bag)) {
      const a = g.get(r.bookingId);
      if (a) a.push(r);
      else g.set(r.bookingId, [r]);
    }
    groups.set(bag, g);
  }
  return g.get(bookingId) || EMPTY;
}

const cache = new WeakMap<Booking, { p: unknown; v: unknown; e: unknown; on: string; f: EventFinance }>();
/** Finance for one booking straight from the in-memory database, worked out once until something changes. */
export function financeOf(db: DB, b: Booking, on: string = today()): EventFinance {
  const c = cache.get(b);
  if (c && c.p === db.payments && c.v === db.vpayments && c.e === db.expenses && c.on === on) return c.f;
  const f = eventFinance(b, rowsFor(db.payments, b.id), rowsFor(db.vpayments, b.id), rowsFor(db.expenses, b.id), on);
  cache.set(b, { p: db.payments, v: db.vpayments, e: db.expenses, on, f });
  return f;
}

export type PaymentStatus = "paid" | "partial" | "unpaid" | "overpaid" | "none";
export function paymentStatus(f: Pick<EventFinance, "contract" | "received">): PaymentStatus {
  if (f.contract <= 0) return f.received > 0 ? "overpaid" : "none";
  if (f.received <= 0) return "unpaid";
  if (f.received > f.contract) return "overpaid";
  return f.received >= f.contract ? "paid" : "partial";
}
export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = { paid: "Fully paid", partial: "Part paid", unpaid: "Not paid", overpaid: "Paid extra", none: "No price yet" };

export interface BusinessFinance {
  events: number;
  contract: number;
  received: number;
  clientBalance: number;
  vendorAgreed: number;
  vendorPaid: number;
  vendorBalance: number;
  /** Expenses not tied to any event (rent, salaries, marketing…). */
  overhead: number;
  /** All recorded, non-estimate expenses: event and general. */
  expensesActual: number;
  expectedCost: number;
  actualCost: number;
  expectedProfit: number;
  /** Profit earned on events that have taken place, minus general expenses. */
  actualProfit: number;
  /** Events counted in actualProfit. */
  realizedEvents: number;
  /** Contract value of events that have taken place. */
  realizedRevenue: number;
  cashIn: number;
  cashOut: number;
  cashPosition: number;
  payable: number;
}

/** Totals across every confirmed (non-draft) event, plus general business expenses. */
export function businessFinance(db: DB, keep: (b: Booking) => boolean = () => true, on?: string): BusinessFinance {
  const rows = Object.values(db.bookings)
    .filter((b) => !b.draft && keep(b))
    .map((b) => financeOf(db, b, on));
  const general = Object.values(db.expenses).filter((e) => !e.bookingId && e.status !== "estimate");
  const overheadP = sumP(general, (e) => e.amount);
  const overheadPaidP = sumP(general.filter((e) => e.status === "paid"), (e) => e.amount);
  const overheadUnpaidP = overheadP - overheadPaidP;
  const t = (f: (r: EventFinance) => number) => rows.reduce((s, r) => s + toP(f(r)), 0);
  const contract = t((r) => r.contract);
  const expectedCost = t((r) => r.expectedCost) + overheadP;
  const actualCost = t((r) => r.actualCost) + overheadP;
  const cashIn = t((r) => r.cashIn);
  const cashOut = t((r) => r.cashOut) + overheadPaidP;
  return {
    events: rows.length,
    contract: toR(contract),
    received: toR(t((r) => r.received)),
    clientBalance: toR(t((r) => Math.max(0, r.clientBalance))),
    vendorAgreed: toR(t((r) => r.vendorAgreed)),
    vendorPaid: toR(t((r) => r.vendorPaid)),
    vendorBalance: toR(t((r) => r.vendorBalance)),
    overhead: toR(overheadP),
    expensesActual: toR(t((r) => r.expenseUnpaid + r.expensePaid) + overheadP),
    expectedCost: toR(expectedCost),
    actualCost: toR(actualCost),
    expectedProfit: toR(contract - expectedCost),
    actualProfit: toR(t((r) => r.actualProfit) - overheadP),
    realizedEvents: rows.filter((r) => r.realized).length,
    realizedRevenue: toR(t((r) => (r.realized ? r.contract : 0))),
    cashIn: toR(cashIn),
    cashOut: toR(cashOut),
    cashPosition: toR(cashIn - cashOut),
    payable: toR(t((r) => r.payable) + overheadUnpaidP),
  };
}

export interface MonthRow {
  month: string; // YYYY-MM
  /** Contract value of events held this month. */
  revenue: number;
  /** Expected costs of those events plus general expenses dated this month. */
  cost: number;
  profit: number;
  /** Money that actually came in / went out during the month, by payment date. */
  cashIn: number;
  cashOut: number;
}

/** Month-by-month figures. Revenue and cost follow the event's month; cash follows the payment date. */
export function monthly(db: DB, months: string[]): MonthRow[] {
  const by = new Map(months.map((m) => [m, { revP: 0, costP: 0, inP: 0, outP: 0 }]));
  for (const b of Object.values(db.bookings)) {
    if (b.draft) continue;
    const m = by.get((b.date || "").slice(0, 7));
    if (!m) continue;
    const f = financeOf(db, b);
    m.revP += toP(f.contract);
    m.costP += toP(f.expectedCost);
  }
  const live = (id: string) => !!db.bookings[id] && !db.bookings[id].draft;
  for (const p of Object.values(db.payments)) if (live(p.bookingId)) by.get(p.date.slice(0, 7)) && (by.get(p.date.slice(0, 7))!.inP += toP(signed(p)));
  for (const p of Object.values(db.vpayments)) if (live(p.bookingId)) by.get(p.date.slice(0, 7)) && (by.get(p.date.slice(0, 7))!.outP += toP(signed(p)));
  for (const e of Object.values(db.expenses)) {
    const m = by.get(e.date.slice(0, 7));
    if (!m) continue;
    if (e.status === "paid" && (!e.bookingId || live(e.bookingId))) m.outP += toP(e.amount);
    if (!e.bookingId && e.status !== "estimate") m.costP += toP(e.amount);
  }
  return months.map((month) => {
    const m = by.get(month)!;
    return { month, revenue: toR(m.revP), cost: toR(m.costP), profit: toR(m.revP - m.costP), cashIn: toR(m.inP), cashOut: toR(m.outP) };
  });
}

/** The last n calendar months ending with the given month, oldest first. */
export function lastMonths(n: number, end: string): string[] {
  return monthRange(end, -(n - 1), 0);
}

/** Months from `from` to `to` offsets around a YYYY-MM month, oldest first. */
export function monthRange(around: string, from: number, to: number): string[] {
  const [y, mo] = around.split("-").map(Number);
  const out: string[] = [];
  for (let i = from; i <= to; i++) {
    const d = new Date(y, mo - 1 + i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

export const signedAmount = signed;
