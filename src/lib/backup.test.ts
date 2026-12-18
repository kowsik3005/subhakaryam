import { describe, expect, it } from "vitest";
import { EMPTY_DB } from "../data/repository";
import { backupName, backupPayload } from "./backup";

describe("backup", () => {
  it("keeps every record exactly and counts each collection", () => {
    const db = EMPTY_DB({ name: "Nandan Events" } as never);
    (db.bookings as Record<string, unknown>).b1 = { id: "b1", title: "Old wedding", total: 250000 };
    (db.payments as Record<string, unknown>).p1 = { id: "p1", bookingId: "b1", amount: 50000 };
    const b = backupPayload(db, "demo", new Date("2026-12-18T10:00:00Z"));
    expect(b.data).toEqual(db);
    expect(b.data).not.toBe(db);
    expect(b.counts.bookings).toBe(1);
    expect(b.counts.payments).toBe(1);
    expect(b.counts.clients).toBe(0);
    expect(backupName(new Date("2026-12-18T10:00:00Z"))).toBe("nandan-desk-backup-2026-12-18.json");
  });
});
