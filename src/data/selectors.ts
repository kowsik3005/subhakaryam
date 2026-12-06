import { isActive } from "../domain/journey";
import { financeOf } from "../domain/finance";
import { netAmounts, paymentsFor, vendorDue, vendorLines } from "../domain/money";
import type { Booking, Collection, DB, Hold, LineItem } from "../domain/types";

export const list = <C extends Collection>(db: DB, col: C): DB[C][string][] => Object.values(db[col]) as DB[C][string][];

export const bookingPayments = (db: DB, id: string) => paymentsFor(id, list(db, "payments"));
/** Money the client has paid us, net of refunds. */
export const received = (db: DB, id: string) => netAmounts(bookingPayments(db, id));
export const bookingVendorLines = (db: DB, b: Booking) => vendorLines(b, list(db, "vpayments"));
export const bookingVendorDue = (db: DB, b: Booking) => vendorDue(bookingVendorLines(db, b));
/** What the client still owes (0 for a cancelled event: we only keep what was paid). */
export const pending = (db: DB, b: Booking) => Math.max(0, financeOf(db, b).clientBalance);

/** Halls booked through hall services (in programme order), else the customer's own place. */
export const venueName = (db: DB, b: Booking) => {
  const halls = [...new Set(b.items.filter((i) => i.cat === "Hall" && i.hallId).map((i) => db.halls[i.hallId!]?.name).filter(Boolean))];
  if (!halls.length && b.hallId && db.halls[b.hallId]) halls.push(db.halls[b.hallId].name);
  return halls.join(", ") || b.venue || "";
};
export const vendorName = (db: DB) => (id: string) => db.vendors[id]?.name;
/** Who delivers a service: the hall for hall lines, else the vendor. */
export const payeeName = (db: DB) => (i: LineItem) => (i.cat === "Hall" ? (i.hallId ? db.halls[i.hallId]?.name : undefined) : db.vendors[i.vendorId]?.name);

export const holdKey = (hallId: string, date: string) => `${hallId}_${date}`;
export const holdOf = (db: DB, hallId: string, date: string): Hold | undefined => db.holds[holdKey(hallId, date)];
/** The hold blocking this hall on this date for anyone but `exceptBooking`. */
export const hallBusy = (db: DB, hallId: string, date: string, exceptBooking = ""): Hold | undefined => {
  const h = holdOf(db, hallId, date);
  return h && h.bookingId !== exceptBooking ? h : undefined;
};

/** Other active bookings on the same date that already use this vendor. */
export const vendorBusy = (db: DB, vendorId: string, date: string, exceptBooking = ""): Booking[] =>
  vendorId && date
    ? list(db, "bookings").filter((o) => o.id !== exceptBooking && o.status !== "cancelled" && o.date === date && o.items.some((i) => i.vendorId === vendorId))
    : [];

export const activeBookings = (db: DB) => list(db, "bookings").filter(isActive).sort((a, b) => (a.date || "9").localeCompare(b.date || "9"));
