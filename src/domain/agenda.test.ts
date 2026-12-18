import { describe, expect, it } from "vitest";
import { EMPTY_DB } from "../data/repository";
import { DEFAULT_SETTINGS } from "./constants";
import { agenda, enquiryClashes, enquirySources, monthGrid, shiftMonth, enquiryReport } from "./agenda";
import type { Booking, DB, Enquiry } from "./types";

const bk = (x: Partial<Booking>): Booking => ({ id: "b", code: "", status: "active", type: "Wedding", title: "", draft: false, clientId: "", date: "", startTime: "", endTime: "", guests: 0, hallId: "", address: "", internalNotes: "", venue: "", customer: { name: "Ravi", phone: "" }, functions: [], items: [], discount: 0, schedule: [], agreement: {} as Booking["agreement"], extraTerms: "", trackToken: "", trackClosed: false, eventDone: false, tasks: [], runsheet: [], owner: "", createdAt: "", ...x });
const enq = (x: Partial<Enquiry>): Enquiry => ({ id: "e", name: "Sita", phone: "1", eventType: "Birthday", eventDate: "", guests: 0, area: "", needs: "", status: "new", createdAt: "", ...x });

function db(): DB {
  const d: DB = EMPTY_DB(DEFAULT_SETTINGS);
  d.bookings = {
    a: bk({ id: "a", date: "2026-12-20", functions: [{ name: "Haldi", date: "2026-12-19", time: "10:00" }], tasks: [{ title: "Confirm cake", due: "2026-12-19", done: false, customer: false }] }),
    c: bk({ id: "c", date: "2026-12-20", status: "cancelled" }),
    d: bk({ id: "d", date: "2026-12-22", draft: true }),
  };
  d.enquiries = { e1: enq({ id: "e1", eventDate: "2026-12-20" }), e2: enq({ id: "e2", eventDate: "2026-12-21", status: "closed", source: "Instagram" }), e3: enq({ id: "e3", status: "converted", source: "Instagram" }) };
  return d;
}

describe("agenda", () => {
  it("lists events, functions, tasks and open enquiries without cancelled events", () => {
    const before = JSON.stringify(db());
    const d = db();
    const rows = agenda(d, "2026-12-18", "2026-12-31");
    expect(rows.map((r) => `${r.date} ${r.kind}`)).toEqual(["2026-12-19 function", "2026-12-19 task", "2026-12-20 event", "2026-12-20 enquiry", "2026-12-22 event"]);
    expect(rows.at(-1)?.draft).toBe(true);
    expect(JSON.stringify(d)).toBe(before);
  });
  it("finds events already on an enquiry's date", () => {
    expect(enquiryClashes(db(), { eventDate: "2026-12-20" }).map((b) => b.id)).toEqual(["a"]);
    expect(enquiryClashes(db(), { eventDate: "2026-12-19" }).map((b) => b.id)).toEqual(["a"]);
    expect(enquiryClashes(db(), { eventDate: "" })).toEqual([]);
  });
  it("counts enquiry sources, older ones as Website", () => {
    expect(enquirySources(db())).toEqual([
      { source: "Instagram", total: 2, booked: 1 },
      { source: "Website", total: 1, booked: 0 },
    ]);
  });
  it("makes the enquiry source report table", () => {
    const t = enquiryReport(db(), { from: "", to: "" });
    expect(t.rows).toEqual([
      ["Instagram", 2, 1, "50%"],
      ["Website", 1, 0, "0%"],
    ]);
    expect(t.total).toEqual(["Total", 3, 1, "33%"]);
  });
  it("builds a Monday-first month grid", () => {
    const g = monthGrid("2026-12");
    expect(g).toHaveLength(42);
    expect(g[0]).toBe("2026-11-30");
    expect(g).toContain("2026-12-31");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });
});
