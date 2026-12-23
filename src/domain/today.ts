import { addDays } from "./format";
import { payables, receivables, type Payable, type Receivable } from "./ledger";
import { allJobs, vendorClashes, type Clash, type Job } from "./jobs";
import type { Booking, DB, Enquiry, Task } from "./types";

/**
 * Everything that needs doing today across all events, read straight from the stored records.
 * Nothing here writes back; marking a task done or recording a payment goes through the usual forms.
 */
export interface TaskRow {
  b: Booking;
  /** Index of the task in the booking's own list, so the existing toggle can be used. */
  i: number;
  t: Task;
  overdue: boolean;
}

export interface GroundRow {
  b: Booking;
  date: string;
  /** "Event" for the main day, or the function's name. */
  what: string;
  time: string;
}

export interface TodayPlan {
  ground: GroundRow[];
  tasks: TaskRow[];
  collect: Receivable[];
  pay: Payable[];
  call: Enquiry[];
  /** Services in the next two weeks with nobody assigned, or not confirmed yet. */
  unready: Job[];
  /** Vendors on two events the same day that nobody has checked. */
  clashes: Clash[];
}

const live = (b: Booking | undefined): b is Booking => !!b && !b.draft && b.status === "active";

export function todayPlan(db: DB, on: string, opts: { taskDays?: number; payDays?: number; collectDays?: number } = {}): TodayPlan {
  const tomorrow = addDays(on, 1);
  const taskTo = addDays(on, opts.taskDays ?? 3);
  const payTo = addDays(on, opts.payDays ?? 14);
  const collectTo = addDays(on, opts.collectDays ?? 7);
  const bookings = Object.values(db.bookings || {}).filter(live);

  const ground: GroundRow[] = [];
  for (const b of bookings) {
    if (b.date === on || b.date === tomorrow) ground.push({ b, date: b.date, what: "Event day", time: [b.startTime, b.endTime].filter(Boolean).join("–") });
    for (const f of b.functions || []) {
      if (f.date !== b.date && (f.date === on || f.date === tomorrow)) ground.push({ b, date: f.date, what: f.name || "Function", time: f.time || "" });
    }
  }
  ground.sort((x, y) => x.date.localeCompare(y.date) || x.time.localeCompare(y.time));

  const tasks: TaskRow[] = [];
  for (const b of bookings) {
    (b.tasks || []).forEach((t, i) => {
      if (t && !t.done && t.due && t.due <= taskTo) tasks.push({ b, i, t, overdue: t.due < on });
    });
  }
  const pr = { high: 0, normal: 1, low: 2 } as Record<string, number>;
  tasks.sort((x, y) => x.t.due.localeCompare(y.t.due) || (pr[x.t.priority || "normal"] ?? 1) - (pr[y.t.priority || "normal"] ?? 1));

  const collect = receivables(db, on).filter((r) => !r.b.draft && (r.overdue > 0 || (!!r.nextDue && r.nextDue <= collectTo)));
  const pay = payables(db).filter((p) => !p.b?.draft && (p.type === "expense" || (!!p.due && p.due <= payTo)));
  const call = Object.values(db.enquiries || {})
    .filter((e) => e && e.status === "new")
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  const jobs = allJobs(db);
  const jobsTo = addDays(on, 14);
  const unready = jobs.filter((j) => j.state !== "ready" && j.dates.some((d) => d >= on && d <= jobsTo));
  return { ground, tasks, collect, pay, call, unready, clashes: vendorClashes(jobs, on) };
}
