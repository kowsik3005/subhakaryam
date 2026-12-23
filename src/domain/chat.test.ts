import { describe, expect, it } from "vitest";
import { EMPTY_DB } from "../data/repository";
import { chatOpen, eventThreads, inbox, linkState, unreadTotal, vendorProblems } from "./chat";
import { DEFAULT_SETTINGS } from "./constants";
import type { Booking, Message, VendorLink } from "./types";

const item = (fn: string, vendorId: string) => ({ name: "x", cat: "c", desc: "", qty: 1, rate: 1, cost: 1, fn, vendorId, vstatus: "asked" });
const booking = (over: Partial<Booking> = {}) =>
  ({ id: "b", status: "active", draft: false, trackClosed: false, trackToken: "t", date: "2027-03-10", customer: { name: "Sita", phone: "1" }, functions: [{ name: "Haldi", date: "2027-03-09", time: "" }], items: [item("Haldi", "v1"), item("Whole event", "v2"), item("Haldi", "self"), item("Haldi", "")], ...over }) as unknown as Booking;
const msg = (id: string, vendorId: string, side: Message["side"], at: string, readAt = ""): Message => ({ id, bookingId: "b", vendorId, side, text: id, by: "", at, readAt });
const link = (vendorId: string, over: Partial<VendorLink> = {}): VendorLink => ({ id: vendorId, bookingId: "b", vendorId, token: "t", reply: "", repliedAt: "", repliedDates: [], openedAt: "", ...over });
const vendor = (id: string) => ({ id, name: id.toUpperCase(), phone: "" }) as never;

describe("chats", () => {
  const db = { ...EMPTY_DB(DEFAULT_SETTINGS), bookings: { b: booking() }, vendors: { v1: vendor("v1"), v2: vendor("v2"), v9: vendor("v9") } };
  db.messages = { a: msg("a", "", "guest", "2027-01-01", "r"), b: msg("b", "", "team", "2027-01-05"), c: msg("c", "v2", "guest", "2027-01-02"), d: msg("d", "v9", "team", "2027-01-03") };
  it("lists the client, then the event's vendors, then past vendors who wrote", () => {
    expect(eventThreads(db, db.bookings.b).map((t) => [t.name, t.last?.id, t.unread])).toEqual([["Sita", "b", 0], ["V1", undefined, 0], ["V2", "c", 1], ["V9", "d", 0]]);
  });
  it("puts unread chats first and counts only their messages", () => {
    expect(inbox(db).map((t) => t.last!.id)).toEqual(["c", "b", "d"]);
    expect(unreadTotal(db)).toBe(1);
  });
  it("closes with the event, or when a vendor leaves it", () => {
    expect([chatOpen(booking()), chatOpen(booking(), "v1"), chatOpen(booking(), "v9"), chatOpen(booking({ draft: true })), chatOpen(booking({ trackClosed: true })), chatOpen(booking({ trackClosed: true }), "v1"), chatOpen(booking({ status: "finished" }), "v1")]).toEqual([true, true, false, false, false, true, false]);
  });
});

describe("vendor answers", () => {
  it("follows the link from made to answered, and asks again when a date moves", () => {
    const b = booking();
    expect(linkState(b, "v1")).toBe("none");
    expect(linkState(b, "v1", link("v1"))).toBe("sent");
    expect(linkState(b, "v1", link("v1", { openedAt: "x" }))).toBe("opened");
    expect(linkState(b, "v1", link("v1", { reply: "yes", repliedDates: ["2027-03-09"] }))).toBe("yes");
    expect(linkState(b, "v2", link("v2", { reply: "yes", repliedDates: ["2027-03-09", "2027-03-10"] }))).toBe("yes");
    expect(linkState(booking({ date: "2027-03-12" }), "v2", link("v2", { reply: "yes", repliedDates: ["2027-03-09", "2027-03-10"] }))).toBe("again");
  });
  it("reports who can't come on running events only", () => {
    const db = { ...EMPTY_DB(DEFAULT_SETTINGS), bookings: { b: booking() }, vendors: { v1: vendor("v1") }, links: { v1: link("v1", { reply: "no", repliedDates: ["2027-03-09"] }) } };
    expect(vendorProblems(db).map((p) => [p.name, p.state])).toEqual([["V1", "no"]]);
    expect(vendorProblems({ ...db, bookings: { b: booking({ status: "cancelled" }) } })).toEqual([]);
  });
});
