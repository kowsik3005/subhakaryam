import { today } from "../domain/format";
import { bookingTotal, scheduleStatus, sumAmounts } from "../domain/money";
import type { TrackingView } from "../domain/types";

const READY = ["confirmed", "advance", "done", "self"];

export interface TrackingSummary {
  total: number;
  paid: number;
  balance: number;
  schedule: ReturnType<typeof scheduleStatus>;
  steps: { label: string; done: boolean }[];
  current: number;
  tasksDone: number;
  /** Set only when the total has changed since the agreement was signed (e.g. services added later). */
  priceChanged: boolean;
}

/** Derives everything the tracking page shows from the customer-safe view. */
export function summarize(d: TrackingView): TrackingSummary {
  const items = d.items || [];
  const total = bookingTotal({ items: items as never, discount: Number(d.discount) || 0 });
  const paid = sumAmounts(d.payments || []);
  const sentTotal = d.agreement?.sentTotal;
  const priceChanged = !!(sentTotal && Math.round(sentTotal) !== Math.round(total));
  const tasks = d.tasks || [];
  const tasksDone = tasks.filter((t) => t.done).length;
  const ready = items.filter((i) => READY.includes(i.vstatus)).length;
  const steps = [
    { label: "Booking received", done: true },
    { label: "Plan and price agreed", done: !!d.agreement?.sentAt },
    { label: "Agreement confirmed", done: !!d.agreement?.signedAt },
    { label: "Advance received", done: paid > 0 },
    { label: "Team arranged", done: items.length > 0 && ready === items.length },
    { label: "Preparations", done: tasks.length > 0 && tasksDone === tasks.length },
    { label: "Event day", done: !!d.eventDone },
    { label: "All settled", done: false },
  ];
  const current = steps.findIndex((s) => !s.done);
  return { total, paid, balance: Math.max(0, total - paid), schedule: scheduleStatus(d.schedule, paid, today()), steps, current, tasksDone, priceChanged };
}

export const isReady = (vstatus: string) => READY.includes(vstatus);

export async function fetchTracking(token: string, signal?: AbortSignal): Promise<TrackingView> {
  const r = await fetch(`/api/track/${encodeURIComponent(token)}`, { signal, headers: { accept: "application/json" } });
  if (r.status === 404) return { status: "invalid" };
  if (!r.ok) throw new Error(`Tracking request failed (${r.status})`);
  return (await r.json()) as TrackingView;
}
