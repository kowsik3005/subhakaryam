import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "./constants";
import { clientAccount, eventReport, monthReport, payables, payeeAccount, periodRange, receivables, transactions, txTotals, vendorReport } from "./ledger";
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


const client = { id: "c1", name: "Rahul", phone: "+91 98480 12345", email: "", address: "", notes: "", createdAt: "2026-01-01" };
const db = (): DB => ({
  settings: DEFAULT_SETTINGS, halls: {}, catalogue: {}, notes: {}, holds: {}, enquiries: {}, messages: {}, links: {},
  vendors: { v1: { id: "v1", name: "Deco", cat: "Decoration", phone: "", area: "", rate: 0, unit: "event", score: 0, backup: false, notes: "", contact: "", address: "", payDetails: "" } },
  clients: { c1: client },
  bookings: {
    // Linked by id.
    b: booking([item("Decoration", 60000, 30000, "v1"), item("Photo", 40000, 20000, "")], { clientId: "c1", schedule: [{ label: "Advance", amount: 30000, due: "2026-11-01" }, { label: "Balance", amount: 70000, due: "2026-12-19" }] }),
    // Older event with no clientId, same phone with different formatting.
    o: booking([item("Hall", 20000, 0)], { id: "o", date: "2026-03-10", customer: { name: "Rahul", phone: "9848012345" } }),
    d: booking([item("Draft", 99999, 5000, "v1")], { id: "d", draft: true, clientId: "c1" }),
  },
  payments: { p1: pay(20000, "advance"), p2: { ...pay(20000, "final", "2026-03-10"), bookingId: "o" }, r: { ...pay(5000, "refund", "2026-03-12"), bookingId: "o" } },
  vpayments: { v: vpay("v1", 10000) },
  expenses: { e: exp(1500, "unpaid"), g: exp(800, "paid", "", "2026-12-04"), s: exp(700, "estimate") },
});

describe("ledger", () => {
  it("finds a client's events by id and by phone digits, and skips drafts in totals", () => {
    const a = clientAccount(db(), client, "2026-12-06");
    expect(a.events.map((e) => e.b.id).sort()).toEqual(["b", "d", "o"]);
    expect(a.contract).toBe(120000);
    expect(a.received).toBe(35000); // 20,000 + 20,000 − 5,000 refund
    expect(a.outstanding).toBe(85000); // 80,000 on b + 5,000 refunded on o
    expect(a.nextDate).toBe("2026-12-20");
    expect(a.lastDate).toBe("2026-03-10");
  });

  it("works out overdue instalments from what came in", () => {
    const [r] = receivables(db(), "2026-12-06").filter((x) => x.b.id === "b");
    expect(r.due).toBe(80000);
    // Advance of 30,000 was due 1 Nov; only 20,000 arrived.
    expect(r.overdue).toBe(10000);
    expect(r.nextDue).toBe("2026-11-01");
  });

  it("lists vendor balances and unpaid bills as payables, never drafts or estimates", () => {
    const p = payables(db());
    expect(p.map((x) => [x.type, x.amount]).sort()).toEqual([
      ["expense", 1500],
      ["vendor", 20000],
    ]);
    const acc = payeeAccount(db(), "v1", "vendor", "2026-12-06");
    expect(acc.events).toHaveLength(1);
    expect([acc.agreed, acc.paid, acc.balance, acc.upcoming]).toEqual([30000, 10000, 20000, 1]);
  });

  it("puts every rupee that moved in the transaction list exactly once", () => {
    const t = transactions(db());
    expect(t).toHaveLength(5); // 3 client payments (one refund), 1 vendor payment, 1 paid expense
    expect(txTotals(t)).toEqual({ inn: 40000, out: 15800, net: 24200 });
  });

  it("builds report totals that agree with the events", () => {
    const all = { from: "", to: "" };
    const ev = eventReport(db(), all);
    expect(ev.rows).toHaveLength(2);
    expect(ev.total?.[4]).toBe(120000); // contracts 1,00,000 + 20,000; a refund changes received, not the contract
    const vr = vendorReport(db(), all);
    expect(vr.rows[0].slice(3)).toEqual([30000, 10000, 20000, 0]);
    const mr = monthReport(db(), periodRange("thisYear", undefined, "2026-12-06"));
    expect(mr.total?.[2]).toBe(ev.total?.[4]);
  });

  it("knows the Indian financial year", () => {
    expect(periodRange("fy", undefined, "2026-12-06")).toEqual({ from: "2026-04-01", to: "2027-03-31" });
    expect(periodRange("fy", undefined, "2027-02-01")).toEqual({ from: "2026-04-01", to: "2027-03-31" });
    expect(periodRange("lastMonth", undefined, "2026-01-15")).toEqual({ from: "2025-12-01", to: "2025-12-31" });
  });
});
