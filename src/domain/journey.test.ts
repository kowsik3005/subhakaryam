import { describe, expect, it } from "vitest";
import { journey, nextAction } from "./journey";
import { vendorLines } from "./money";
import { desiredHolds, nextBookingCode, standardTasks } from "./planning";
import type { Booking } from "./types";

const base: Booking = {
  id: "b1", code: "NE-2612-001", status: "active", type: "Wedding", date: "2099-03-01", guests: 300, hallId: "", venue: "Home",
  customer: { name: "Ravi", phone: "" }, functions: [], items: [], discount: 0, schedule: [], agreement: {}, extraTerms: "",
  trackToken: "", trackClosed: false, eventDone: false, tasks: [], runsheet: [], owner: "", createdAt: "",
  title: "", draft: false, clientId: "", startTime: "", endTime: "", address: "", internalNotes: "",
};
const item = { cat: "Decoration", name: "Stage", desc: "", qty: 1, rate: 1000, fn: "Whole event", vendorId: "", cost: 0, vstatus: "unassigned" as const };

describe("journey", () => {
  it("asks for services when the plan has none", () => {
    expect(journey(base, 0).current).toBe(1);
    expect(nextAction(base, 0, 0, () => undefined).kind).toBe("service");
  });
  it("moves to agreement, then advance", () => {
    const b = { ...base, items: [item] };
    expect(nextAction(b, 0, 0, () => undefined).kind).toBe("agreement");
    const sent = { ...b, agreement: { sentAt: "2026-01-01" } };
    expect(nextAction(sent, 0, 0, () => undefined)).toMatchObject({ kind: "payment", title: "Collect advance ₹1,000" });
  });
  it("asks for a hall per function when a hall service has none", () => {
    const hallLine = { ...item, cat: "Hall", name: "Hall", fn: "Reception" };
    const b = { ...base, items: [hallLine], functions: [{ name: "Reception", date: "2099-03-02", time: "19:00" }], agreement: { sentAt: "x" } };
    expect(nextAction(b, 1, 0, () => undefined)).toMatchObject({ kind: "service", title: "Choose a hall for Reception", button: "Choose hall" });
    const picked = { ...b, items: [{ ...hallLine, hallId: "h1", vstatus: "asked" as const }] };
    expect(nextAction(picked, 1, 0, () => "Hall A").title).toBe("Confirm Hall A with the hall manager");
  });
  it("points at the first unassigned service once paid", () => {
    const b = { ...base, items: [item], agreement: { sentAt: "x" } };
    expect(nextAction(b, 500, 0, () => undefined)).toMatchObject({ kind: "service", index: 0 });
  });
  it("is done only when finished", () => {
    expect(journey({ ...base, status: "finished" }, 0).done[7]).toBe(true);
  });
});

describe("hall calendar", () => {
  const hall = (fn: string, hallId: string, vstatus: "asked" | "confirmed") => ({ ...item, cat: "Hall", name: "Hall", fn, hallId, vstatus });
  const b: Booking = {
    ...base,
    date: "2099-03-02",
    functions: [
      { name: "Haldi", date: "2099-03-01", time: "10:00" },
      { name: "Reception", date: "2099-03-02", time: "19:00" },
    ],
  };
  it("holds each hall on its own function's date", () => {
    const h = desiredHolds({ ...b, items: [hall("Haldi", "h1", "asked"), hall("Reception", "h2", "confirmed")] });
    expect(h).toEqual([
      { hallId: "h1", date: "2099-03-01", state: "held" },
      { hallId: "h2", date: "2099-03-02", state: "booked" },
    ]);
  });
  it("releases everything when cancelled", () => {
    expect(desiredHolds({ ...b, status: "cancelled", items: [hall("Haldi", "h1", "asked")] })).toEqual([]);
  });
  it("releases a hall whose service was removed", () => {
    expect(desiredHolds({ ...b, hallId: "h9", items: [] })).toEqual([]);
  });
  it("splits vendor and hall payouts", () => {
    const lines = vendorLines({ id: "b1", items: [hall("Reception", "h2", "confirmed"), { ...item, vendorId: "v1", cost: 500 }].map((x) => ({ ...x, cost: x.cost || 1000 })) }, [
      { id: "p", bookingId: "b1", vendorId: "", hallId: "h2", amount: 400, date: "", mode: "UPI", kind: "part", ref: "", note: "", by: "", at: "" },
    ]);
    expect(lines.map((l) => [l.kind, l.vid, l.cost, l.paid])).toEqual([["hall", "h2", 1000, 400], ["vendor", "v1", 500, 0]]);
  });
});

describe("planning", () => {
  it("numbers bookings within the month", () => {
    expect(nextBookingCode(["NE-2612-001", "NE-2612-007", "NE-2611-020"], "2026-12-05")).toBe("NE-2612-008");
    expect(nextBookingCode([], "2027-01-01")).toBe("NE-2701-001");
  });
  it("only adds checklist steps that apply", () => {
    const t = standardTasks({ date: "2099-03-01", hallId: "", items: [item] });
    expect(t.some((x) => /Hall booked/.test(x.title))).toBe(false);
    expect(t.some((x) => /Decoration design/.test(x.title))).toBe(true);
    expect(t.some((x) => /Menu/.test(x.title))).toBe(false);
  });
});
