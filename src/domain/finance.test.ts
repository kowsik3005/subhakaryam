import { describe, expect, it } from "vitest";
import { businessFinance, eventFinance, lastMonths, monthly, paymentStatus } from "./finance";
import type { Booking, DB, Expense, LineItem, Payment, VendorPayment } from "./types";
import { DEFAULT_SETTINGS } from "./constants";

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

describe("eventFinance", () => {
  it("matches the brief's worked example: ₹1,00,000 event, ₹60,000 costs, ₹40,000 expected profit", () => {
    const b = booking([item("Decoration", 40000, 20000, "v1"), item("Catering", 40000, 25000, "v2"), item("Photography", 20000, 10000, "v3")]);
    const f = eventFinance(b, [pay(30000, "advance")], [], [exp(3000), exp(2000, "unpaid")], "2026-12-06");
    expect(f.contract).toBe(100000);
    expect(f.received).toBe(30000);
    expect(f.clientBalance).toBe(70000);
    expect(f.vendorAgreed).toBe(55000);
    expect(f.expectedCost).toBe(60000);
    expect(f.expectedProfit).toBe(40000);
    // Upcoming: nothing earned yet, even though the expected profit is ₹40,000.
    expect(f.realized).toBe(false);
    expect(f.actualProfit).toBe(0);
    expect(f.margin).toBe(40);
    expect(f.vendorBalance).toBe(55000);
    expect(f.payable).toBe(57000);
    expect(f.cashPosition).toBe(27000);

    // Once the event has taken place the same figures become earned profit.
    const after = eventFinance(b, [pay(30000, "advance")], [], [exp(3000), exp(2000, "unpaid")], "2026-12-21");
    expect(after.realized).toBe(true);
    expect(after.actualProfit).toBe(40000);
    expect(after.actualMargin).toBe(40);
  });

  it("reproduces the live Ajay brothers event, including overpaid vendors", () => {
    const b = booking([
      item("Mehandi", 100, 240, "v1", 4),
      item("Makeup", 8000, 5500, "v2"),
      item("Return gifts", 45, 11200, "v3", 350),
      item("Blouses", 51, 14400, "v4", 300),
      item("Blouse transport", 95, 95, "self"),
      item("Gifts transport", 876, 876, "self"),
    ]);
    const f = eventFinance(b, [pay(5000), pay(15650), pay(7650)], [vpay("v4", 14600), vpay("v3", 12396)], []);
    expect(f.contract).toBe(40421);
    expect(f.received).toBe(28300);
    expect(f.vendorBalance).toBe(5740);
    expect(f.vendorOverpaid).toBe(1396);
    expect(f.vendorCost).toBe(32736);
    expect(f.inHouseCost).toBe(971);
    expect(f.expectedCost).toBe(33707);
    expect(f.expectedProfit).toBe(6714);
    expect(f.cashPosition).toBe(1304);
  });

  it("keeps estimates out of actual profit but in expected profit", () => {
    const f = eventFinance(booking([item("Hall", 50000, 30000, "v1")], { eventDone: true }), [], [], [exp(5000, "estimate"), exp(1000, "paid")]);
    expect(f.expectedProfit).toBe(14000);
    expect(f.actualProfit).toBe(19000);
  });

  it("subtracts refunds from money received and applies discounts", () => {
    const f = eventFinance(booking([item("A", 10000, 0)], { discount: 1000 }), [pay(9000), pay(500, "refund")], [], []);
    expect(f.contract).toBe(9000);
    expect(f.received).toBe(8500);
    expect(f.refunded).toBe(500);
    expect(f.clientBalance).toBe(500);
  });

  it("for a cancelled event, counts only money kept and money actually paid out", () => {
    const b = booking([item("Decoration", 40000, 20000, "v1")], { status: "cancelled" });
    const f = eventFinance(b, [pay(10000, "advance"), pay(4000, "refund")], [vpay("v1", 2000)], [exp(500, "estimate")]);
    expect(f.contract).toBe(6000);
    expect(f.vendorAgreed).toBe(0);
    expect(f.vendorCost).toBe(2000);
    expect(f.expectedProfit).toBe(4000);
    expect(f.final).toBe(true);
  });

  it("handles an event with no vendors and no money", () => {
    const f = eventFinance(booking([]), [], [], []);
    expect(f.contract).toBe(0);
    expect(f.margin).toBe(0);
    expect(f.expectedProfit).toBe(0);
    expect(paymentStatus(f)).toBe("none");
  });

  it("counts payments to a vendor that is no longer on any service", () => {
    const f = eventFinance(booking([item("A", 1000, 0)]), [], [vpay("gone", 300)], []);
    expect(f.vendorPaid).toBe(300);
    expect(f.vendorCost).toBe(300);
  });

  it("adds money without float drift", () => {
    const f = eventFinance(booking([item("A", 0.1, 0, "", 3)]), [pay(0.1), pay(0.2)], [], []);
    expect(f.services).toBe(0.3);
    expect(f.received).toBe(0.3);
    expect(f.clientBalance).toBe(0);
  });

  it("labels payment status", () => {
    expect(paymentStatus({ contract: 100, received: 0 })).toBe("unpaid");
    expect(paymentStatus({ contract: 100, received: 40 })).toBe("partial");
    expect(paymentStatus({ contract: 100, received: 100 })).toBe("paid");
    expect(paymentStatus({ contract: 100, received: 120 })).toBe("overpaid");
  });
});

describe("businessFinance and monthly", () => {
  const db = (): DB => ({
    settings: DEFAULT_SETTINGS, halls: {}, vendors: {}, catalogue: {}, notes: {}, holds: {}, enquiries: {}, messages: {}, links: {}, clients: {},
    bookings: {
      b: booking([item("A", 10000, 6000, "v1")]),
      d: booking([item("Draft", 99999, 0)], { id: "d", draft: true }),
    },
    payments: { p: pay(4000) },
    vpayments: { v: vpay("v1", 1000) },
    expenses: { e: exp(500), g: exp(200, "paid", "", "2026-12-05"), s: exp(999, "estimate", "", "2026-12-05") },
  });

  it("excludes drafts and includes general expenses as overhead", () => {
    const t = businessFinance(db());
    expect(t.events).toBe(1);
    expect(t.contract).toBe(10000);
    expect(t.overhead).toBe(200);
    expect(t.expectedCost).toBe(6700);
    expect(t.expectedProfit).toBe(3300);
    // The event (20 Dec) hasn't happened on 6 Dec: only general expenses are realised.
    expect(businessFinance(db(), undefined, "2026-12-06").actualProfit).toBe(-200);
    expect(businessFinance(db(), undefined, "2026-12-21").actualProfit).toBe(3300);
    expect(t.cashOut).toBe(1700);
    expect(t.cashPosition).toBe(2300);
  });

  it("buckets revenue by event month and cash by payment date", () => {
    const [nov, dec] = monthly(db(), ["2026-11", "2026-12"]);
    expect(nov.revenue).toBe(0);
    expect(dec.revenue).toBe(10000);
    expect(dec.cost).toBe(6700);
    expect(dec.cashIn).toBe(4000);
    expect(dec.cashOut).toBe(1700);
  });

  it("lists the last months across a year boundary", () => {
    expect(lastMonths(3, "2027-01")).toEqual(["2026-11", "2026-12", "2027-01"]);
  });
});
