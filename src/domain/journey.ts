import { daysUntil, fmtShort, rupees, today } from "./format";
import { bookingTotal, scheduleStatus } from "./money";
import type { Booking, LineItem } from "./types";

export const STEPS = ["Enquiry", "Plan", "Agreement", "Advance", "Team", "Prepare", "Event day", "Settle"] as const;
export const STEPS_SHORT = ["Enquiry", "Plan", "Agree", "Advance", "Team", "Prepare", "Event", "Settle"] as const;

export const isAssigned = (i: LineItem): boolean => ["confirmed", "advance", "done", "self"].includes(i.vstatus);
export const isActive = (b: Booking): boolean => b.status !== "finished" && b.status !== "cancelled";

export interface Journey {
  done: boolean[];
  /** Index of the first unfinished step; 8 when everything is done. */
  current: number;
}

/** Where a booking stands across the eight steps from enquiry to settlement. */
export function journey(b: Booking, received: number): Journey {
  const it = b.items || [];
  const tk = b.tasks || [];
  const done = [
    !!b.customer?.name,
    !!(b.date && it.length),
    !!(b.agreement?.sentAt || b.agreement?.signedAt),
    received > 0,
    it.length > 0 && it.every(isAssigned),
    tk.length > 0 && tk.filter((t) => !b.date || !t.due || t.due <= b.date).every((t) => t.done),
    !!b.eventDone,
    b.status === "finished",
  ];
  const i = done.findIndex((x) => !x);
  return { done, current: i < 0 ? 8 : i };
}

export type ActionKind =
  | "details" | "service" | "agreement" | "payment" | "checklist" | "task"
  | "dayplan" | "eventDone" | "payVendor" | "finish";

export type Tone = "brand" | "info" | "success" | "danger" | "warn";

export interface NextAction {
  title: string;
  subtitle: string;
  button: string | null;
  kind?: ActionKind;
  /** Line item index for "service", task index for "task". */
  index?: number;
  tone: Tone;
}

/** The single most useful thing to do next on a booking. `nameOf` resolves a service's vendor or hall name. */
export function nextAction(b: Booking, received: number, vendorDueAmt: number, nameOf: (i: LineItem) => string | undefined): NextAction {
  if (b.status === "cancelled") return { title: "Cancelled", subtitle: "", button: null, tone: "info" };
  const { current } = journey(b, received);
  const T = bookingTotal(b);
  const it = b.items || [];
  const who = b.customer?.name || "";
  switch (current) {
    case 0:
      return { title: "Add customer details", subtitle: "Name and phone", button: "Add details", kind: "details", tone: "info" };
    case 1:
      if (!b.date) return { title: "Fix the date", subtitle: who, button: "Set date", kind: "details", tone: "info" };
      return { title: "Add services and price", subtitle: "Hall, decoration, photos, food…", button: "Add service", kind: "service", index: -1, tone: "info" };
    case 2:
      return { title: "Send the agreement", subtitle: `${rupees(T)} · ${who}`, button: "Send agreement", kind: "agreement", tone: "success" };
    case 3: {
      const r = scheduleStatus(b.schedule, received).find((x) => x.st !== "paid");
      return { title: `Collect advance ${rupees(r ? r.amt - r.got : T)}`, subtitle: who, button: "Record payment", kind: "payment", tone: "danger" };
    }
    case 4: {
      const idx = it.findIndex((x) => !isAssigned(x));
      const x = it[idx];
      const hall = x.cat === "Hall";
      const picked = hall ? !!x.hallId : !!x.vendorId;
      const nm = picked ? nameOf(x) : undefined;
      const where = x.fn && x.fn !== "Whole event" ? ` for ${x.fn}` : "";
      return {
        title: hall
          ? picked ? `Confirm ${nm || "hall"} with the hall manager` : `Choose a hall${where}`
          : picked ? `Confirm ${nm || "vendor"}` : `Assign ${x.cat && x.cat !== "Other" ? x.cat.toLowerCase() : x.name}${where}`,
        subtitle: `${x.name} · ${fmtShort(b.functions.find((f) => f.name === x.fn)?.date || b.date)}`,
        button: picked ? "Open" : hall ? "Choose hall" : "Choose person",
        kind: "service",
        index: idx,
        tone: "warn",
      };
    }
    case 5: {
      const tk = b.tasks || [];
      if (!tk.length) return { title: "Create the checklist", subtitle: "Standard steps, dated back from the event", button: "Create checklist", kind: "checklist", tone: "info" };
      const open = tk.map((t, i) => ({ t, i })).filter((x) => !x.t.done).sort((a, c) => (a.t.due || "9").localeCompare(c.t.due || "9"))[0];
      const late = !!open.t.due && open.t.due < today();
      return {
        title: open.t.title,
        subtitle: (open.t.due ? (late ? "Late · " : "Due ") + fmtShort(open.t.due) + " · " : "") + who,
        button: "Mark done",
        kind: "task",
        index: open.i,
        tone: late ? "danger" : "warn",
      };
    }
    case 6: {
      const n = daysUntil(b.date);
      if (n != null && n > 0) return { title: `Event in ${n} day${n > 1 ? "s" : ""}`, subtitle: "Prepare the day plan and share it", button: "Day plan", kind: "dayplan", tone: "info" };
      return { title: "Mark the event as done", subtitle: `${fmtShort(b.date)} · ${who}`, button: "Event done", kind: "eventDone", tone: "success" };
    }
    case 7:
      if (T - received > 0) return { title: `Collect balance ${rupees(T - received)}`, subtitle: who, button: "Record payment", kind: "payment", tone: "danger" };
      if (vendorDueAmt > 0) return { title: `Pay vendors ${rupees(vendorDueAmt)}`, subtitle: who, button: "Pay vendor", kind: "payVendor", tone: "warn" };
      return { title: "Finish and close the link", subtitle: "Everything is settled", button: "Finish event", kind: "finish", tone: "success" };
    default:
      return { title: "Finished", subtitle: "", button: null, tone: "success" };
  }
}
