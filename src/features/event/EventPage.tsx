import { ArrowLeft, HandCoins, ListPlus, MessageCircle, Pencil, Phone, Receipt, Truck } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { venueName } from "../../data/selectors";
import { useStore } from "../../data/store";
import { EVENT_STATUS, eventStatus } from "../../domain/eventStatus";
import { financeOf, PAYMENT_STATUS_LABEL, paymentStatus } from "../../domain/finance";
import { daysUntil, fmtShort, rupees, waLink } from "../../domain/format";
import { Empty, Pill, cx } from "../../ui/kit";
import { eventThreads } from "../../domain/chat";
import { EventChat } from "../chat/EventChat";
import { ExpenseSheet } from "../expenses/ExpenseSheet";
import { AgreementSheet, DetailsSheet, FinishSheet, FunctionSheet, PaySheet, PayVendorSheet, PlanSheet, RunSheet, ServiceSheet, TaskSheet } from "./sheets";
import { ExpensesTab, PaymentsTab, PnlTab, ServicesTab, SummaryTab, TasksTab, VendorsTab, type Open } from "./tabs";

/** One page, in the order a planner works through an event. Each name is also a jump link. */
const TABS = [
  ["summary", "Overview"],
  ["messages", "Messages"],
  ["tasks", "Tasks"],
  ["payments", "Client payments"],
  ["vendors", "Vendors"],
  ["services", "Functions & services"],
  ["expenses", "Expenses"],
  ["pnl", "Profit"],
] as const;
type Tab = (typeof TABS)[number][0];

/** Deep links (?do=…) from the dashboard and next-step buttons, mapped to a tab and a form. */
const DEEP: Record<string, { tab: Tab; open?: Open["kind"] }> = {
  details: { tab: "summary", open: "details" },
  service: { tab: "services", open: "service" },
  agreement: { tab: "summary", open: "agreement" },
  payment: { tab: "payments", open: "payment" },
  payVendor: { tab: "vendors", open: "payVendor" },
  checklist: { tab: "tasks" },
  task: { tab: "tasks", open: "task" },
  dayplan: { tab: "tasks", open: "dayplan" },
  finish: { tab: "summary", open: "finish" },
  expense: { tab: "expenses", open: "expense" },
};

