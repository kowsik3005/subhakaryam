import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "./constants";
import { businessFinance, eventFinance, paymentStatus } from "./finance";
import { payables, receivables, transactions } from "./ledger";
import type { Booking, DB, Expense, LineItem, Payment, VendorPayment } from "./types";

const item = (name: string, rate: number, cost: number, vendorId = "", qty = 1, extra: Partial<LineItem> = {}): LineItem => ({
  cat: "Other", name, desc: "", qty, rate, fn: "Whole event", vendorId, cost, vstatus: vendorId ? (vendorId === "self" ? "self" : "confirmed") : "unassigned", ...extra,
});
const booking = (items: LineItem[], extra: Partial<Booking> = {}): Booking => ({
  id: "b", code: "T-1", status: "active", type: "Birthday", title: "", draft: false, clientId: "", date: "2026-12-20", startTime: "", endTime: "",
  guests: 0, hallId: "", address: "", internalNotes: "", venue: "", customer: { name: "Rahul", phone: "" }, functions: [], items, discount: 0,
  schedule: [], agreement: {}, extraTerms: "", trackToken: "", trackClosed: false, eventDone: false, tasks: [], runsheet: [], owner: "", createdAt: "", ...extra,
});
const pay = (amount: number, kind: Payment["kind"] = "part", date = "2026-12-01"): Payment => ({ id: Math.random().toString(), bookingId: "b", amount, date, mode: "UPI", kind, ref: "", note: "", receiptNo: "", by: "", at: "" });
const vpay = (vendorId: string, amount: number, kind: VendorPayment["kind"] = "part", date = "2026-12-02"): VendorPayment => ({ id: Math.random().toString(), bookingId: "b", vendorId, amount, date, mode: "UPI", kind, ref: "", note: "", by: "", at: "" });
const exp = (amount: number, status: Expense["status"] = "paid", bookingId = "b", date = "2026-12-03"): Expense => ({ id: Math.random().toString(), bookingId, title: "x", category: "Transportation", amount, date, paidTo: "", mode: "Cash", description: "", status, by: "", at: "" });


const ON = "2026-12-06";
const dbWith = (bookings: Booking[], payments: Payment[] = [], vpayments: VendorPayment[] = [], expenses: Expense[] = []): DB => ({
  settings: DEFAULT_SETTINGS, halls: {}, vendors: {}, catalogue: {}, notes: {}, holds: {}, enquiries: {}, messages: {}, links: {}, clients: {},
  bookings: Object.fromEntries(bookings.map((b) => [b.id, b])),
  payments: Object.fromEntries(payments.map((p) => [p.id, p])),
  vpayments: Object.fromEntries(vpayments.map((p) => [p.id, p])),
  expenses: Object.fromEntries(expenses.map((e) => [e.id, e])),
});

