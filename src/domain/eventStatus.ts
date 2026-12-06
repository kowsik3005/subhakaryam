import { today } from "./format";
import type { Booking } from "./types";

export type EventStatus = "draft" | "upcoming" | "today" | "inProgress" | "completed" | "finished" | "cancelled" | "undated";

/**
 * One plain status for an event, from its stored state and date:
 * draft → upcoming/today → completed (held, still settling money) → finished (closed).
 */
export function eventStatus(b: Booking, on: string = today()): EventStatus {
  if (b.status === "cancelled") return "cancelled";
  if (b.status === "finished") return "finished";
  if (b.draft) return "draft";
  if (b.eventDone) return "completed";
  if (!b.date) return "undated";
  if (b.date === on) return "today";
  if (b.date < on) {
    // Functions after the main date mean the event is still going on.
    const last = b.functions.map((f) => f.date).filter(Boolean).sort().pop();
    return last && last >= on ? "inProgress" : "completed";
  }
  return "upcoming";
}

export const EVENT_STATUS: Record<EventStatus, { label: string; tone: "ok" | "warn" | "bad" | "mute" | "info" | "brand" }> = {
  draft: { label: "Draft", tone: "mute" },
  undated: { label: "Date not set", tone: "warn" },
  upcoming: { label: "Upcoming", tone: "info" },
  today: { label: "Today", tone: "brand" },
  inProgress: { label: "In progress", tone: "brand" },
  completed: { label: "Completed", tone: "ok" },
  finished: { label: "Closed", tone: "mute" },
  cancelled: { label: "Cancelled", tone: "bad" },
};
