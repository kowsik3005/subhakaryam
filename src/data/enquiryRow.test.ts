import { describe, expect, it } from "vitest";
import { newEnquiryRow } from "./supabaseRepo";

describe("newEnquiryRow", () => {
  it("fills every column for an enquiry the team adds by hand", () => {
    const row = newEnquiryRow({ id: "x", name: " Ravi ", phone: " 9876543210 ", eventType: "Wedding", eventDate: "", guests: 0, area: "Kavali", needs: "Decor", status: "new", createdAt: "2026-12-18T10:00:00Z", source: "Instagram" });
    expect(row).toEqual({ id: "x", name: "Ravi", phone: "9876543210", event_type: "Wedding", event_date: null, guests: 0, area: "Kavali", needs: "Decor", status: "new", source: "Instagram" });
  });
  it("never sends created_at, so the database stamps the time", () => {
    const row = newEnquiryRow({ id: "y", name: "A", phone: "123456", eventType: "", eventDate: "2027-01-05", guests: 50, area: "", needs: "", status: "new", createdAt: "" });
    expect(row).not.toHaveProperty("created_at");
    expect(row.source).toBe("other");
    expect(row.event_date).toBe("2027-01-05");
  });
});
