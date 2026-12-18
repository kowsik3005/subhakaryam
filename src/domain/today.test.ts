import { describe, expect, it } from "vitest";
import { EMPTY_DB } from "../data/repository";
import { DEFAULT_SETTINGS } from "./constants";
import { todayPlan } from "./today";
import type { Booking, DB, Enquiry } from "./types";

const bk = (x: Partial<Booking>): Booking => ({ id: "b", code: "", status: "active", type: "Wedding", title: "", draft: false, clientId: "", date: "", startTime: "", endTime: "", guests: 0, hallId: "", address: "", internalNotes: "", venue: "", customer: { name: "Ravi", phone: "" }, functions: [], items: [], discount: 0, schedule: [], agreement: {} as Booking["agreement"], extraTerms: "", trackToken: "", trackClosed: false, eventDone: false, tasks: [], runsheet: [], owner: "", createdAt: "", ...x });
const enq = (x: Partial<Enquiry>): Enquiry => ({ id: "e", name: "Sita", phone: "1", eventType: "Birthday", eventDate: "", guests: 0, area: "", needs: "", status: "new", createdAt: "", ...x });

function db(): DB {
  const d: DB = EMPTY_DB(DEFAULT_SETTINGS);
  d.bookings = {
    a: bk({
      id: "a",
      date: "2026-12-19",
      functions: [{ name: "Haldi", date: "2026-12-18", time: "10:00" }],
      tasks: [
        { title: "Old", due: "2026-12-10", done: false, customer: false },
        { title: "Done", due: "2026-12-18", done: true, customer: false },
        { title: "Soon", due: "2026-12-20", done: false, customer: false },
        { title: "Later", due: "2027-01-30", done: false, customer: false },
      ],
    }),
    x: bk({ id: "x", date: "2026-12-18", status: "cancelled", tasks: [{ title: "Ignore", due: "2026-12-18", done: false, customer: false }] }),
    d: bk({ id: "d", date: "2026-12-18", draft: true }),
  };
  d.enquiries = { n: enq({ id: "n", createdAt: "2026-12-17" }), m: enq({ id: "m", createdAt: "2026-12-18" }), c: enq({ id: "c", status: "contacted" }) };
  return d;
}

describe("todayPlan", () => {
  it("lists what is on the ground today and tomorrow, without drafts or cancelled events", () => {
    const p = todayPlan(db(), "2026-12-18");
    expect(p.ground.map((g) => `${g.date} ${g.what}`)).toEqual(["2026-12-18 Haldi", "2026-12-19 Event day"]);
  });
  it("lists overdue and near tasks with their index, skipping done and far ones", () => {
    const p = todayPlan(db(), "2026-12-18");
    expect(p.tasks.map((t) => [t.t.title, t.i, t.overdue])).toEqual([
      ["Old", 0, true],
      ["Soon", 2, false],
    ]);
  });
  it("lists only new enquiries, newest first", () => {
    expect(todayPlan(db(), "2026-12-18").call.map((e) => e.id)).toEqual(["m", "n"]);
  });
  it("never changes the data", () => {
    const d = db();
    const before = JSON.stringify(d);
    todayPlan(d, "2026-12-18");
    expect(JSON.stringify(d)).toBe(before);
  });
});
