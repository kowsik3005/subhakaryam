import { ArrowLeft, HandCoins, Receipt } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { venueName } from "../../data/selectors";
import { useStore } from "../../data/store";
import { EVENT_STATUS, eventStatus } from "../../domain/eventStatus";
import { financeOf, PAYMENT_STATUS_LABEL, paymentStatus } from "../../domain/finance";
import { daysUntil, fmtShort, rupees } from "../../domain/format";
import { Button, Empty, Pill, cx } from "../../ui/kit";
import { ExpenseSheet } from "../expenses/ExpenseSheet";
import { AgreementSheet, DetailsSheet, FinishSheet, FunctionSheet, PaySheet, PayVendorSheet, PlanSheet, RunSheet, ServiceSheet, TaskSheet } from "./sheets";
import { ExpensesTab, PaymentsTab, PnlTab, ServicesTab, SummaryTab, TasksTab, VendorsTab, type Open } from "./tabs";

const TABS = [
  ["summary", "Summary"],
  ["services", "Services"],
  ["vendors", "Vendors"],
  ["payments", "Client payments"],
  ["expenses", "Expenses"],
  ["tasks", "Tasks"],
  ["pnl", "Profit & loss"],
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
  const { db, canMoney } = useStore();
  const [open, setOpen] = useState<Open | null>(null);
  const b = db.bookings[id];
  const tab = (TABS.some(([t]) => t === params.get("tab")) ? params.get("tab") : "summary") as Tab;
  const setTab = (t: Tab) => setParams(t === "summary" ? {} : { tab: t }, { replace: true });
  const f = useMemo(() => (b ? financeOf(db, b) : null), [db, b]);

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

  const st = eventStatus(b);
  const ps = paymentStatus(f);
  const n = daysUntil(b.date);
  const close = () => setOpen(null);
  const venue = venueName(db, b);

  const cards: { label: string; value: number | null; sub: string; tone?: string }[] = [
    { label: "Contract value", value: f.contract, sub: f.discount ? `after ${rupees(f.discount)} discount` : `${b.items.length} services` },
    { label: "Received", value: f.received, sub: f.contract ? `${Math.round((f.received / f.contract) * 100)}% collected` : "from the client", tone: "text-ok" },
    { label: f.clientBalance < 0 ? "Client paid extra" : "Client balance", value: Math.abs(f.clientBalance), sub: f.clientBalance > 0 ? "still to collect" : f.clientBalance < 0 ? "refund or add a service" : "fully paid", tone: f.clientBalance !== 0 ? "text-warn" : "" },
    { label: "Estimated cost", value: f.expectedCost, sub: "incl. estimates" },
    { label: "Actual cost", value: f.actualCost, sub: `${rupees(f.vendorPaid + f.expensePaid)} paid out` },
    { label: "Expected profit", value: f.expectedProfit, sub: `${f.margin}% margin` },
    { label: "Actual profit", value: f.realized ? f.actualProfit : null, sub: f.realized ? `${f.actualMargin}% margin` : "after the event" },
  ];

  return (
    <div className="animate-in">
      <header className="px-4 pt-5 sm:px-6 lg:pt-7">
        <Link to="/events" className="inline-flex items-center gap-1 text-[13px] text-soft hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Events
        </Link>
        <div className="mt-2 flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[24px] font-semibold leading-tight tracking-tight sm:text-[26px]">{b.title || `${b.customer.name}${b.type ? ` · ${b.type}` : ""}`}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[14px] text-soft">
              <span>{b.title ? `${b.customer.name} · ${b.type}` : b.customer.phone || "No phone"}</span>
              <span className="text-mute">·</span>
              <span>{b.date ? fmtShort(b.date) : "Date not set"}</span>
              {n != null && st === "upcoming" && <span className="text-mute">({n === 1 ? "tomorrow" : `in ${n} days`})</span>}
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
          {canMoney && b.status !== "cancelled" && (
            <div className="flex gap-2 max-sm:w-full">
              <Button variant="line" className="max-sm:flex-1" onClick={() => setOpen({ kind: "expense" })}>
                <Receipt /> Expense
              </Button>
              <Button className="max-sm:flex-1" onClick={() => setOpen({ kind: "payment" })}>
                <HandCoins /> Record payment
              </Button>
            </div>
          )}
        </div>
      </header>

      <div className="mx-4 mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:mx-6 sm:grid-cols-4 xl:grid-cols-7">
        {cards.map((c, i) => (
          <div key={c.label} className={cx("min-w-0 bg-surface px-3.5 py-3", i === cards.length - 1 && "col-span-2 sm:col-span-1")}>
            <span className="block truncate text-xs text-mute">{c.label}</span>
            <b className={cx("tabular block truncate text-[17px] font-semibold tracking-tight", c.value != null && c.value < 0 ? "text-bad" : c.tone)}>{c.value == null ? "—" : rupees(c.value)}</b>
            <span className="block truncate text-[11px] text-mute">{c.sub}</span>
          </div>
        ))}
      </div>

      <nav aria-label="Event sections" className="sticky top-0 z-20 mt-4 border-b border-line bg-bg/95 backdrop-blur">
        <div className="flex gap-1 overflow-x-auto px-4 sm:px-6" role="tablist">
          {TABS.map(([t, label]) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cx("relative whitespace-nowrap px-2.5 py-3 text-[13.5px] font-medium transition", tab === t ? "text-ink" : "text-mute hover:text-ink")}
            >
              {label}
              {tab === t && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-ink" />}
            </button>
          ))}
        </div>
      </nav>

      <div className="px-4 pt-4 sm:px-6" role="tabpanel">
        {tab === "summary" && <SummaryTab b={b} f={f} open={setOpen} />}
        {tab === "services" && <ServicesTab b={b} f={f} open={setOpen} />}
        {tab === "vendors" && <VendorsTab b={b} f={f} open={setOpen} />}
        {tab === "payments" && <PaymentsTab b={b} f={f} open={setOpen} />}
        {tab === "expenses" && <ExpensesTab b={b} f={f} open={setOpen} />}
        {tab === "tasks" && <TasksTab b={b} f={f} open={setOpen} />}
        {tab === "pnl" && <PnlTab b={b} f={f} open={setOpen} />}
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
