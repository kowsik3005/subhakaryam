import { describe, expect, it } from "vitest";
import { updateLines } from "./updates";

describe("latest updates", () => {
  it("says what changed in plain words, with the day", () => {
    const at = (d: string) => new Date(d + "T12:00:00").toISOString();
    const l = updateLines([
      { kind: "ready", at: at("2027-01-10"), who: "Lotus Decorators", fn: "Haldi", name: "Haldi setups" },
      { kind: "ready", at: at("2027-01-10"), who: "Photo B", fn: "Whole event", name: "Photos" },
      { kind: "payment", at: at("2027-01-09"), amount: 100000 },
      { kind: "refund", at: at("2027-01-01"), amount: 500 },
      { kind: "fn", at: at("2027-01-01"), fn: "Haldi", date: "2027-02-01", time: "10:30" },
      { kind: "something new", at: at("2027-01-01") },
    ], "2027-01-10");
    expect(l.map((x) => x.text)).toEqual(["Lotus Decorators confirmed for Haldi", "Photo B confirmed for your event", "₹1,00,000 received", "₹500 returned to you", expect.stringMatching(/^Haldi is now Mon.* at 10:30$/)]);
    expect(l.slice(0, 3).map((x) => x.day)).toEqual(["Today", "Today", "Yesterday"]);
  });
  it("shows nothing when the database has no updates yet", () => expect(updateLines(undefined)).toEqual([]));
});
