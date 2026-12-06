import { ArrowRight, CalendarDays, CheckCircle2, ClipboardList, Coins, FileText, Inbox, Settings, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import { activeBookings, bookingPayments } from "../../data/selectors";
import { useStore } from "../../data/store";
import { STEPS } from "../../domain/journey";
import { daysUntil, fmtShort, rupees, today } from "../../domain/format";
import { netAmounts, scheduleStatus } from "../../domain/money";
import type { ActionKind } from "../../domain/journey";
import { PageHead } from "../../layout/Shell";
import { Button, Card, Empty, Progress, cx } from "../../ui/kit";
import { bookingInfo, TONE_ICON_BG, useRunAction } from "../shared";

const ICON: Partial<Record<ActionKind, typeof Coins>> = {
  details: UserRound, service: ClipboardList, agreement: FileText, payment: Coins, payVendor: Coins,
  checklist: ClipboardList, task: CheckCircle2, dayplan: CalendarDays, eventDone: CheckCircle2, finish: CheckCircle2,
};

export function Today() {
  const { db, me } = useStore();
  const run = useRunAction();
  const act = activeBookings(db);
  const cards = act.map((b) => ({ b, ...bookingInfo(db, b) })).filter((x) => x.next.button);
  const now = today();
  const overdue = act.flatMap((b) =>
    scheduleStatus(b.schedule, netAmounts(bookingPayments(db, b.id)), now)
      .filter((r) => r.st === "over" || (r.st === "part" && r.due && r.due < now))
      .map((r) => ({ b, r })),
  );
  const monthIn = netAmounts(Object.values(db.payments).filter((p) => p.date?.startsWith(now.slice(0, 7))));
  const owed = act.reduce((s, b) => s + Math.max(0, bookingInfo(db, b).total - bookingInfo(db, b).got), 0);
  const h = new Date().getHours();
  const newEnq = Object.values(db.enquiries).filter((e) => e.status === "new").length;

  return (
    <div className="animate-in">
      <PageHead
        kicker={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
        title={`Good ${h < 12 ? "morning" : h < 17 ? "afternoon" : "evening"}${me ? `, ${me}` : ""}`}
        sub={cards.length ? `${cards.length} thing${cards.length > 1 ? "s" : ""} need you` : "Nothing pending. Start a new booking with the + button."}
        action={
          <div className="flex gap-2 lg:hidden">
            <Link to="/enquiries" aria-label="Enquiries" className="relative grid h-11 w-11 place-items-center rounded-full bg-surface text-soft shadow-card">
              <Inbox className="h-5 w-5" />
              {newEnq > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-bold text-white">{newEnq}</span>}
            </Link>
            <Link to="/settings" aria-label="Settings" className="grid h-11 w-11 place-items-center rounded-full bg-surface text-soft shadow-card">
              <Settings className="h-5 w-5" />
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 px-4 pt-3 sm:px-6 lg:grid-cols-4">
        {[
          ["Active events", String(act.length), ""],
          ["Received this month", rupees(monthIn), "text-ok"],
          ["Customers owe", rupees(owed), owed ? "text-bad" : ""],
          ["New enquiries", String(newEnq), newEnq ? "text-brand" : ""],
        ].map(([l, v, c]) => (
          <div key={l} className="card p-4">
            <span className="text-xs font-semibold text-soft">{l}</span>
            <b className={cx("tabular mt-1 block text-xl font-extrabold sm:text-2xl", c)}>{v}</b>
          </div>
        ))}
      </div>

      <div className="grid gap-6 px-4 pt-6 sm:px-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="min-w-0">
          <h2 className="mb-3 text-lg font-extrabold">Needs you</h2>
          <div className="grid gap-3">
            {cards.slice(0, 10).map(({ b, next }, i) => {
              const Icon = (next.kind && ICON[next.kind]) || ArrowRight;
              const sub = next.subtitle.split(" · ").filter((x) => x && x !== b.customer?.name).join(" · ");
              return (
                <div key={b.id} className="card flex flex-wrap items-center gap-3 p-4">
                  <span className={cx("grid h-11 w-11 flex-none place-items-center rounded-xl", TONE_ICON_BG[next.tone])}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block">{next.title}</b>
                    <span className="text-sm text-soft">
                      {sub && `${sub} · `}
                      <Link to={`/event/${b.id}`} className="font-semibold text-brand-ink hover:underline">
                        {b.customer?.name || "Booking"}
                      </Link>
                    </span>
                  </div>
                  <Button variant={i === 0 ? "primary" : "dark"} size="sm" className="w-full sm:w-auto" onClick={() => run(b, next)}>
                    {next.button}
                  </Button>
                </div>
              );
            })}
            {!cards.length && <Empty>You're all caught up.</Empty>}
          </div>
          {overdue.length > 0 && (
            <Card className="mt-4 border-bad/40" title={<span className="text-bad">Overdue payments</span>}>
              {overdue.map(({ b, r }) => (
                <Link key={b.id + r.label} to={`/event/${b.id}`} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0 hover:text-brand-ink">
                  <span className="flex-1 text-sm">
                    {b.customer?.name} · {r.label} <span className="text-mute">· due {fmtShort(r.due)}</span>
                  </span>
                  <b className="tabular">{rupees(r.amt - r.got)}</b>
                </Link>
              ))}
            </Card>
          )}
        </section>

        <section className="min-w-0">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-extrabold">Coming events</h2>
            <Link to="/events" className="text-sm font-bold text-brand-ink">
              See all
            </Link>
          </div>
          <div className="grid gap-3">
            {act.slice(0, 6).map((b, i) => {
              const { journey: j } = bookingInfo(db, b);
              const n = daysUntil(b.date);
              return (
                <Link key={b.id} to={`/event/${b.id}`} className={cx("card block p-4 transition hover:-translate-y-0.5 hover:shadow-pop", i === 0 && "border-brand/30 bg-brand-soft/40")}>
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-soft">
                    <span>{b.date ? fmtShort(b.date) : "Date not set"}</span>
                    {n != null && n >= 0 && <span className="rounded-full bg-raised px-2 py-0.5">{n === 0 ? "Today" : `${n} days`}</span>}
                  </div>
                  <b className="mt-1 block truncate text-[17px]">{b.customer?.name || "New booking"}</b>
                  <span className="text-sm text-soft">
                    {b.type} · Step {Math.min(8, j.current + 1)} of 8 · {STEPS[Math.min(7, j.current)]}
                  </span>
                  <Progress className="mt-3" value={(j.current / 8) * 100} />
                </Link>
              );
            })}
            {!act.length && <Empty>No events yet.</Empty>}
          </div>
        </section>
      </div>
    </div>
  );
}
