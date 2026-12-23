import { jobDates } from "./jobs";
import type { Booking, DB, Message, VendorLink } from "./types";

/** One chat: with the client of an event (vendorId ""), or with one vendor about that event. */
export interface Thread {
  key: string;
  b: Booking;
  vendorId: string;
  name: string;
  phone: string;
  last?: Message;
  /** Their messages nobody on the team has opened yet. */
  unread: number;
}

export const threadKey = (bookingId: string, vendorId = "") => `${bookingId}|${vendorId}`;

export const messagesOf = (db: DB, bookingId: string, vendorId = ""): Message[] =>
  Object.values(db.messages)
    .filter((m) => m.bookingId === bookingId && m.vendorId === vendorId)
    .sort((x, y) => x.at.localeCompare(y.at) || x.id.localeCompare(y.id));

export const isUnread = (m: Message) => m.side === "guest" && !m.readAt;
export const unreadTotal = (db: DB) => Object.values(db.messages).filter((m) => isUnread(m) && db.bookings[m.bookingId]).length;

/** Vendors on an event, in the order they appear. Halls and our own team have no link. */
export const eventVendors = (b: Booking): string[] => [...new Set(b.items.map((i) => i.vendorId).filter((v) => v && v !== "self"))];

/** Their private pages only work while the event is confirmed and running. */
export const chatOpen = (b: Booking, vendorId = "") => !b.draft && b.status === "active" && (vendorId ? eventVendors(b).includes(vendorId) : !!b.trackToken && !b.trackClosed);

/** Every chat of one event: the client, the vendors on it, and past vendors who wrote something. */
export function eventThreads(db: DB, b: Booking): Thread[] {
  const mine = Object.values(db.messages).filter((m) => m.bookingId === b.id);
  const ids = ["", ...new Set([...eventVendors(b), ...mine.map((m) => m.vendorId).filter(Boolean)])];
  return ids.map((vendorId) => {
    const msgs = mine.filter((m) => m.vendorId === vendorId);
    const who = vendorId ? db.vendors[vendorId] : b.customer;
    return {
      key: threadKey(b.id, vendorId), b, vendorId,
      name: who?.name || (vendorId ? "Removed vendor" : "Client"),
      phone: who?.phone || "",
      last: msgs.reduce<Message | undefined>((a, m) => (!a || m.at > a.at ? m : a), undefined),
      unread: msgs.filter(isUnread).length,
    };
  });
}

/** Chats that have started, across all events: unread first, then the newest. */
export function inbox(db: DB): Thread[] {
  const ids = new Set(Object.values(db.messages).map((m) => m.bookingId));
  return [...ids]
    .flatMap((id) => (db.bookings[id] ? eventThreads(db, db.bookings[id]) : []))
    .filter((t) => t.last)
    .sort((x, y) => Number(y.unread > 0) - Number(x.unread > 0) || y.last!.at.localeCompare(x.last!.at));
}

export const linkOf = (db: DB, bookingId: string, vendorId: string): VendorLink | undefined => Object.values(db.links).find((l) => l.bookingId === bookingId && l.vendorId === vendorId);

export type LinkState = "none" | "sent" | "opened" | "yes" | "no" | "again";
export const LINK_STATE: Record<LinkState, { label: string; tone: "mute" | "warn" | "ok" | "bad" | "info" }> = {
  none: { label: "Job link not sent", tone: "mute" },
  sent: { label: "Link made, not opened", tone: "warn" },
  opened: { label: "Opened, no answer yet", tone: "warn" },
  yes: { label: "Vendor confirmed", tone: "ok" },
  no: { label: "Can't come", tone: "bad" },
  again: { label: "Date changed, ask again", tone: "bad" },
};

/** Where a vendor stands. An answer given for other dates no longer counts. */
export function linkState(b: Booking, vendorId: string, l?: VendorLink): LinkState {
  if (!l) return "none";
  if (l.reply) {
    const now = [...new Set(b.items.filter((i) => i.vendorId === vendorId).flatMap((i) => jobDates(b, i)))].sort();
    if (now.join() !== [...l.repliedDates].sort().join()) return "again";
    return l.reply;
  }
  return l.openedAt ? "opened" : "sent";
}

export interface VendorProblem {
  b: Booking;
  vendorId: string;
  name: string;
  state: "no" | "again";
}
/** Vendors who said no, or whose date moved after they said yes, on running events. */
export const vendorProblems = (db: DB): VendorProblem[] =>
  Object.values(db.links).flatMap((l) => {
    const b = db.bookings[l.bookingId];
    if (!b || !chatOpen(b, l.vendorId)) return [];
    const state = linkState(b, l.vendorId, l);
    return state === "no" || state === "again" ? [{ b, vendorId: l.vendorId, name: db.vendors[l.vendorId]?.name || "Vendor", state }] : [];
  });
