import { describe, expect, it } from "vitest";
import { EMPTY_DB } from "../data/repository";
import { DEFAULT_SETTINGS } from "./constants";
import { financeOf } from "./finance";
import { allJobs, clashKey, dayEvents, groupJobs, jobSheetText, placeOf, vendorBusyOn, vendorClashes } from "./jobs";
import { duesByPayee, payables, spreadPayment } from "./ledger";
import { todayPlan } from "./today";
import type { Booking, DB, LineItem, Vendor, VendorPayment } from "./types";

const bk = (x: Partial<Booking>): Booking => ({ id: "b", code: "", status: "active", type: "Wedding", title: "", draft: false, clientId: "", date: "", startTime: "", endTime: "", guests: 0, hallId: "", address: "", internalNotes: "", venue: "", customer: { name: "Ravi", phone: "" }, functions: [], items: [], discount: 0, schedule: [], agreement: {}, extraTerms: "", trackToken: "", trackClosed: false, eventDone: false, tasks: [], runsheet: [], owner: "", createdAt: "", ...x });
const li = (x: Partial<LineItem>): LineItem => ({ cat: "Decoration", name: "Stage", desc: "", qty: 1, rate: 100, fn: "Whole event", vendorId: "v1", cost: 1000, vstatus: "confirmed", ...x });
const vp = (x: Partial<VendorPayment>): VendorPayment => ({ id: "p", bookingId: "a", vendorId: "v1", amount: 0, date: "2027-01-01", mode: "UPI", kind: "part", ref: "", note: "", by: "", at: "", ...x });

function make(): DB {
  const d = EMPTY_DB(DEFAULT_SETTINGS);
  d.vendors = { v1: { id: "v1", name: "Flora", phone: "9800000001" } as Vendor };
  d.bookings = {
    a: bk({
      id: "a", date: "2027-02-10", venue: "Ravi home", customer: { name: "Ravi", phone: "99999" },
      functions: [{ name: "Haldi", date: "2027-02-09", time: "09:00" }, { name: "Muhurtham", date: "2027-02-10", time: "06:30" }],
      items: [li({ name: "Haldi decor", fn: "Haldi", cost: 5000 }), li({ name: "Photos", vendorId: "", vstatus: "unassigned", cost: 0 })],
    }),
    // Same vendor, on the first event's Haldi day, not its main date.
    c: bk({ id: "c", date: "2027-02-09", startTime: "18:00", customer: { name: "Sita", phone: "" }, items: [li({ cost: 3000, payBy: "2027-01-20", arrive: "15:00", lead: "Kiran" })] }),
    draft: bk({ id: "draft", date: "2027-02-09", draft: true, items: [li({})] }),
  };
  return d;
}

describe("jobs across events", () => {
  it("finds a clash on a function day, not only on the main date", () => {
    const c = vendorClashes(allJobs(make()));
    expect(c.map((x) => [x.name, x.date, x.jobs.length])).toEqual([["Flora", "2027-02-09", 2]]);
    expect(vendorBusyOn(make(), "v1", ["2027-02-09"], "c").map((b) => b.id)).toEqual(["a", "draft"]);
    expect(vendorBusyOn(make(), "v1", ["2027-02-10"], "c")).toEqual([]);
  });
  it("hides a checked clash, and shows it again when another event is added", () => {
    const d = make();
    const key = clashKey("v1", "2027-02-09");
    d.bookings.a.items[0].clashOk = [key];
    expect(vendorClashes(allJobs(d))).toHaveLength(1);
    d.bookings.c.items[0].clashOk = [key];
    expect(vendorClashes(allJobs(d))).toHaveLength(0);
    d.bookings.n = bk({ id: "n", date: "2027-02-09", items: [li({})] });
    expect(vendorClashes(allJobs(d))).toHaveLength(1);
  });
  it("puts a whole-event service on every day and lists a day event by event", () => {
    const d = make();
    const jobs = allJobs(d);
    expect(jobs.find((j) => j.i.name === "Photos")!.dates).toEqual(["2027-02-09", "2027-02-10"]);
    const day = dayEvents(d, jobs, "2027-02-09");
    expect(day.map((e) => [e.b.id, e.jobs.length])).toEqual([["a", 2], ["c", 1]]);
    expect(groupJobs(day.flatMap((e) => e.jobs), "who").map((g) => [g.name, g.events])).toEqual([["Not assigned yet", 1], ["Flora", 2]]);
  });
  it("writes a job sheet without money or customer phone numbers", () => {
    const t = jobSheetText("Flora", "9 Feb", allJobs(make()).filter((j) => j.payeeId === "v1"), "Nandan Events");
    expect(t).toContain("15:00 - Stage");
    expect(t).toContain("Ravi home");
    expect(t).not.toMatch(/5000|5,000|3000|₹|99999/);
  });
  it("uses the hall booked that day for a function without its own hall, and home on other days", () => {
    const d = make();
    d.halls.h = { id: "h", name: "Kalyana Mandapam" } as DB["halls"][string];
    d.bookings.a.items.push(li({ cat: "Hall", hallId: "h", vendorId: "", fn: "Muhurtham" }));
    d.bookings.a.functions.push({ name: "Reception", date: "2027-02-10", time: "19:00" });
    expect(["Reception", "Haldi"].map((f) => placeOf(d, d.bookings.a, f))).toEqual(["Kalyana Mandapam", "Ravi home"]);
  });
  it("warns on Today about clashes and unconfirmed jobs", () => {
    const p = todayPlan(make(), "2027-02-01");
    expect([p.clashes.length, p.unready.map((j) => j.i.name)]).toEqual([1, ["Photos"]]);
  });
});

describe("paying a vendor across events", () => {
  it("gathers bills per vendor and uses the promised date", () => {
    const [g] = duesByPayee(payables(make()), "2027-02-01");
    expect([g.name, g.amount, g.overdue, g.nextDue]).toEqual(["Flora", 8000, 3000, "2027-01-20"]);
  });
  it("pays the earliest bill first and never more than owed", () => {
    const rows = payables(make());
    expect(spreadPayment(rows, 4000.5).parts.map((p) => [p.row.b!.id, p.amount])).toEqual([["c", 3000], ["a", 1000.5]]);
    expect(spreadPayment(rows, 9000)).toMatchObject({ left: 1000 });
  });
  it("recalculates when payments change", () => {
    const d = make();
    expect(financeOf(d, d.bookings.a).vendorBalance).toBe(5000);
    const next = { ...d, vpayments: { p: vp({ amount: 2000 }) } };
    expect(financeOf(next, d.bookings.a).vendorBalance).toBe(3000);
    expect(financeOf(d, d.bookings.a).vendorBalance).toBe(5000);
  });
});
