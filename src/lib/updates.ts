import { fmtShort, rupees, today } from "../domain/format";
import type { TrackingUpdate } from "../domain/types";

export interface UpdateLine {
  text: string;
  detail: string;
  /** "Today", "Yesterday" or the date. */
  day: string;
}

const where = (fn?: string) => (!fn || fn === "Whole event" ? "your event" : fn);

function words(u: TrackingUpdate): [string, string?] | null {
  switch (u.kind) {
    case "ready": return [`${u.who} confirmed for ${where(u.fn)}`, u.name];
    case "payment": return [`${rupees(u.amount)} received`, "Thank you"];
    case "refund": return [`${rupees(u.amount)} returned to you`];
    case "task": return [`Done: ${u.name}`];
    case "added": return [`${u.name} added for ${where(u.fn)}`];
    case "removed": return [`${u.name} removed from ${where(u.fn)}`];
    case "date": return [`Event date is now ${fmtShort(u.date)}`];
    case "fn": return [`${u.fn} is now ${fmtShort(u.date)}${u.time ? ` at ${u.time}` : ""}`];
    case "fn_added": return [`${u.fn} added`, `${fmtShort(u.date)}${u.time ? ` at ${u.time}` : ""}`];
    case "place": return [`Place: ${u.name}`];
    case "plan": return ["Plan for the day is ready", "See it below"];
    case "plan_changed": return ["Plan for the day updated", "See it below"];
    case "agreed": return ["Plan and price shared with you"];
    case "signed": return ["Agreement confirmed"];
    case "booked": return ["Booking received"];
    case "done": return ["Your event is complete"];
    default: return null; // a newer database may send kinds this page does not know
  }
}

export function updateLines(list: TrackingUpdate[] = [], on: string = today()): UpdateLine[] {
  const yesterday = today(new Date(new Date(on + "T12:00:00").getTime() - 86_400_000));
  return list.flatMap((u) => {
    const w = words(u);
    if (!w) return [];
    const d = today(new Date(u.at));
    return [{ text: w[0], detail: w[1] || "", day: d >= on ? "Today" : d === yesterday ? "Yesterday" : fmtShort(d) }];
  });
}