describe("edge cases from the brief", () => {
  it("partial payments and multiple advances add up and never overwrite each other", () => {
    const b = booking([item("Decoration", 100000, 60000, "v1")]);
    const f = eventFinance(b, [pay(10000, "advance"), pay(15000, "advance"), pay(25000, "part")], [], [], ON);
    expect(f.received).toBe(50000);
    expect(f.clientBalance).toBe(50000);
    expect(paymentStatus(f)).toBe("partial");
  });

  it("a refund reduces received money but never the contract", () => {
    const b = booking([item("Decoration", 100000, 60000, "v1")]);
    const f = eventFinance(b, [pay(100000, "final"), pay(10000, "refund")], [], [], ON);
    expect(f.contract).toBe(100000);
    expect(f.received).toBe(90000);
    expect(f.refunded).toBe(10000);
    expect(f.clientBalance).toBe(10000);
  });

  it("a discount (₹ or % converted to ₹) lowers the contract and the profit, not the costs", () => {
    const b = booking([item("Decoration", 100000, 60000, "v1")], { discount: 10000 });
    const f = eventFinance(b, [], [], [], ON);
    expect(f.contract).toBe(90000);
    expect(f.expectedCost).toBe(60000);
    expect(f.expectedProfit).toBe(30000);
  });

  it("tax on the bill is passed through: it adds to the contract but not to profit", () => {
    const b = booking([item("Decoration", 100000, 60000, "v1"), item("Tax (18%)", 18000, 18000, "self", 1, { cat: "Tax" })]);
    const f = eventFinance(b, [], [], [], ON);
    expect(f.contract).toBe(118000);
    expect(f.expectedProfit).toBe(40000);
  });

  it("cancelled after a refund: we keep only what we kept, nothing more is owed by anyone", () => {
    const b = booking([item("Decoration", 100000, 60000, "v1")], { status: "cancelled" });
    const f = eventFinance(b, [pay(30000, "advance"), pay(20000, "refund")], [vpay("v1", 5000, "advance")], [], ON);
    expect(f.contract).toBe(10000);
    expect(f.received).toBe(10000);
    expect(f.clientBalance).toBe(0);
    expect(f.vendorBalance).toBe(0); // agreements are void
    expect(f.actualCost).toBe(5000); // the advance paid out is a real loss
    expect(f.actualProfit).toBe(5000);
    expect(receivables(dbWith([b], [pay(30000, "advance"), pay(20000, "refund")]), ON)).toHaveLength(0);
  });

  it("a vendor price lowered after their advance shows as paid extra, and the money paid stays a cost", () => {
    const b = booking([item("Decoration", 100000, 30000, "v1")]); // was 40,000, now 30,000
    const f = eventFinance(b, [], [vpay("v1", 35000, "advance")], [], ON);
    expect(f.vendorBalance).toBe(0);
    expect(f.vendorOverpaid).toBe(5000);
    expect(f.vendorCost).toBe(35000);
    expect(f.expectedProfit).toBe(65000);
  });

  it("an additional service raises the contract and the client balance", () => {
    const before = booking([item("Decoration", 100000, 60000, "v1")]);
    const after = { ...before, items: [...before.items, item("Extra lights", 8000, 5000, "v2")] };
    const p = [pay(30000, "advance")];
    expect(eventFinance(after, p, [], [], ON).clientBalance - eventFinance(before, p, [], [], ON).clientBalance).toBe(8000);
    expect(eventFinance(after, p, [], [], ON).expectedProfit).toBe(43000);
  });

  it("unpaid vendor bills and unpaid expenses are payables; estimates are not", () => {
    const b = booking([item("Decoration", 100000, 60000, "v1")]);
    const db = dbWith([b], [], [vpay("v1", 20000)], [exp(3000, "unpaid"), exp(2000, "estimate")]);
    const p = payables(db);
    expect(p.reduce((s, x) => s + x.amount, 0)).toBe(43000);
    expect(eventFinance(b, [], [vpay("v1", 20000)], [exp(3000, "unpaid"), exp(2000, "estimate")], ON).payable).toBe(43000);
  });

  it("an event without vendors still has a contract, balance and profit", () => {
    const b = booking([item("Coordination", 15000, 0, "self")]);
    const f = eventFinance(b, [pay(5000)], [], [exp(1200)], ON);
    expect([f.contract, f.clientBalance, f.vendorAgreed, f.expectedCost, f.expectedProfit]).toEqual([15000, 10000, 0, 1200, 13800]);
  });

  it("an incomplete event (no date, no prices yet) adds nothing and breaks nothing", () => {
    const b = booking([item("Decoration", 0, 0)], { date: "" });
    const f = eventFinance(b, [], [], [], ON);
    expect([f.contract, f.expectedProfit, f.realized]).toEqual([0, 0, false]);
    expect(paymentStatus(f)).toBe("none");
  });

  it("a draft with money on it stays out of business totals and the ledger until confirmed", () => {
    const d = booking([item("Decoration", 50000, 20000, "v1")], { id: "b", draft: true });
    const db = dbWith([d], [pay(10000, "advance")]);
    expect(businessFinance(db).contract).toBe(0);
    expect(transactions(db)).toHaveLength(0);
    const confirmed = dbWith([{ ...d, draft: false }], [pay(10000, "advance")]);
    expect(businessFinance(confirmed).contract).toBe(50000);
    expect(transactions(confirmed)).toHaveLength(1);
  });

  it("a client who paid more than the contract shows as paid extra, never a negative due", () => {
    const b = booking([item("Decoration", 10000, 5000, "v1")]);
    const db = dbWith([b], [pay(12000, "final")]);
    const f = eventFinance(b, Object.values(db.payments), [], [], ON);
    expect(f.clientBalance).toBe(-2000);
    expect(paymentStatus(f)).toBe("overpaid");
    expect(receivables(db, ON)).toHaveLength(0);
    expect(businessFinance(db).clientBalance).toBe(0);
  });
});
