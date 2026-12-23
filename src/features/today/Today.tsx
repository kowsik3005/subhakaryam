import { AlertTriangle, ArrowRight, CalendarPlus, Check, HandCoins, ListPlus, MapPin, MessageCircle, MessagesSquare, MessageSquarePlus, Phone, Truck } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useOps } from "../../data/ops";
import { activeBookings } from "../../data/selectors";
import { useStore } from "../../data/store";
import { unreadTotal, vendorProblems } from "../../domain/chat";
import { addDays, fmtDate, fmtShort, rupees, today, waLink } from "../../domain/format";
import { todayPlan } from "../../domain/today";
import type { Booking } from "../../domain/types";
import { Button, LinkButton, cx } from "../../ui/kit";
import { useQuick } from "../quick/QuickActions";
import { bookingInfo, useRunAction } from "../shared";

const nameOf = (b: Booking) => b.title || [b.customer?.name, b.type].filter(Boolean).join(" · ") || b.code;

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function dueLabel(due: string, on: string) {
  if (due < on) return `Overdue · ${fmtShort(due)}`;
  if (due === on) return "Today";
  if (due === addDays(on, 1)) return "Tomorrow";
  return fmtShort(due);
}

/**
 * The first screen: what needs doing today across every event, each with the one button that does it.
 * It only reads the stored records; every change goes through the same actions the event page uses.
 */
