import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useStore } from "../../data/store";
import { agenda, monthGrid, shiftMonth, type AgendaEntry } from "../../domain/agenda";
import { fmtLong, today } from "../../domain/format";
import { PageHead } from "../../layout/Shell";
import { Button, Card, Empty, cx } from "../../ui/kit";

const KIND: Record<AgendaEntry["kind"], { label: string; dot: string; chip: string }> = {
  event: { label: "Event", dot: "bg-brand", chip: "bg-brand text-onbrand" },
  function: { label: "Function", dot: "bg-gold", chip: "bg-gold/25 text-ink" },
  enquiry: { label: "Enquiry", dot: "bg-info", chip: "bg-info-soft text-info" },
  task: { label: "Task due", dot: "bg-mute", chip: "bg-raised text-soft" },
};
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Every event, function, open enquiry and task due, on one month, so many events can be run at once. */
export default function Calendar() {
  const { db, canEdit } = useStore();
  const nav = useNavigate();
  const now = today();
  const [ym, setYm] = useState(now.slice(0, 7));
  const [day, setDay] = useState(now);
  const grid = useMemo(() => monthGrid(ym), [ym]);
  const rows = useMemo(() => agenda(db, grid[0], grid[41]), [db, grid]);
  const byDay = useMemo(() => {
    const m = new Map<string, AgendaEntry[]>();
    for (const r of rows) m.set(r.date, [...(m.get(r.date) || []), r]);
    return m;
  }, [rows]);
  const monthEvents = rows.filter((r) => r.kind === "event" && r.date.startsWith(ym) && !r.draft).length;
  const label = new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  const picked = byDay.get(day) || [];

  return (
    <div className="animate-in">
      <PageHead
        kicker="All events at a glance"
        title="Calendar"
        sub={`${monthEvents} confirmed event${monthEvents === 1 ? "" : "s"} in ${label}`}
        action={
          canEdit && (
            <Button onClick={() => nav("/new")}>
              <Plus /> New event
            </Button>
          )
        }
      />
      <div className="grid grid-cols-1 gap-4 px-4 pb-10 pt-3 sm:px-6 lg:grid-cols-[1fr_320px]">
        <section className="card overflow-hidden" aria-label={label}>
          <header className="flex items-center gap-2 border-b border-line px-3 py-2.5">
            <button type="button" aria-label="Previous month" onClick={() => setYm(shiftMonth(ym, -1))} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-raised">
              <ChevronLeft className="h-5 w-5" />
            </button>
            <b className="flex-1 text-center text-[15px] font-semibold">{label}</b>
            <button type="button" aria-label="Next month" onClick={() => setYm(shiftMonth(ym, 1))} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-raised">
              <ChevronRight className="h-5 w-5" />
            </button>
            <Button
              size="sm"
              variant="line"
              onClick={() => {
                setYm(now.slice(0, 7));
                setDay(now);
              }}
            >
              Today
            </Button>
          </header>
          <div className="grid grid-cols-7 border-b border-line text-center text-[11px] font-medium uppercase tracking-wide text-mute">
            {WEEK.map((w) => (
              <span key={w} className="py-1.5">
                {w}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {grid.map((d) => {
              const items = byDay.get(d) || [];
              const out = !d.startsWith(ym);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDay(d)}
                  aria-pressed={d === day}
                  aria-label={`${fmtLong(d)}: ${items.length ? `${items.length} item${items.length > 1 ? "s" : ""}` : "nothing"}`}
                  className={cx(
                    "flex min-h-[64px] flex-col items-stretch gap-0.5 border-b border-r border-line p-1 text-left transition sm:min-h-[96px] sm:p-1.5",
                    out && "bg-raised/40 text-mute",
                    d === day ? "ring-2 ring-inset ring-brand" : "hover:bg-raised/60",
                  )}
                >
                  <span className={cx("grid h-6 w-6 place-items-center rounded-full text-[12px] font-semibold", d === now && "bg-brand text-onbrand")}>{Number(d.slice(8))}</span>
                  <span className="flex flex-wrap gap-0.5 sm:hidden">
                    {items.slice(0, 4).map((x, i) => (
                      <span key={i} className={cx("h-1.5 w-1.5 rounded-full", KIND[x.kind].dot)} />
                    ))}
                  </span>
                  <span className="hidden flex-col gap-0.5 sm:flex">
                    {items.slice(0, 3).map((x, i) => (
                      <span key={i} className={cx("truncate rounded px-1 py-px text-[11px] font-medium", KIND[x.kind].chip, x.draft && "opacity-60")}>
                        {x.title}
                      </span>
                    ))}
                    {items.length > 3 && <span className="px-1 text-[11px] text-mute">+{items.length - 3} more</span>}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-3 px-3 py-2.5 text-[12px] text-soft">
            {(Object.keys(KIND) as AgendaEntry["kind"][]).map((k) => (
              <span key={k} className="flex items-center gap-1.5">
                <span className={cx("h-2 w-2 rounded-full", KIND[k].dot)} /> {KIND[k].label}
              </span>
            ))}
          </div>
        </section>

        <Card title={fmtLong(day)}>
          {picked.length ? (
            <ul className="-my-1 divide-y divide-line">
              {picked.map((x, i) => (
                <li key={i}>
                  <Link to={x.to} className="flex items-start gap-2.5 py-2.5 hover:opacity-80">
                    <span className={cx("mt-1.5 h-2 w-2 flex-none rounded-full", KIND[x.kind].dot)} />
                    <span className="min-w-0 flex-1">
                      <b className="block text-sm font-medium">{x.title}</b>
                      <span className="block text-xs text-soft">
                        {KIND[x.kind].label}
                        {x.sub ? ` · ${x.sub}` : ""}
                        {x.draft ? " · draft" : ""}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nothing on this day.{canEdit && day >= now ? " It's free to book." : ""}</Empty>
          )}
        </Card>
      </div>
    </div>
  );
}
