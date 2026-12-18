import { describe, expect, it } from "vitest";
import { enquiryMessage, enquirySchema, storedNeeds } from "../src/lib/enquiry";

const future = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);

describe("enquiry contract", () => {
  it("accepts a normal enquiry and cleans the phone number", () => {
    const r = enquirySchema.parse({ name: "Ravi", phone: "98480 12345", eventType: "Weddings", eventDate: future, guests: "300", area: "Kavali", hall: "No, we have our own place", needs: "Haldi and reception" });
    expect(r.phone).toBe("9848012345");
    expect(r.guests).toBe(300);
    expect(storedNeeds(r)).toBe("Hall: No, we have our own place\nHaldi and reception");
  });
  it("keeps the package and where they heard about us", () => {
    const r = enquirySchema.parse({ name: "Ravi", phone: "9848012345", eventType: "Weddings", eventDate: future, guests: 300, hall: "Not sure yet", pack: "Wedding", heard: "Instagram", needs: "Reception" });
    expect(storedNeeds(r)).toBe("Hall: Not sure yet\nPackage: Wedding\nHeard about us: Instagram\nReception");
    expect(enquiryMessage(r, "Nandan Events")).toContain("Heard about you: Instagram");
  });
  it("rejects past dates, short names and bad phones", () => {
    const r = enquirySchema.safeParse({ name: "R", phone: "123", eventType: "Weddings", eventDate: "2000-01-01", guests: 10 });
    expect(r.success).toBe(false);
    if (!r.success) expect(Object.keys(r.error.flatten().fieldErrors).sort()).toEqual(["eventDate", "name", "phone"]);
  });
  it("flags bots that fill the honeypot", () => {
    expect(enquirySchema.safeParse({ name: "Ravi", phone: "9848012345", eventType: "x", eventDate: future, guests: 10, website: "spam" }).success).toBe(false);
  });
});
