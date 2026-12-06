import { today } from "./format";
import type { Booking, Instalment, LineItem, Payment, VendorPayment } from "./types";

type Priced = Pick<LineItem, "qty" | "rate">;

export const lineTotal = (i: Priced): number => (Number(i.qty) || 0) * (Number(i.rate) || 0);
export const subtotal = (items: Priced[] = []): number => items.reduce((s, i) => s + lineTotal(i), 0);
export const bookingTotal = (b: Pick<Booking, "items" | "discount">): number => Math.max(0, subtotal(b.items) - (Number(b.discount) || 0));
export const sumAmounts = (rows: { amount: number }[] = []): number => rows.reduce((s, r) => s + Math.round((Number(r.amount) || 0) * 100), 0) / 100;
/** Net money moved: refunds count against the total. Computed in paise. */
export const netAmounts = (rows: { amount: number; kind?: string }[] = []): number =>
  rows.reduce((s, r) => s + (r.kind === "refund" ? -1 : 1) * Math.round((Number(r.amount) || 0) * 100), 0) / 100;
export const vendorCost = (b: Pick<Booking, "items">): number => (b.items || []).reduce((s, i) => s + (Number(i.cost) || 0), 0);

export type InstalmentState = "paid" | "part" | "over" | "due";
export interface InstalmentStatus extends Instalment {
  amt: number;
  got: number;
  st: InstalmentState;
}

/**
 * Applies money received, oldest instalment first, and labels each instalment.
 * An unpaid instalment whose due date has passed is overdue.
 */
export function scheduleStatus(schedule: Instalment[] = [], received: number, on: string = today()): InstalmentStatus[] {
  let left = received;
  return schedule.map((r) => {
    const amt = Number(r.amount) || 0;
    const got = Math.min(Math.max(left, 0), amt);
    left -= got;
    const st: InstalmentState = amt > 0 && got >= amt ? "paid" : got > 0 ? "part" : r.due && r.due < on ? "over" : "due";
    return { ...r, amt, got, st };
  });
}

/** Splits a total into instalments by percentage, rounded to ₹100, with the last absorbing the remainder. */
export function splitPlan(total: number, eventDate: string, pcts: number[], names: string[], addDays: (d: string, n: number) => string): Instalment[] {
  let acc = 0;
  return pcts.map((p, i) => {
    const last = i === pcts.length - 1;
    const amount = last ? total - acc : Math.round((total * p) / 100 / 100) * 100;
    acc += amount;
    const due = i === 0 ? today() : last ? addDays(eventDate, -2) : addDays(eventDate, -21);
    return { label: names[i], amount, due };
  });
}

export interface VendorLine {
  /** Vendor id or hall id. */
  vid: string;
  kind: "vendor" | "hall";
  cost: number;
  names: string[];
  paid: number;
}

/** What each outside payee (vendor or hall) on a booking is owed and has been paid. */
export function vendorLines(b: Pick<Booking, "id" | "items">, vpayments: VendorPayment[]): VendorLine[] {
  const m = new Map<string, VendorLine>();
  for (const i of b.items || []) {
    const hall = i.cat === "Hall" && !!i.hallId;
    const id = hall ? i.hallId! : i.vendorId;
    if (!id || id === "self") continue;
    const x = m.get(id) || { vid: id, kind: hall ? "hall" : "vendor", cost: 0, names: [], paid: 0 };
    x.cost += Number(i.cost) || 0;
    x.names.push(i.name);
    m.set(id, x);
  }
  for (const x of m.values())
    x.paid = netAmounts(vpayments.filter((p) => p.bookingId === b.id && (x.kind === "hall" ? p.hallId === x.vid : p.vendorId === x.vid)));
  return [...m.values()];
}

export const vendorDue = (lines: VendorLine[]): number => lines.reduce((s, v) => s + Math.max(0, v.cost - v.paid), 0);

export const paymentsFor = (bookingId: string, payments: Payment[]): Payment[] =>
  payments.filter((p) => p.bookingId === bookingId).sort((a, b) => (a.date || "").localeCompare(b.date || ""));