export default function EventPage() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { db, repo, canMoney, canEdit } = useStore();
  const [open, setOpen] = useState<Open | null>(null);
  const b = db.bookings[id];
  const [tab, setTabState] = useState<Tab>("summary");
  const f = useMemo(() => (b ? financeOf(db, b) : null), [db, b]);
  const jumping = useRef(false);
  const jump = (t: Tab) => {
    setTabState(t);
    jumping.current = true;
    document.getElementById(`sec-${t}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => (jumping.current = false), 700);
  };

  // Older links open a tab (?tab=payments): on the one-page view they scroll to that section.
  useEffect(() => {
    const t = params.get("tab") as Tab | null;
    if (!t || !TABS.some(([x]) => x === t)) return;
    window.setTimeout(() => jump(t), 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.get("tab"), id]);

  // Highlight the section on screen in the jump bar.
  useEffect(() => {
    if (!b) return;
    const els = TABS.map(([t]) => document.getElementById(`sec-${t}`)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        if (jumping.current) return;
        const vis = entries.filter((e) => e.isIntersecting).sort((a, c) => a.boundingClientRect.top - c.boundingClientRect.top)[0];
        if (vis) setTabState(vis.target.id.replace("sec-", "") as Tab);
      },
      { rootMargin: "-120px 0px -55% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [b?.id, !!b]);

  useEffect(() => {
    const k = params.get("do");
    if (!k) return;
    const d = DEEP[k];
    const i = params.has("i") ? Number(params.get("i")) : -1;
    setParams(d && d.tab !== "summary" ? { tab: d.tab } : {}, { replace: true });
    if (d?.open === "service" || d?.open === "task") setOpen({ kind: d.open, index: i });
    else if (d?.open) setOpen({ kind: d.open } as Open);
  }, [params, setParams]);

  if (!b || !f)
    return (
      <div className="p-6">
        <Empty>
          Event not found.{" "}
          <Link to="/events" className="font-medium underline">
            All events
          </Link>
        </Empty>
      </div>
    );

  const chat = repo.features.chat && !b.draft;
  const unread = chat ? eventThreads(db, b).reduce((s, t) => s + t.unread, 0) : 0;
  const st = eventStatus(b);
  const ps = paymentStatus(f);
  const n = daysUntil(b.date);
  const close = () => setOpen(null);
  const venue = venueName(db, b);

  const owed = f.vendorBalance + f.expenseUnpaid;
  const cards: { label: string; value: number | null; sub: string; tone?: string; go: Tab }[] = [
    { label: "Event total", value: f.contract, sub: f.discount ? `after ${rupees(f.discount)} discount` : `${b.items.length} services`, go: "services" },
    { label: "Received", value: f.received, sub: f.contract ? `${Math.round((f.received / f.contract) * 100)}% collected` : "from the client", tone: "text-ok", go: "payments" },
    { label: f.clientBalance < 0 ? "Client paid extra" : "Client balance", value: Math.abs(f.clientBalance), sub: f.clientBalance > 0 ? "still to collect" : f.clientBalance < 0 ? "refund or add a service" : "fully paid", tone: f.clientBalance > 0 ? "text-warn" : "", go: "payments" },
    { label: "Owed to vendors", value: owed, sub: `${rupees(f.vendorPaid + f.expensePaid)} paid out so far`, tone: owed > 0 ? "text-warn" : "", go: "vendors" },
    f.realized
      ? { label: "Profit", value: f.actualProfit, sub: `${f.actualMargin}% margin, final`, go: "pnl" }
      : { label: "Expected profit", value: f.expectedProfit, sub: `${f.margin}% margin`, go: "pnl" },
  ];
  const phone = b.customer?.phone;
  const brand = db.settings.name || "Nandan Events";

  return (
    <div className="animate-in">
      <header className="px-4 pt-5 sm:px-6 lg:pt-7">
        <Link to="/events" className="inline-flex items-center gap-1 text-[13px] text-soft hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> All events
        </Link>
        <div className="mt-2 flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[26px] font-semibold leading-tight tracking-tight sm:text-[30px]">{b.title || `${b.customer.name}${b.type ? ` · ${b.type}` : ""}`}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[14px] text-soft">
              <span>{b.title ? `${b.customer.name} · ${b.type}` : b.customer.phone || "No phone"}</span>
              <span className="text-mute">·</span>
              <span>{b.date ? fmtShort(b.date) : "Date not set"}</span>
              {n != null && st === "upcoming" && <span className="font-semibold text-gold-deep">({n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`})</span>}
              {venue && (
                <>
                  <span className="text-mute">·</span>
                  <span className="truncate">{venue}</span>
                </>
              )}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Pill tone={EVENT_STATUS[st].tone}>{EVENT_STATUS[st].label}</Pill>
              {f.contract > 0 && <Pill tone={ps === "paid" ? "ok" : ps === "partial" ? "warn" : ps === "overpaid" ? "info" : "mute"}>{PAYMENT_STATUS_LABEL[ps]}</Pill>}
              <Pill>{b.code}</Pill>
              {!!b.guests && <Pill>{b.guests} guests</Pill>}
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
          {phone && (
            <>
              <ActionLink href={`tel:${phone}`} icon={Phone} label="Call" />
              <ActionLink href={waLink(phone, `Namaskaram ${b.customer.name} garu, this is ${brand}.`)} icon={MessageCircle} label="WhatsApp" external />
            </>
          )}
          {canMoney && !b.draft && b.status !== "cancelled" && (
            <>
              <Action icon={HandCoins} label="Record payment" onClick={() => setOpen({ kind: "payment" })} primary />
              <Action icon={Truck} label="Pay vendor" onClick={() => setOpen({ kind: "payVendor" })} />
              <Action icon={Receipt} label="Add expense" onClick={() => setOpen({ kind: "expense" })} />
            </>
          )}
          {canEdit && b.status !== "cancelled" && <Action icon={ListPlus} label="Add task" onClick={() => setOpen({ kind: "addTask" })} />}
          {canEdit && <Action icon={Pencil} label="Edit details" onClick={() => setOpen({ kind: "details" })} />}
        </div>
      </header>

      {/* A quote has no money yet: its estimate, just below, is what matters. */}
      {!b.draft && <div className="mx-4 mt-4 grid grid-cols-2 gap-2.5 sm:mx-6 sm:grid-cols-5">
        {cards.map((c, i) => (
          <button
            type="button"
            key={c.label}
            onClick={() => jump(c.go)}
            className={cx("press min-w-0 rounded-xl border border-line bg-surface px-3.5 py-3 text-left shadow-card hover:border-gold/60", i === cards.length - 1 && "col-span-2 sm:col-span-1")}
          >
            <span className="block truncate text-[12.5px] font-medium text-soft">{c.label}</span>
            <b className={cx("tabular block truncate font-display text-[21px] font-semibold tracking-tight", c.value != null && c.value < 0 ? "text-bad" : c.tone)}>{c.value == null ? "—" : rupees(c.value)}</b>
            <span className="block truncate text-[11.5px] text-mute">{c.sub}</span>
          </button>
        ))}
      </div>}

      <nav aria-label="Jump to a section" className="sticky top-0 z-20 mt-4 border-b border-line bg-bg/95 backdrop-blur">
        <div className="flex gap-1 overflow-x-auto px-4 sm:px-6">
          {TABS.filter(([t]) => t !== "messages" || chat).map(([t, label]) => (
            <button
              key={t}
              type="button"
              aria-current={tab === t ? "true" : undefined}
              onClick={() => jump(t)}
              className={cx("relative whitespace-nowrap px-2.5 py-3 text-[14px] font-medium transition", tab === t ? "text-ink" : "text-mute hover:text-ink")}
            >
              {label}
              {t === "messages" && unread > 0 && ` (${unread})`}
              {tab === t && <span className="absolute inset-x-2 -bottom-px h-[3px] rounded-full bg-gold" />}
            </button>
          ))}
        </div>
      </nav>

      <div className="grid grid-cols-1 gap-6 px-4 pb-10 pt-4 sm:px-6">
        <Block id="summary" title="Overview"><SummaryTab b={b} f={f} open={setOpen} /></Block>
        {chat && <Block id="messages" title="Messages"><EventChat key={params.get("chat") ?? ""} b={b} /></Block>}
        <Block id="tasks" title="Tasks"><TasksTab b={b} f={f} open={setOpen} /></Block>
        <Block id="payments" title="Client payments"><PaymentsTab b={b} f={f} open={setOpen} /></Block>
        <Block id="vendors" title="Vendors"><VendorsTab b={b} f={f} open={setOpen} /></Block>
        <Block id="services" title="Functions & services"><ServicesTab b={b} f={f} open={setOpen} /></Block>
        <Block id="expenses" title="Expenses"><ExpensesTab b={b} f={f} open={setOpen} /></Block>
        <Block id="pnl" title="Profit"><PnlTab b={b} f={f} open={setOpen} /></Block>
      </div>

      {open?.kind === "details" && <DetailsSheet b={b} open onClose={close} />}
      {open?.kind === "function" && <FunctionSheet key={open.index} b={b} index={open.index} open onClose={close} />}
      {open?.kind === "service" && <ServiceSheet key={`${open.index}-${open.fn}-${open.insertAt}`} b={b} index={open.index} fn={open.fn} template={open.template} insertAt={open.insertAt} open onClose={close} />}
      {open?.kind === "plan" && <PlanSheet b={b} open onClose={close} />}
      {open?.kind === "payment" && <PaySheet b={b} open onClose={close} />}
      {open?.kind === "refund" && <PaySheet b={b} refund open onClose={close} />}
      {open?.kind === "editPayment" && <PaySheet b={b} payment={open.payment} open onClose={close} />}
      {open?.kind === "payVendor" && <PayVendorSheet b={b} payeeId={open.payeeId} open onClose={close} />}
      {open?.kind === "editVendorPayment" && <PayVendorSheet b={b} payment={open.payment} open onClose={close} />}
      {open?.kind === "expense" && <ExpenseSheet bookingId={b.id} onClose={close} onPayVendor={() => setOpen({ kind: "payVendor" })} />}
      {open?.kind === "editExpense" && <ExpenseSheet expense={open.expense} onClose={close} />}
      {open?.kind === "agreement" && <AgreementSheet b={b} open onClose={close} />}
      {open?.kind === "addTask" && <TaskSheet b={b} open onClose={close} />}
      {open?.kind === "task" && <TaskSheet key={open.index} b={b} index={open.index} open onClose={close} />}
      {open?.kind === "dayplan" && <RunSheet b={b} open onClose={close} />}
      {open?.kind === "finish" && <FinishSheet b={b} open onClose={close} />}
    </div>
  );
}