export default function Today() {
  const { db, repo, canEdit, canMoney, put, member, me } = useStore();
  const ops = useOps();
  const quick = useQuick();
  const nav = useNavigate();
  const run = useRunAction();
  const on = today();
  const plan = useMemo(() => todayPlan(db, on), [db, on]);
  const brand = db.settings.name || "Nandan Events";
  const first = (member?.name || me || "").split(/[ @]/)[0];

  // Events coming up in the next 30 days that still have an open next step.
  const steps = useMemo(
    () =>
      activeBookings(db)
        .filter((b) => !b.draft && (!b.date || b.date <= addDays(on, 45)))
        .map((b) => ({ b, next: bookingInfo(db, b).next }))
        .filter((x) => !!x.next?.button)
        .slice(0, 6),
    [db, on],
  );

  const collectTotal = plan.collect.reduce((s, r) => s + (r.overdue || r.due), 0);
  const payTotal = plan.pay.reduce((s, p) => s + p.amount, 0);
  const unread = repo.features.chat ? unreadTotal(db) : 0;
  const problems = repo.features.chat ? vendorProblems(db) : [];
  const nothing = !unread && !problems.length && !plan.ground.length && !plan.tasks.length && !plan.collect.length && !plan.pay.length && !plan.call.length && !plan.unready.length && !plan.clashes.length;

  return (
    <div className="animate-rise pb-6">
      <header className="px-4 pb-4 pt-6 sm:px-6 lg:pt-8">
        <p className="text-[14px] font-medium text-gold-deep">{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</p>
        <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight sm:text-[32px]">
          {greeting()}
          {first ? `, ${first}` : ""}
        </h1>
        <p className="mt-1 text-[15px] text-soft">{nothing ? "Nothing needs you right now. Everything is on track." : "Here is everything that needs you today, across all your events."}</p>
      </header>

      {canEdit && (
        <div className="grid grid-cols-3 gap-2.5 px-4 sm:px-6">
          <BigAction icon={CalendarPlus} label="New event" onClick={() => nav("/new")} primary />
          <BigAction icon={MessageSquarePlus} label="Add enquiry" onClick={() => quick.open("enquiry")} />
          {canMoney ? <BigAction icon={HandCoins} label="Record payment" onClick={() => quick.open("payment")} /> : <BigAction icon={ListPlus} label="Add task" onClick={() => quick.open("task")} />}
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2.5 px-4 sm:grid-cols-4 sm:px-6">
        <Count href="#ground" n={plan.ground.length} label="Events today & tomorrow" />
        <Count href="#todo" n={plan.tasks.length} label="Tasks due" tone={plan.tasks.some((t) => t.overdue) ? "bad" : undefined} />
        {canMoney && <Count href="#collect" n={rupees(collectTotal)} label="To collect" tone={plan.collect.some((r) => r.overdue > 0) ? "bad" : undefined} />}
        {canMoney && <Count href="#pay" n={rupees(payTotal)} label="To pay vendors" />}
        {!canMoney && <Count href="#call" n={plan.call.length} label="New enquiries" />}
      </div>

      {(plan.clashes.length > 0 || plan.unready.length > 0 || unread > 0 || problems.length > 0) && (
        <div className="mt-4 grid gap-2 px-4 sm:px-6">
          {unread > 0 && (
            <Link to="/messages" className="flex items-center gap-2 rounded-xl bg-info-soft px-4 py-3 text-[14px] font-semibold text-info">
              <MessagesSquare className="h-4 w-4 flex-none" />
              <span className="flex-1">{unread} new message{unread === 1 ? "" : "s"} from clients and vendors</span>
              <ArrowRight className="h-4 w-4 flex-none" />
            </Link>
          )}
          {problems.map((p) => (
            <Link key={`${p.b.id}${p.vendorId}`} to={`/event/${p.b.id}?tab=vendors`} className="flex items-center gap-2 rounded-xl bg-bad-soft px-4 py-3 text-[14px] font-semibold text-bad">
              <AlertTriangle className="h-4 w-4 flex-none" />
              <span className="flex-1">{p.state === "no" ? `${p.name} can't come` : `Date changed: ask ${p.name} again`} · {nameOf(p.b)}</span>
              <ArrowRight className="h-4 w-4 flex-none" />
            </Link>
          ))}
          {plan.clashes.length > 0 && (
            <Link to="/work?tab=clashes" className="flex items-center gap-2 rounded-xl bg-bad-soft px-4 py-3 text-[14px] font-semibold text-bad">
              <AlertTriangle className="h-4 w-4 flex-none" />
              <span className="flex-1">{plan.clashes.length === 1 ? `${plan.clashes[0].name} is on more than one event on ${fmtShort(plan.clashes[0].date)}` : `${plan.clashes.length} vendor clashes: same vendor, same day, different events`}</span>
              <ArrowRight className="h-4 w-4 flex-none" />
            </Link>
          )}
          {plan.unready.length > 0 && (
            <Link to="/work?tab=jobs" className="flex items-center gap-2 rounded-xl bg-warn-soft px-4 py-3 text-[14px] font-semibold text-warn">
              <Truck className="h-4 w-4 flex-none" />
              <span className="flex-1">{plan.unready.length} vendor job{plan.unready.length === 1 ? "" : "s"} in the next 2 weeks not confirmed</span>
              <ArrowRight className="h-4 w-4 flex-none" />
            </Link>
          )}
        </div>
      )}

      <div className="mt-5 grid gap-4 px-4 sm:px-6 lg:grid-cols-2">
        <Section id="ground" title="On the ground" sub="Today and tomorrow" empty="No event or function today or tomorrow.">
          {plan.ground.map((g) => (
            <Row key={`${g.b.id}-${g.date}-${g.what}`}>
              <DateBadge date={g.date} on={on} />
              <div className="min-w-0 flex-1">
                <Link to={`/event/${g.b.id}`} className="block truncate text-[15px] font-semibold hover:underline">
                  {nameOf(g.b)}
                </Link>
                <p className="truncate text-[13px] text-soft">
                  {g.what}
                  {g.time ? ` · ${g.time}` : ""}
                </p>
                {(g.b.venue || g.b.address) && (
                  <p className="flex items-center gap-1 truncate text-[12.5px] text-mute">
                    <MapPin className="h-3.5 w-3.5 flex-none" />
                    {g.b.venue || g.b.address}
                  </p>
                )}
              </div>
              <ContactButtons phone={g.b.customer?.phone} text={`Namaskaram ${g.b.customer?.name || ""} garu, this is ${brand}.`} />
            </Row>
          ))}
        </Section>

        <Section
          id="todo"
          title="To do"
          sub="Due in the next 3 days"
          action={canEdit && <Button size="sm" variant="line" onClick={() => quick.open("task")}><ListPlus /> Add task</Button>}
          empty="No tasks due. Add one with Add task."
        >
          {plan.tasks.map(({ b, i, t, overdue }) => (
            <Row key={`${b.id}-${i}`}>
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => ops.toggleTask(b, i, true)}
                aria-label={`Mark "${t.title}" done`}
                className="grid h-9 w-9 flex-none place-items-center rounded-full border-2 border-line text-transparent transition hover:border-ok hover:bg-ok-soft hover:text-ok active:scale-95 disabled:opacity-50"
              >
                <Check className="h-5 w-5" />
              </button>
              <div className="min-w-0 flex-1">
                <b className="block text-[15px] font-semibold leading-snug">{t.title}</b>
                <p className="truncate text-[13px] text-soft">
                  <Link to={`/event/${b.id}?tab=tasks`} className="hover:underline">
                    {nameOf(b)}
                  </Link>
                  {t.assignee ? ` · ${t.assignee}` : ""}
                </p>
              </div>
              <span className={cx("flex-none rounded-full px-2 py-0.5 text-[12px] font-semibold", overdue ? "bg-bad-soft text-bad" : t.due === on ? "bg-gold-soft text-gold-deep" : "bg-raised text-soft")}>{dueLabel(t.due, on)}</span>
            </Row>
          ))}
        </Section>

        {canMoney && (
          <Section id="collect" title="Payments to collect" sub="Overdue or due this week" empty="No client payments due this week.">
            {plan.collect.map(({ b, due, overdue, nextDue }) => (
              <Row key={b.id}>
                <div className="min-w-0 flex-1">
                  <Link to={`/event/${b.id}?tab=payments`} className="block truncate text-[15px] font-semibold hover:underline">
                    {nameOf(b)}
                  </Link>
                  <p className="text-[13px] text-soft">
                    {overdue > 0 ? <span className="font-semibold text-bad">{rupees(overdue)} overdue</span> : <>{rupees(due)} due{nextDue ? ` by ${fmtShort(nextDue)}` : ""}</>}
                  </p>
                </div>
                <LinkButton
                  size="sm"
                  variant="line"
                  target="_blank"
                  rel="noopener"
                  href={waLink(b.customer.phone, `Namaskaram ${b.customer.name} garu, a gentle reminder from ${brand}: ${rupees(overdue || due)} is ${overdue ? "due" : "pending"} for your ${(b.type || "event").toLowerCase()}${b.date ? ` on ${fmtShort(b.date)}` : ""}. Thank you!`)}
                >
                  <MessageCircle /> Remind
                </LinkButton>
                <Button size="sm" variant="success" onClick={() => quick.open("payment", b.id)}>
                  <HandCoins /> Record
                </Button>
              </Row>
            ))}
          </Section>
        )}

        {canMoney && (
          <Section id="pay" title="Vendors to pay" sub="Due in the next 2 weeks" empty="No vendor or hall payments due soon.">
            {plan.pay.map((p) => (
              <Row key={p.key}>
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-[15px] font-semibold">{p.name}</b>
                  <p className="truncate text-[13px] text-soft">
                    {[p.services, p.b ? nameOf(p.b) : "General", p.due ? fmtShort(p.due) : ""].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <b className="tabular flex-none text-[15px]">{rupees(p.amount)}</b>
                {p.type === "expense" || !p.b ? (
                  <LinkButton size="sm" variant="line" href="/finance?tab=payables" onClick={(e) => { e.preventDefault(); nav("/finance?tab=payables"); }}>
                    Open
                  </LinkButton>
                ) : (
                  <Button size="sm" variant="gold" onClick={() => quick.open("payVendor", p.b!.id, p.id)}>
                    <Truck /> Pay
                  </Button>
                )}
              </Row>
            ))}
          </Section>
        )}

        <Section id="call" title="Enquiries to call back" sub="New and not contacted yet" action={<Link to="/enquiries" className="text-[13px] font-semibold text-gold-deep hover:underline">All enquiries</Link>} empty="No new enquiries waiting.">
          {plan.call.slice(0, 8).map((e) => (
            <Row key={e.id}>
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[15px] font-semibold">{e.name}</b>
                <p className="truncate text-[13px] text-soft">{[e.eventType, e.eventDate ? fmtDate(e.eventDate) : "", e.guests ? `${e.guests} guests` : ""].filter(Boolean).join(" · ")}</p>
              </div>
              <ContactButtons
                phone={e.phone}
                text={`Namaskaram ${e.name} garu, thank you for contacting ${brand} about your ${(e.eventType || "function").toLowerCase()}${e.eventDate ? ` on ${fmtDate(e.eventDate)}` : ""}.`}
                onContact={() => canEdit && put("enquiries", { ...e, status: "contacted" }, { quiet: true })}
              />
              {canEdit && (
                <Button size="sm" onClick={() => nav(`/new?from=${e.id}`)}>
                  Book
                </Button>
              )}
            </Row>
          ))}
        </Section>

        {steps.length > 0 && (
          <Section id="next" title="Next step for each event" sub="One tap moves each event forward" empty="">
            {steps.map(({ b, next }) => (
              <Row key={b.id}>
                <DateBadge date={b.date} on={on} />
                <div className="min-w-0 flex-1">
                  <Link to={`/event/${b.id}`} className="block truncate text-[15px] font-semibold hover:underline">
                    {nameOf(b)}
                  </Link>
                  <p className="truncate text-[13px] text-soft">{next.title}</p>
                </div>
                {canEdit && (
                  <Button size="sm" variant="line" onClick={() => run(b, next)}>
                    {next.button} <ArrowRight />
                  </Button>
                )}
              </Row>
            ))}
          </Section>
        )}
      </div>
    </div>
  );
}

function BigAction({ icon: Icon, label, onClick, primary }: { icon: typeof Check; label: string; onClick: () => void; primary?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx(
        "group flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-center text-[14px] font-semibold shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[.98]",
        primary ? "bg-brand text-onbrand" : "border border-line bg-surface text-ink hover:border-gold/60",
      )}
    >
      <Icon className={cx("h-6 w-6 transition group-hover:scale-110", primary ? "text-gold-light" : "text-gold-deep")} />
      {label}
    </button>
  );
}

function Count({ href, n, label, tone }: { href: string; n: ReactNode; label: string; tone?: "bad" }) {
  return (
    <a href={href} className="rounded-xl border border-line bg-surface px-3.5 py-3 transition hover:border-gold/60">
      <b className={cx("tabular block font-display text-[22px] font-semibold leading-tight", tone === "bad" && "text-bad")}>{n}</b>
      <span className="text-[12.5px] text-soft">{label}</span>
    </a>
  );
}

function Section({ id, title, sub, action, empty, children }: { id: string; title: string; sub?: string; action?: ReactNode; empty: string; children: ReactNode[] | ReactNode }) {
  const has = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <section id={id} className="animate-rise scroll-mt-20 overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_1px_2px_rgba(60,40,10,.04)]">
      <div className="flex items-center gap-2 border-b border-line/70 px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-[17px] font-semibold">{title}</h2>
          {sub && <p className="text-[12.5px] text-mute">{sub}</p>}
        </div>
        {action}
      </div>
      {has ? <div className="divide-y divide-line/70">{children}</div> : <p className="px-4 py-5 text-[14px] text-mute">{empty}</p>}
    </section>
  );
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3 px-4 py-3 transition hover:bg-raised/60 sm:flex-nowrap">{children}</div>;
}

function DateBadge({ date, on }: { date: string; on: string }) {
  if (!date) return null;
  const d = new Date(date + "T00:00:00");
  const isToday = date === on;
  return (
    <div className={cx("grid h-12 w-12 flex-none place-items-center rounded-xl text-center leading-none", isToday ? "bg-brand text-onbrand" : "bg-gold-soft text-gold-deep")}>
      <span>
        <b className="block text-[18px] font-semibold">{d.getDate()}</b>
        <span className="text-[10.5px] font-semibold uppercase tracking-wide">{isToday ? "Today" : d.toLocaleDateString("en-IN", { month: "short" })}</span>
      </span>
    </div>
  );
}

function ContactButtons({ phone, text, onContact }: { phone?: string; text: string; onContact?: () => void }) {
  if (!phone) return null;
  return (
    <div className="flex flex-none gap-1.5">
      <LinkButton size="sm" variant="line" href={`tel:${phone}`} onClick={onContact} aria-label="Call">
        <Phone />
      </LinkButton>
      <LinkButton size="sm" variant="success" target="_blank" rel="noopener" href={waLink(phone, text)} onClick={onContact} aria-label="WhatsApp">
        <MessageCircle />
      </LinkButton>
    </div>
  );
}
