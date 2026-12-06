import { Building2, CalendarDays, Clock, Pencil, Plus, Users } from "lucide-react";
import { holdOf } from "../../data/selectors";
import { useStore } from "../../data/store";
import { VENDOR_STATUS } from "../../domain/constants";
import { fmtShort, rupees } from "../../domain/format";
import { lineTotal } from "../../domain/money";
import { itemDate } from "../../domain/planning";
import type { Booking, LineItem } from "../../domain/types";
import { Button, Dot, Empty, Pill, type PillTone, cx } from "../../ui/kit";

type Open = (o: { kind: "service" | "function"; index: number; fn?: string }) => void;

function status(db: ReturnType<typeof useStore>["db"], b: Booking, i: LineItem): { who: string; label: string; tone: PillTone; missing: boolean } {
  if (i.cat === "Hall") {
    if (!i.hallId) return { who: "Hall not chosen yet", label: "Choose hall", tone: "bad", missing: true };
    const hold = holdOf(db, i.hallId, itemDate(b, i));
    const booked = hold?.state === "booked";
    return { who: db.halls[i.hallId]?.name || "Hall", label: i.vstatus === "advance" ? "Advance paid" : i.vstatus === "done" ? "Done" : booked ? "Hall confirmed" : "Held for you", tone: booked || i.vstatus === "done" ? "ok" : "warn", missing: false };
  }
  const st = VENDOR_STATUS[i.vstatus] || VENDOR_STATUS.unassigned;
  const v = db.vendors[i.vendorId];
  return { who: i.vstatus === "self" ? "We do it" : v ? v.name : "Not assigned yet", label: st.label, tone: st.tone === "mute" ? "mute" : st.tone, missing: !v && i.vstatus !== "self" };
}

/**
 * The heart of an event: each function (Haldi, Mehendi, Reception…) with its date, time and
 * guests, the services booked for it, who delivers each one, and what that function costs.
 */
export function ProgrammeCard({ b, onOpen }: { b: Booking; onOpen: Open }) {
  const { db } = useStore();
  const groups = [
    ...b.functions.map((f, fi) => ({ key: f.name, fi, title: f.name, date: f.date || b.date, time: f.time, guests: f.guests || 0 })),
    { key: "Whole event", fi: -1, title: b.functions.length ? "For the whole event" : "Services", date: b.date, time: "", guests: 0 },
  ];
  const itemsOf = (name: string) => b.items.map((it, k) => ({ it, k })).filter(({ it }) => (it.fn || "Whole event") === name || (name === "Whole event" && !b.functions.some((f) => f.name === it.fn)));

  return (
    <section className="card p-4 sm:p-5">
      <header className="mb-1 flex items-center gap-2">
        <h3 className="flex-1 text-base font-semibold">Functions and services</h3>
        <Button variant="line" size="sm" onClick={() => onOpen({ kind: "function", index: -1 })}>
          <Plus /> Function
        </Button>
      </header>
      <p className="mb-3 text-sm text-soft">Add each function, then the services for it. A hall is a service too: choosing one books it for this customer.</p>

      <div className="grid grid-cols-1 gap-3">
        {groups.map((g) => {
          const rows = itemsOf(g.key);
          if (g.fi < 0 && !rows.length && b.functions.length) {
            return (
              <button key={g.key} onClick={() => onOpen({ kind: "service", index: -1, fn: "Whole event" })} className="rounded-lg border border-dashed border-line px-4 py-3 text-left text-sm text-soft hover:border-soft">
                <Plus className="mr-1 inline h-4 w-4" /> Add a service for the whole event (coordination, transport, printing…)
              </button>
            );
          }
          const sub = rows.reduce((s, { it }) => s + lineTotal(it), 0);
          return (
            <div key={g.key} className={cx("rounded-xl border border-line", g.fi >= 0 && "bg-raised/40")}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-4 py-3">
                <b className="text-[15px]">{g.title}</b>
                {g.fi >= 0 && (
                  <span className="flex flex-wrap items-center gap-x-3 text-xs font-semibold text-soft">
                    <span className="flex items-center gap-1">
                      <CalendarDays className="h-3.5 w-3.5" /> {g.date ? fmtShort(g.date) : "No date"}
                    </span>
                    {g.time && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> {g.time}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" /> {g.guests || b.guests || "?"} guests
                    </span>
                  </span>
                )}
                <span className="ml-auto flex items-center gap-1">
                  <b className="tabular text-sm">{rupees(sub)}</b>
                  {g.fi >= 0 && (
                    <button aria-label={`Edit ${g.title}`} onClick={() => onOpen({ kind: "function", index: g.fi })} className="grid grid-cols-1 h-8 w-8 place-items-center rounded-lg text-soft hover:bg-surface hover:text-ink">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                </span>
              </div>
              <div className="px-4">
                {rows.map(({ it, k }) => {
                  const st = status(db, b, it);
                  return (
                    <button key={k} className="flex w-full items-center gap-3 border-b border-line py-2.5 text-left last:border-0 hover:opacity-80" onClick={() => onOpen({ kind: "service", index: k })}>
                      {it.cat === "Hall" ? <Building2 className="h-4 w-4 flex-none text-soft" /> : <Dot tone={st.tone} />}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs text-soft">
                          {it.name}
                          {it.qty !== 1 && ` · ${it.qty} × ${rupees(it.rate)}`} · {rupees(lineTotal(it))}
                        </span>
                        <b className={cx("text-sm", st.missing && "text-bad")}>{st.who}</b>
                      </span>
                      <Pill tone={st.tone}>{st.label}</Pill>
                    </button>
                  );
                })}
                {!rows.length && <p className="py-3 text-sm text-soft">No services yet.</p>}
              </div>
              <div className="flex flex-wrap gap-2 px-4 pb-3 pt-1">
                <Button variant="ghost" size="sm" onClick={() => onOpen({ kind: "service", index: -1, fn: g.key })}>
                  <Plus /> Add service
                </Button>
              </div>
            </div>
          );
        })}
        {!b.functions.length && !b.items.length && <Empty>Start by adding the functions (Haldi, Mehendi, Reception…), or add services for a single-function event.</Empty>}
      </div>
    </section>
  );
}