function Block({ id, title, children }: { id: Tab; title: string; children: ReactNode }) {
  return (
    <section id={`sec-${id}`} className="scroll-mt-16" aria-label={title}>
      <h2 className="mb-2 flex items-center gap-2 font-display text-[19px] font-semibold">
        <span className="h-5 w-1 rounded-full bg-gold" />
        {title}
      </h2>
      {children}
    </section>
  );
}

const ACTION = "press flex min-h-[52px] items-center justify-center gap-2 rounded-xl px-3.5 text-[14px] font-semibold shadow-card max-sm:flex-col max-sm:gap-1 max-sm:py-2 max-sm:text-[12.5px] [&>svg]:h-5 [&>svg]:w-5";

function Action({ icon: Icon, label, onClick, primary }: { icon: typeof Phone; label: string; onClick: () => void; primary?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={cx(ACTION, primary ? "bg-brand text-onbrand hover:brightness-110" : "border border-line bg-surface text-ink hover:border-gold/60")}>
      <Icon className={primary ? "" : "text-gold-deep"} />
      {label}
    </button>
  );
}

function ActionLink({ icon: Icon, label, href, external }: { icon: typeof Phone; label: string; href: string; external?: boolean }) {
  return (
    <a href={href} target={external ? "_blank" : undefined} rel={external ? "noopener" : undefined} className={cx(ACTION, "border border-line bg-surface text-ink hover:border-gold/60")}>
      <Icon className={label === "WhatsApp" ? "text-ok" : "text-gold-deep"} />
      {label}
    </a>
  );
}
