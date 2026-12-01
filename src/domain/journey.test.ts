import { describe, expect, it } from "vitest";
import { journey, nextAction } from "./journey";
import { nextBookingCode, standardTasks } from "./planning";
import type { Booking } from "./types";

const base: Booking = {
  id: "b1", code: "NE-2612-001", status: "active", type: "Wedding", date: "2099-03-01", guests: 300, hallId: "", venue: "Home",
  customer: { name: "Ravi", phone: "" }, functions: [], items: [], discount: 0, schedule: [], agreement: {}, extraTerms: "",
  trackToken: "", trackClosed: false, eventDone: false, tasks: [], runsheet: [], owner: "", createdAt: "",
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
  it("points at the first unassigned service once paid", () => {
    const b = { ...base, items: [item], agreement: { sentAt: "x" } };
    expect(nextAction(b, 500, 0, () => undefined)).toMatchObject({ kind: "service", index: 0 });
  });
  it("is done only when finished", () => {
    expect(journey({ ...base, status: "finished" }, 0).done[7]).toBe(true);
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
