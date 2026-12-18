import { CalendarRange, Inbox, ListTodo, AlertTriangle, ArrowDownLeft, ArrowUpRight, CalendarPlus, ChevronRight, HandCoins, Lightbulb, Receipt, Truck } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { activeBookings, list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { businessFinance, financeOf, monthRange, monthly, type EventFinance } from "../../domain/finance";
import { addDays, daysUntil, fmtShort, rupees, today } from "../../domain/format";
import { agenda, type AgendaEntry } from "../../domain/agenda";
import type { Booking, DB } from "../../domain/types";
import { transactions } from "../../domain/ledger";
import { PageHead } from "../../layout/Shell";
import { MonthlyChart } from "../../ui/charts";
import { Button, Card, Chip, Empty, Progress, cx } from "../../ui/kit";
import { useQuick } from "../quick/QuickActions";
import { bookingInfo, useRunAction } from "../shared";

const TONE_DOT = { brand: "bg-brand", info: "bg-info", success: "bg-ok", danger: "bg-bad", warn: "bg-warn" } as const;

type Period = "all" | "year" | "month";
const PERIODS: { id: Period; label: string }[] = [
  { id: "all", label: "All events" },
  { id: "year", label: "This year" },
  { id: "month", label: "This month" },
];

export function Overview() {
  const { db, me, member, canMoney } = useStore();
  const quick = useQuick();
  const nav = useNavigate();
  const run = useRunAction();
  const [period, setPeriod] = useState<Period>("all");
  const now = today();
  const keep = (b: Booking) => (period === "all" ? true : period === "year" ? b.date.startsWith(now.slice(0, 4)) : b.date.startsWith(now.slice(0, 7)));
  const bf = useMemo(() => businessFinance(db, keep), [db, period]); // eslint-disable-line react-hooks/exhaustive-deps
  const months = useMemo(() => monthly(db, monthRange(now.slice(0, 7), -3, 3)), [db, now]);
  const live = useMemo(() => list(db, "bookings").filter((b) => !b.draft), [db]);
  const fin = useMemo(() => new Map(live.map((b) => [b.id, financeOf(db, b)])), [db, live]);

  const h = new Date().getHours();
  const name = (member?.name || me || "").split(" ")[0];
  const act = activeBookings(db).filter((b) => !b.draft);
  const upcoming = act.filter((b) => !b.date || b.date >= now).slice(0, 6);
  const actions = act.map((b) => ({ b, ...bookingInfo(db, b) })).filter((x) => x.next.button);
  const drafts = list(db, "bookings").filter((b) => b.draft && b.status !== "cancelled");

  return (
    <div className="animate-in">
      <PageHead
        kicker={new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        title={`Good ${h < 12 ? "morning" : h < 17 ? "afternoon" : "evening"}${name ? `, ${name}` : ""}`}
        sub={actions.length ? `${actions.length} event${actions.length > 1 ? "s" : ""} need${actions.length > 1 ? "" : "s"} attention.` : "Everything is on track."}
        action={
          <div className={cx("grid w-full gap-2 sm:flex sm:w-auto", canMoney ? "grid-cols-3" : "grid-cols-1")}>
            <Button variant="line" className="px-2" onClick={() => nav("/new")}>
              <CalendarPlus /> <span className="sm:hidden">Event</span>
              <span className="hidden sm:inline">New event</span>
            </Button>
            {canMoney && (
              <>
                <Button variant="line" className="px-2" onClick={() => quick.open("expense")}>
                  <Receipt /> <span className="sm:hidden">Expense</span>
                  <span className="hidden sm:inline">Add expense</span>
                </Button>
                <Button className="px-2" onClick={() => quick.open("payment")}>
                  <HandCoins /> <span className="sm:hidden">Payment</span>
                  <span className="hidden sm:inline">Record payment</span>
                </Button>
              </>
            )}
          </div>
        }
      />

      <AtAGlance db={db} canMoney={canMoney} />

      {upcoming[0] && <NextEvent b={upcoming[0]} f={fin.get(upcoming[0].id)!} />}

      <div className="flex flex-wrap items-center gap-2 px-4 pt-3 sm:px-6">
        {PERIODS.map((p) => (
          <Chip key={p.id} active={period === p.id} onClick={() => setPeriod(p.id)}>
            {p.label}
          </Chip>
        ))}
        <span className="text-[13px] text-mute">
          {bf.events} event{bf.events === 1 ? "" : "s"}
          {drafts.length > 0 && ` · ${drafts.length} draft${drafts.length > 1 ? "s" : ""} not counted`}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 px-4 pt-4 sm:px-6 lg:grid-cols-3">
        <StatGroup title="Client money">
          <Stat label="Total revenue" value={bf.contract} hint="Agreed value of all events" />
          <Stat label="Amount received" value={bf.received} hint={bf.contract ? `${Math.round((bf.received / bf.contract) * 100)}% collected` : "From clients"} tone="ok" />
          <Stat label="Outstanding from clients" value={bf.clientBalance} hint="Still to collect" tone={bf.clientBalance > 0 ? "warn" : undefined} to="/finance?tab=receivables" />
        </StatGroup>
        <StatGroup title="Costs">
          <Stat label="Vendor commitments" value={bf.vendorAgreed} hint={`${rupees(bf.vendorBalance)} still to pay`} to="/finance?tab=payables" />
          <Stat label="Actual expenses" value={bf.cashOut} hint="Paid out: vendors + expenses" />
          <Stat label="Overhead" value={bf.overhead} hint="General costs, not tied to an event" />
        </StatGroup>
        <StatGroup title="Profit">
          <Stat label="Expected profit" value={bf.expectedProfit} hint={bf.contract ? `${Math.round((bf.expectedProfit / bf.contract) * 1000) / 10}% margin · revenue − all planned costs` : "Revenue − all planned costs"} strong />
          <Stat label="Realized profit" value={bf.actualProfit} hint={`From ${bf.realizedEvents} event${bf.realizedEvents === 1 ? "" : "s"} already held, after overhead`} strong />
          <Stat label="Cash in hand from events" value={bf.cashPosition} hint="Received − paid out. Not profit." />
        </StatGroup>
      </div>

      <div className="px-4 pt-4 sm:px-6">
        <ThisWeek db={db} />
      </div>

      <div className="grid grid-cols-1 gap-4 px-4 pt-4 sm:px-6 lg:grid-cols-[1.35fr_1fr]">
        <Card title="Pending actions" action={actions.length > 6 && <Link to="/tasks" className="text-[13px] font-medium text-soft hover:text-ink">See all</Link>}>
          {actions.length ? (
            <div className="-my-1 divide-y divide-line">
              {actions.slice(0, 6).map(({ b, next }) => (
                <div key={b.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <span className={cx("h-2 w-2 flex-none rounded-full", TONE_DOT[next.tone])} />
                  <div className="min-w-0 flex-1">
                    <b className="block text-sm font-medium">{next.title}</b>
                    <Link to={`/event/${b.id}`} className="block truncate text-[13px] text-soft hover:text-ink">
                      {b.customer?.name} · {b.type}
                      {b.date ? ` · ${fmtShort(b.date)}` : ""}
                    </Link>
                  </div>
                  <Button variant="line" size="sm" onClick={() => run(b, next)}>
                    {next.button}
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <Empty>Nothing waiting on you.</Empty>
          )}
        </Card>

        <Card title="Upcoming events" action={<Link to="/events" className="text-[13px] font-medium text-soft hover:text-ink">All events</Link>}>
          {upcoming.length ? (
            <div className="-my-1 divide-y divide-line">
              {upcoming.map((b) => (
                <UpcomingRow key={b.id} b={b} f={fin.get(b.id)!} />
              ))}
            </div>
          ) : (
            <Empty>
              No upcoming events.{" "}
              <Link to="/new" className="font-medium text-ink underline">
                Create one
              </Link>
            </Empty>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 px-4 pt-4 sm:px-6 lg:grid-cols-[1.35fr_1fr]">
        <Card title="Business performance">
          <p className="-mt-2 mb-3 text-[13px] text-mute">Revenue and costs by the month the event is held, 3 months back and 3 ahead.</p>
          <MonthlyChart rows={months} />
        </Card>
        <Card title="Quick insights">
          <Insights db={db} fin={fin} />
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 px-4 pt-4 sm:px-6 lg:grid-cols-[1.35fr_1fr]">
        <Card title="Event profitability" action={<Link to="/reports" className="text-[13px] font-medium text-soft hover:text-ink">Reports</Link>}>
          <EventProfit db={db} fin={fin} />
        </Card>
        <Card title="Recent transactions" action={<Link to="/finance?tab=transactions" className="text-[13px] font-medium text-soft hover:text-ink">Ledger</Link>}>
          <Recent db={db} />
        </Card>
      </div>
    </div>
  );
}

/** The one event coming up soonest, with what is still to collect, to pay and to do. */
function NextEvent({ b, f }: { b: Booking; f: EventFinance }) {
  const { canMoney } = useStore();
  const quick = useQuick();
  const n = daysUntil(b.date);
  const when = n == null ? "Date not set" : n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`;
  const tasksLeft = b.tasks.filter((t) => !t.done).length;
  const collect = Math.max(0, f.clientBalance);
  const figures = [
    { label: "To collect from client", value: rupees(collect), tone: collect > 0 ? "text-warn" : "text-ok" },
    { label: "To pay vendors", value: rupees(f.vendorBalance), tone: f.vendorBalance > 0 ? "text-ink" : "text-ok" },
    { label: "Tasks left", value: String(tasksLeft), tone: tasksLeft > 0 ? "text-ink" : "text-ok" },
  ];
  return (
    <section className="card mx-4 mt-3 overflow-hidden sm:mx-6" aria-label="Next event">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <span className="rounded-md bg-brand px-2 py-0.5 text-[12px] font-semibold text-white">{when}</span>
        <Link to={`/event/${b.id}`} className="min-w-0 flex-1 hover:underline">
          <b className="block truncate text-[15px] font-semibold">Next event: {b.title || b.customer?.name}</b>
          <span className="block truncate text-[13px] text-soft">
            {b.type}
            {b.date ? ` · ${fmtShort(b.date)}` : ""}
            {b.guests ? ` · ${b.guests} guests` : ""}
          </span>
        </Link>
      </div>
      <div className="grid grid-cols-3 divide-x divide-line">
        {figures.map((x) => (
          <div key={x.label} className="px-3 py-3 sm:px-4">
            <span className="block text-[12px] text-soft">{x.label}</span>
            <b className={cx("tabular block text-lg font-semibold tracking-tight", x.tone)}>{x.value}</b>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 border-t border-line px-4 py-3">
        {canMoney && collect > 0 && (
          <Button size="sm" onClick={() => quick.open("payment", b.id)}>
            <HandCoins /> Record client payment
          </Button>
        )}
        {canMoney && f.vendorBalance > 0 && (
          <Button size="sm" variant="line" onClick={() => quick.open("payVendor", b.id)}>
            <Truck /> Pay a vendor
          </Button>
        )}
        <Link to={`/event/${b.id}`} className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-[13px] font-medium text-soft hover:text-ink">
          Open event <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}

function StatGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card overflow-hidden">
      <h2 className="border-b border-line px-4 py-2.5 text-[12px] font-medium uppercase tracking-wide text-mute">{title}</h2>
      <div className="divide-y divide-line">{children}</div>
    </section>
  );
}

function Stat({ label, value, hint, tone, strong, to }: { label: string; value: number; hint?: string; tone?: "ok" | "warn"; strong?: boolean; to?: string }) {
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] text-soft">{label}</span>
        {hint && <span className="block truncate text-xs text-mute">{hint}</span>}
      </span>
      <b className={cx("tabular whitespace-nowrap font-semibold tracking-tight", strong ? "text-xl" : "text-lg", value < 0 ? "text-bad" : tone === "ok" ? "text-ok" : tone === "warn" ? "text-warn" : "text-ink")}>{rupees(value)}</b>
      {to && <ChevronRight className="h-4 w-4 flex-none text-mute" />}
    </>
  );
  const cls = "flex items-center gap-3 px-4 py-3";
  return to ? (
    <Link to={to} className={cx(cls, "transition hover:bg-raised/60")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function UpcomingRow({ b, f }: { b: Booking; f: EventFinance }) {
  const n = daysUntil(b.date);
  const pct = f.contract ? (f.received / f.contract) * 100 : 0;
  return (
    <Link to={`/event/${b.id}`} className="flex items-center gap-3 py-2.5 transition hover:opacity-80">
      <span className="grid grid-cols-1 w-11 flex-none place-items-center rounded-lg border border-line py-1 text-center leading-tight">
        {b.date ? (
          <>
            <span className="text-[10px] font-medium uppercase text-mute">{new Date(`${b.date}T00:00:00`).toLocaleDateString("en-IN", { month: "short" })}</span>
            <span className="text-[15px] font-semibold">{b.date.slice(8)}</span>
          </>
        ) : (
          <span className="py-1 text-[10px] text-mute">No date</span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <b className="block truncate text-sm font-medium">{b.title || b.customer?.name}</b>
        <span className="block truncate text-xs text-soft">
          {b.type}
          {n != null && n >= 0 ? ` · ${n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`}` : ""}
        </span>
        <Progress value={pct} tone="ok" className="mt-1.5" />
      </span>
      <span className="text-right">
        <b className="tabular block text-sm font-semibold">{rupees(f.received)}</b>
        <span className="tabular block text-xs text-mute">of {rupees(f.contract)}</span>
      </span>
    </Link>
  );
}

function EventProfit({ db, fin }: { db: DB; fin: Map<string, EventFinance> }) {
  const rows = [...fin.entries()]
    .map(([id, f]) => ({ b: db.bookings[id], f }))
    .filter((r) => r.b && r.b.status !== "cancelled" && r.f.contract > 0)
    .sort((a, b) => (b.b.date || "").localeCompare(a.b.date || ""))
    .slice(0, 8);
  if (!rows.length) return <Empty>Profit per event shows here once events have prices.</Empty>;
  return (
    <div className="-mx-4 overflow-x-auto sm:-mx-5">
      <table className="w-full min-w-[480px] text-sm">
        <thead className="text-left text-xs text-mute">
          <tr>
            <th className="px-4 py-1.5 font-medium sm:px-5">Event</th>
            <th className="py-1.5 text-right font-medium">Revenue</th>
            <th className="py-1.5 text-right font-medium">Costs</th>
            <th className="py-1.5 text-right font-medium">Profit</th>
            <th className="px-4 py-1.5 text-right font-medium sm:px-5">Margin</th>
          </tr>
        </thead>
        <tbody className="tabular">
          {rows.map(({ b, f }) => (
            <tr key={b.id} className="border-t border-line">
              <td className="max-w-[180px] px-4 py-2 sm:px-5">
                <Link to={`/event/${b.id}`} className="block truncate font-medium hover:underline">
                  {b.title || b.customer.name}
                </Link>
                <span className="block text-xs text-mute">
                  {b.date ? fmtShort(b.date) : "No date"} · {f.realized ? "actual" : "expected"}
                </span>
              </td>
              <td className="py-2 text-right">{rupees(f.contract)}</td>
              <td className="py-2 text-right">{rupees(f.realized ? f.actualCost : f.expectedCost)}</td>
              <td className={cx("py-2 text-right font-semibold", (f.realized ? f.actualProfit : f.expectedProfit) < 0 && "text-bad")}>{rupees(f.realized ? f.actualProfit : f.expectedProfit)}</td>
              <td className="px-4 py-2 text-right text-soft sm:px-5">{f.realized ? f.actualMargin : f.margin}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


function Recent({ db }: { db: DB }) {
  const rows = transactions(db).slice(0, 7);
  if (!rows.length) return <Empty>Payments and expenses appear here as you record them.</Empty>;
  return (
    <div className="-my-1 divide-y divide-line">
      {rows.map((t) => {
        const inner = (
          <>
            <span className={cx("grid h-7 w-7 flex-none place-items-center rounded-md", t.dir === "in" ? "bg-ok-soft text-ok" : "bg-raised text-soft")}>
              {t.dir === "in" ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
            </span>
            <span className="min-w-0 flex-1">
              <b className="block truncate text-sm font-medium">{t.title}</b>
              <span className="block truncate text-xs text-mute">
                {fmtShort(t.date)} · {t.sub}
              </span>
            </span>
            <b className={cx("tabular whitespace-nowrap text-sm font-semibold", t.dir === "in" ? "text-ok" : "text-ink")}>
              {t.dir === "in" ? "+" : "−"}
              {rupees(t.amount)}
            </b>
          </>
        );
        return t.bookingId ? (
          <Link key={t.id} to={`/event/${t.bookingId}`} className="flex items-center gap-3 py-2 hover:opacity-80">
            {inner}
          </Link>
        ) : (
          <div key={t.id} className="flex items-center gap-3 py-2">
            {inner}
          </div>
        );
      })}
    </div>
  );
}

/** Plain-language observations computed from the records. Each links to where you'd act on it. */
function Insights({ db, fin }: { db: DB; fin: Map<string, EventFinance> }) {
  const now = today();
  const out: { text: string; to: string; warn?: boolean }[] = [];
  const evs = [...fin.entries()].map(([id, f]) => ({ b: db.bookings[id], f })).filter((r) => r.b && r.b.status !== "cancelled");

  const soonNoAdvance = evs.filter(({ b, f }) => b.status === "active" && b.date >= now && (daysUntil(b.date) ?? 99) <= 21 && f.contract > 0 && f.received <= 0);
  for (const { b } of soonNoAdvance.slice(0, 2)) out.push({ text: `${b.customer.name}'s ${b.type} is in ${daysUntil(b.date)} days and no advance has been received.`, to: `/event/${b.id}`, warn: true });

  const losing = evs.filter(({ f }) => f.contract > 0 && f.expectedProfit < 0);
  for (const { b, f } of losing.slice(0, 2)) out.push({ text: `${b.customer.name} · ${b.type} is expected to lose ${rupees(-f.expectedProfit)}. Check vendor prices.`, to: `/event/${b.id}`, warn: true });

  const over = evs.filter(({ f }) => f.vendorOverpaid > 0);
  if (over.length) out.push({ text: `${over.length} event${over.length > 1 ? "s have" : " has"} vendors paid more than agreed (${rupees(over.reduce((s, r) => s + r.f.vendorOverpaid, 0))} extra). Update the agreed price if the extra was expected.`, to: `/event/${over[0].b.id}?tab=vendors`, warn: true });

  const unpaidBills = Object.values(db.expenses).filter((e) => e.status === "unpaid");
  if (unpaidBills.length) out.push({ text: `${unpaidBills.length} expense bill${unpaidBills.length > 1 ? "s" : ""} still to pay, ${rupees(unpaidBills.reduce((s, e) => s + e.amount, 0))} in total.`, to: "/finance?tab=payables" });

  const withMargin = evs.filter(({ f }) => f.contract > 0);
  if (withMargin.length >= 2) {
    const best = withMargin.reduce((a, b) => (b.f.margin > a.f.margin ? b : a));
    out.push({ text: `Best margin: ${best.b.customer.name} · ${best.b.type} at ${best.f.margin}%.`, to: `/event/${best.b.id}` });
  }

  const cat = new Map<string, number>();
  for (const { b } of evs) for (const i of b.items) if (i.cost > 0) cat.set(i.cat, (cat.get(i.cat) || 0) + i.cost);
  const top = [...cat.entries()].sort((a, b) => b[1] - a[1])[0];
  if (top) out.push({ text: `Biggest cost area: ${top[0]} at ${rupees(top[1])} across events.`, to: "/reports" });

  const drafts = Object.values(db.bookings).filter((b) => b.draft && b.status !== "cancelled");
  if (drafts.length) out.push({ text: `${drafts.length} draft event${drafts.length > 1 ? "s" : ""} waiting to be confirmed.`, to: "/events?status=draft" });

  if (!out.length) return <Empty>Insights appear as you add events, payments and expenses.</Empty>;
  return (
    <ul className="-my-1 divide-y divide-line">
      {out.slice(0, 6).map((x) => (
        <li key={x.text}>
          <Link to={x.to} className="flex items-start gap-2.5 py-2.5 text-sm hover:opacity-80">
            {x.warn ? <AlertTriangle className="mt-0.5 h-4 w-4 flex-none text-warn" /> : <Lightbulb className="mt-0.5 h-4 w-4 flex-none text-mute" />}
            <span className="flex-1">{x.text}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The five numbers the owner asks about most, read from the stored records and never written back. */
function AtAGlance({ db, canMoney }: { db: DB; canMoney: boolean }) {
  const now = today();
  const ym = now.slice(0, 7);
  const weekEnd = addDays(now, 6);
  const all = useMemo(() => businessFinance(db), [db]);
  const monthEvents = Object.values(db.bookings).filter((b) => !b.draft && b.status !== "cancelled" && b.date?.startsWith(ym)).length;
  const openEnq = Object.values(db.enquiries).filter((e) => e.status === "new" || e.status === "contacted").length;
  const dueTasks = agenda(db, "0000-01-01", weekEnd).filter((x) => x.kind === "task").length;
  const tiles: { label: string; value: string; hint: string; to: string; tone?: "warn" | "brand" }[] = [
    { label: "Events this month", value: String(monthEvents), hint: new Date().toLocaleDateString("en-IN", { month: "long" }), to: "/calendar" },
    ...(canMoney
      ? [
          { label: "To collect from clients", value: rupees(all.clientBalance), hint: "All events", to: "/finance?tab=receivables", tone: all.clientBalance > 0 ? ("warn" as const) : undefined },
          { label: "To pay vendors", value: rupees(all.vendorBalance), hint: "All events", to: "/finance?tab=payables" },
        ]
      : []),
    { label: "Open enquiries", value: String(openEnq), hint: "New or contacted", to: "/clients?tab=enquiries", tone: openEnq > 0 ? ("brand" as const) : undefined },
    { label: "Tasks due", value: String(dueTasks), hint: "Overdue or this week", to: "/tasks", tone: dueTasks > 0 ? ("warn" as const) : undefined },
  ];
  return (
    <div className={cx("grid grid-cols-2 gap-2 px-4 pt-3 sm:px-6", canMoney ? "lg:grid-cols-5" : "sm:grid-cols-3")}>
      {tiles.map((t) => (
        <Link key={t.label} to={t.to} className="group rounded-xl border border-line bg-surface px-3.5 py-3 transition hover:border-brand/40 hover:shadow-sm">
          <span className="block text-[12.5px] font-medium text-mute">{t.label}</span>
          <b className={cx("mt-0.5 block text-[20px] font-semibold tabular-nums tracking-tight", t.tone === "warn" ? "text-warn" : t.tone === "brand" ? "text-brand" : "text-ink")}>{t.value}</b>
          <span className="block text-[12px] text-mute">{t.hint}</span>
        </Link>
      ))}
    </div>
  );
}

const KIND_DOT: Record<AgendaEntry["kind"], string> = { event: "bg-brand", function: "bg-gold", enquiry: "bg-info", task: "bg-mute" };
const KIND_ICON = { event: CalendarRange, function: CalendarRange, enquiry: Inbox, task: ListTodo } as const;

/** The next seven days: events, functions, tasks due and enquiry dates, one line each. */
function ThisWeek({ db }: { db: DB }) {
  const now = today();
  const items = useMemo(() => agenda(db, now, addDays(now, 6)), [db, now]);
  const days = [...new Set(items.map((x) => x.date))];
  return (
    <Card title="This week" action={<Link to="/calendar" className="text-[13px] font-medium text-soft hover:text-ink">Calendar</Link>}>
      {items.length ? (
        <div className="-mt-1 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {days.map((d) => {
            const n = daysUntil(d);
            return (
              <div key={d}>
                <p className="mb-1 text-[12.5px] font-semibold uppercase tracking-wide text-mute">
                  {n === 0 ? "Today" : n === 1 ? "Tomorrow" : new Date(d + "T00:00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" })}
                </p>
                <div className="grid gap-1">
                  {items
                    .filter((x) => x.date === d)
                    .map((x, i) => {
                      const Icon = KIND_ICON[x.kind];
                      return (
                        <Link key={i} to={x.to} className="flex items-start gap-2 rounded-md px-1.5 py-1 hover:bg-raised">
                          <span className={cx("mt-1.5 h-2 w-2 flex-none rounded-full", KIND_DOT[x.kind])} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium">
                              {x.title}
                              {x.draft && <span className="ml-1 text-xs font-normal text-mute">(draft)</span>}
                            </span>
                            {x.sub && <span className="block truncate text-[12.5px] text-soft">{x.sub}</span>}
                          </span>
                          <Icon className="mt-1 h-3.5 w-3.5 flex-none text-mute" />
                        </Link>
                      );
                    })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Empty>Nothing on the calendar for the next seven days.</Empty>
      )}
    </Card>
  );
}
