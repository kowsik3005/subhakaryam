import { Download, FileText, HandCoins, MessageCircle, Receipt, Truck } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { EXPENSE_STATUS, KIND_LABEL, MODES } from "../../domain/constants";
import { businessFinance, monthRange, monthly } from "../../domain/finance";
import { fmtShort, rupees, today, waLink } from "../../domain/format";
import { duesByPayee, inRange, payables, periodRange, receivables, transactions, txTotals, type PayeeDues, type PeriodKey, type Range } from "../../domain/ledger";
import type { Expense, ExpenseStatus, Payment, VendorPayment } from "../../domain/types";
import { PageHead } from "../../layout/Shell";
import { MoneyOverview } from "./MoneyOverview";
import { downloadCsv } from "../../lib/export";
import { receiptPdf } from "../../pdf/pdf";
import { MonthlyChart } from "../../ui/charts";
import { Button, Card, Chip, Empty, Pill, Select, cx } from "../../ui/kit";
import { PeriodPicker, SearchBox, StatStrip, Table, Tabs, periodLabel, useTab } from "../../ui/page";
import { PaySheet, PayVendorSheet } from "../event/sheets";
import { SettleSheet } from "../vendors/SettleSheet";
import { ExpenseSheet } from "../expenses/ExpenseSheet";
import { useQuick } from "../quick/QuickActions";

const TABS = ["overview", "receivables", "payables", "income", "expenses", "transactions", "summary"] as const;
const LABEL: Record<(typeof TABS)[number], string> = { overview: "At a glance", receivables: "To collect", payables: "To pay", income: "Money in", expenses: "Money out", transactions: "All entries", summary: "Monthly report" };
type Edit = { kind: "payment"; p: Payment } | { kind: "vpayment"; p: VendorPayment } | { kind: "expense"; e: Expense } | { kind: "payVendor"; bookingId: string; payeeId: string } | { kind: "settle"; dues: PayeeDues } | null;
const P = (x: number) => Math.round((Number(x) || 0) * 100);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const sum = <T,>(rows: T[], f: (r: T) => number) => rows.reduce((s, r) => s + P(f(r)), 0) / 100;

export default function Finance() {
  const { db, canMoney } = useStore();
  const quick = useQuick();
  const [tab, setTab] = useTab(TABS);
  const [period, setPeriod] = useState<PeriodKey>("all");
  const [custom, setCustom] = useState<Range>({ from: "", to: "" });
  const [q, setQ] = useState("");
  const [mode, setMode] = useState("");
  const [edit, setEdit] = useState<Edit>(null);
  const r = periodRange(period, custom);
  const needle = q.trim().toLowerCase();
  const match = (...xs: (string | undefined)[]) => !needle || xs.some((x) => (x || "").toLowerCase().includes(needle));
  const stamp = `${period === "all" ? "all-time" : `${r.from}_to_${r.to}`}`;
  const usesPeriod = tab !== "receivables" && tab !== "payables" && tab !== "overview";

  return (
    <div className="animate-in">
      <PageHead
        title="Money"
        sub={tab === "overview" ? "What came in, what is pending, what you owe, and your profit." : usesPeriod ? periodLabel(period, custom) : `Open balances as of ${fmtShort(today())}`}
        action={
          canMoney && (
            <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto">
              <Button variant="line" className="px-2" onClick={() => quick.open("expense")}>
                <Receipt /> Expense
              </Button>
              <Button variant="line" className="px-2" onClick={() => quick.open("payVendor")}>
                <Truck /> <span className="sm:hidden">Vendor</span>
                <span className="hidden sm:inline">Pay vendor</span>
              </Button>
              <Button className="px-2" onClick={() => quick.open("payment")}>
                <HandCoins /> <span className="sm:hidden">Payment</span>
                <span className="hidden sm:inline">Record payment</span>
              </Button>
            </div>
          )
        }
      />
      <Tabs label="Finance sections" value={tab} onChange={setTab} tabs={TABS.map((t) => [t, LABEL[t]] as const)} />
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4 sm:px-6">
        {usesPeriod && <PeriodPicker value={period} custom={custom} onChange={setPeriod} onCustom={setCustom} />}
        {tab !== "summary" && tab !== "overview" && <SearchBox className="min-w-[180px] flex-1" value={q} onChange={setQ} placeholder="Search client, vendor, note" />}
        {(tab === "income" || tab === "expenses" || tab === "transactions") && (
          <Select value={mode} onChange={(e) => setMode(e.target.value)} aria-label="Payment mode" className="w-auto">
            <option value="">All modes</option>
            {MODES.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Select>
        )}
      </div>
      <div className="px-4 pb-8 pt-3 sm:px-6">
        {tab === "overview" && <MoneyOverview onTab={setTab} />}
        {tab === "summary" && <Summary r={r} />}
        {tab === "income" && <Income r={r} match={match} mode={mode} stamp={stamp} onEdit={(p) => canMoney && setEdit({ kind: "payment", p })} />}
        {tab === "expenses" && <Expenses r={r} match={match} mode={mode} stamp={stamp} onEdit={setEdit} />}
        {tab === "receivables" && <Receivables match={match} />}
        {tab === "payables" && <Payables match={match} onPay={setEdit} />}
        {tab === "transactions" && <Transactions r={r} match={match} mode={mode} stamp={stamp} onEdit={setEdit} />}
      </div>
      {edit?.kind === "payment" && db.bookings[edit.p.bookingId] && <PaySheet b={db.bookings[edit.p.bookingId]} payment={edit.p} open onClose={() => setEdit(null)} />}
      {edit?.kind === "vpayment" && db.bookings[edit.p.bookingId] && <PayVendorSheet b={db.bookings[edit.p.bookingId]} payment={edit.p} open onClose={() => setEdit(null)} />}
      {edit?.kind === "payVendor" && db.bookings[edit.bookingId] && <PayVendorSheet b={db.bookings[edit.bookingId]} payeeId={edit.payeeId} open onClose={() => setEdit(null)} />}
      {edit?.kind === "settle" && <SettleSheet dues={edit.dues} onClose={() => setEdit(null)} />}
      {edit?.kind === "expense" && <ExpenseSheet expense={edit.e} onClose={() => setEdit(null)} />}
    </div>
  );
}

function Summary({ r }: { r: Range }) {
  const { db } = useStore();
  const tx = useMemo(() => transactions(db).filter((t) => inRange(t.date, r)), [db, r]);
  const t = txTotals(tx);
  const bf = useMemo(() => businessFinance(db, (b) => (!r.from && !r.to) || inRange(b.date, r)), [db, r]);
  const rec = useMemo(() => receivables(db), [db]);
  const pay = useMemo(() => payables(db), [db]);
  const months = useMemo(() => {
    const now = today().slice(0, 7);
    if (!r.from || !r.to) return monthRange(now, -5, 2);
    const span = monthRange(r.from.slice(0, 7), 0, 24).filter((m) => m <= r.to.slice(0, 7));
    return span.length >= 3 ? span : monthRange(r.from.slice(0, 7), -1, 1);
  }, [r]);
  const rows = useMemo(() => monthly(db, months), [db, months]);
  // Where the money went in this period: vendor payments by vendor category, expenses by category.
  const spend = useMemo(() => {
    const m = new Map<string, number>();
    const add = (k: string, a: number) => m.set(k, (m.get(k) || 0) + P(a));
    for (const p of list(db, "vpayments")) if (inRange(p.date, r) && !db.bookings[p.bookingId]?.draft) add(p.hallId ? "Halls" : db.vendors[p.vendorId]?.cat || "Vendors", (p.kind === "refund" ? -1 : 1) * p.amount);
    for (const e of list(db, "expenses")) if (e.status === "paid" && inRange(e.date, r) && !(e.bookingId && db.bookings[e.bookingId]?.draft)) add(e.category || "Other", e.amount);
    return [...m.entries()].map(([k, v]) => [k, v / 100] as const).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  }, [db, r]);
  const byMode = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of tx) if (x.dir === "in") m.set(x.mode || "Other", (m.get(x.mode || "Other") || 0) + P(x.amount));
    return [...m.entries()].map(([k, v]) => [k, v / 100] as const).sort((a, b) => b[1] - a[1]);
  }, [tx]);
  const maxSpend = Math.max(1, ...spend.map(([, v]) => v));

  return (
    <div className="grid grid-cols-1 gap-4">
      <section aria-label="Cash">
        <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-mute">Cash in this period</h2>
        <StatStrip
          items={[
            { label: "Money in", value: t.inn, tone: "ok", sub: plural(tx.filter((x) => x.dir === "in").length, "entry", "entries") },
            { label: "Money out", value: t.out, sub: plural(tx.filter((x) => x.dir === "out").length, "entry", "entries") },
            { label: "Net cash", value: t.net, sub: "in − out" },
          ]}
        />
      </section>
      <section aria-label="Profit">
        <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-mute">Events held in this period</h2>
        <StatStrip
          items={[
            { label: "Revenue (contracts)", value: bf.contract, sub: plural(bf.events, "event", "events") },
            { label: "Expected costs", value: bf.expectedCost, sub: `incl. ${rupees(bf.overhead)} overhead` },
            { label: "Expected profit", value: bf.expectedProfit, sub: bf.contract ? `${Math.round((bf.expectedProfit / bf.contract) * 1000) / 10}% margin` : "" },
            { label: "Realized profit", value: bf.actualProfit, sub: `${plural(bf.realizedEvents, "event", "events")} done` },
          ]}
        />
      </section>
      <section aria-label="Open balances">
        <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-mute">Open balances today</h2>
        <StatStrip
          items={[
            { label: "Clients owe us", value: sum(rec, (x) => x.due), tone: "warn", sub: <Link to="/finance?tab=receivables" className="underline">{plural(rec.length, "event", "events")}</Link> },
            { label: "Overdue", value: sum(rec, (x) => x.overdue), tone: sum(rec, (x) => x.overdue) > 0 ? "bad" : undefined, sub: "past instalment dates" },
            { label: "We owe", value: sum(pay, (x) => x.amount), sub: <Link to="/finance?tab=payables" className="underline">{plural(pay.length, "bill", "bills")}</Link> },
          ]}
        />
      </section>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Revenue and costs by month">
          <MonthlyChart rows={rows} />
        </Card>
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Card title="Where money went">
            {spend.length ? (
              <ul className="grid grid-cols-1 gap-2.5">
                {spend.slice(0, 8).map(([k, v]) => (
                  <li key={k} className="text-sm">
                    <span className="flex justify-between gap-2">
                      <span className="truncate">{k}</span>
                      <b className="tabular font-medium">{rupees(v)}</b>
                    </span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-raised">
                      <span className="block h-full rounded-full bg-s2" style={{ width: `${(v / maxSpend) * 100}%` }} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Nothing paid out in this period.</Empty>
            )}
          </Card>
          <Card title="Money in by mode">
            {byMode.length ? (
              <ul className="grid grid-cols-1 gap-1.5 text-sm">
                {byMode.map(([k, v]) => (
                  <li key={k} className="flex justify-between gap-2">
                    <span>{k}</span>
                    <b className="tabular font-medium">{rupees(v)}</b>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No money received in this period.</Empty>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function ExportBar({ count, total, onCsv, children }: { count: number; total?: React.ReactNode; onCsv: () => void; children?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      {children}
      <span className="flex-1 text-sm text-soft">
        {count} entr{count === 1 ? "y" : "ies"}
        {total}
      </span>
      <Button variant="line" size="sm" onClick={onCsv} disabled={!count}>
        <Download /> CSV
      </Button>
    </div>
  );
}

function Income({ r, match, mode, stamp, onEdit }: { r: Range; match: (...x: (string | undefined)[]) => boolean; mode: string; stamp: string; onEdit: (p: Payment) => void }) {
  const { db } = useStore();
  const rows = list(db, "payments")
    .filter((p) => !db.bookings[p.bookingId]?.draft && inRange(p.date, r) && (!mode || p.mode === mode))
    .filter((p) => match(db.bookings[p.bookingId]?.customer.name, db.bookings[p.bookingId]?.code, p.receiptNo, p.ref, p.note, p.by))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.at || "").localeCompare(a.at || ""));
  const net = sum(rows, (p) => (p.kind === "refund" ? -p.amount : p.amount));
  const refunds = sum(rows.filter((p) => p.kind === "refund"), (p) => p.amount);
  const csv = () =>
    downloadCsv(`income-${stamp}`, [
      ["Date", "Receipt", "Client", "Event", "Booking", "Type", "Mode", "Reference", "Recorded by", "Amount"],
      ...rows.map((p) => {
        const b = db.bookings[p.bookingId];
        return [p.date, p.receiptNo, b?.customer.name || "", b?.type || "", b?.code || "", KIND_LABEL[p.kind], p.mode, p.ref, p.by, p.kind === "refund" ? -p.amount : p.amount];
      }),
    ]);
  return (
    <>
      <ExportBar count={rows.length} onCsv={csv} total={<> · net <b className="tabular text-ink">{rupees(net)}</b>{refunds > 0 && ` (after ${rupees(refunds)} refunds)`}</>} />
      {rows.length ? (
        <div className="card overflow-hidden">
          <Table head={["Date", "Client", "Type", "Mode", "Amount", ""]} right={[4]}>
            {rows.map((p) => {
              const b = db.bookings[p.bookingId];
              const refund = p.kind === "refund";
              return (
                <tr key={p.id} className="cursor-pointer border-b border-line last:border-0 hover:bg-raised/60" onClick={() => onEdit(p)}>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {fmtShort(p.date)}
                    <span className="block text-xs text-mute">{p.receiptNo}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    <Link to={`/event/${p.bookingId}?tab=payments`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                      {b?.customer.name || "Event removed"}
                    </Link>
                    <span className="block text-xs text-mute">
                      {b?.type} · {b?.code}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <Pill tone={refund ? "bad" : "mute"}>{KIND_LABEL[p.kind]}</Pill>
                  </td>
                  <td className="px-3 py-2.5 text-soft">
                    {p.mode}
                    {p.ref && <span className="block text-xs text-mute">{p.ref}</span>}
                  </td>
                  <td className={cx("tabular whitespace-nowrap px-3 py-2.5 text-right font-medium", refund ? "text-bad" : "text-ok")}>
                    {refund ? "−" : ""}
                    {rupees(p.amount)}
                  </td>
                  <td className="w-10 px-1 py-1">
                    {!refund && (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Receipt ${p.receiptNo}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          receiptPdf(db, p);
                        }}
                      >
                        <FileText />
                      </Button>
                    )}
                  </td>
                </tr>
              );
            })}
          </Table>
        </div>
      ) : (
        <Empty>No client payments in this period.</Empty>
      )}
    </>
  );
}

type OutKind = "all" | "vendor" | "other";
function Expenses({ r, match, mode, stamp, onEdit }: { r: Range; match: (...x: (string | undefined)[]) => boolean; mode: string; stamp: string; onEdit: (e: Edit) => void }) {
  const { db, canMoney } = useStore();
  const [kind, setKind] = useState<OutKind>("all");
  const [status, setStatus] = useState<"" | ExpenseStatus>("");
  const [cat, setCat] = useState("");
  const evName = (id: string) => (db.bookings[id] ? `${db.bookings[id].customer.name} · ${db.bookings[id].type}` : "General business");
  type Row = { id: string; date: string; at: string; title: string; sub: string; cat: string; mode: string; status: ExpenseStatus; amount: number; bookingId: string; open: () => void };
  const rows: Row[] = [];
  if (kind !== "other" && (!status || status === "paid") && !cat)
    for (const p of list(db, "vpayments")) {
      if (db.bookings[p.bookingId]?.draft || !inRange(p.date, r) || (mode && p.mode !== mode)) continue;
      const who = (p.hallId ? db.halls[p.hallId]?.name : db.vendors[p.vendorId]?.name) || "Vendor";
      if (!match(who, evName(p.bookingId), p.ref, p.note, p.by)) continue;
      const back = p.kind === "refund";
      rows.push({ id: p.id, date: p.date, at: p.at, title: back ? `${who} returned money` : `Paid ${who}`, sub: `${KIND_LABEL[p.kind]} · ${evName(p.bookingId)}`, cat: p.hallId ? "Hall" : db.vendors[p.vendorId]?.cat || "Vendor", mode: p.mode, status: "paid", amount: back ? -p.amount : p.amount, bookingId: p.bookingId, open: () => onEdit({ kind: "vpayment", p }) });
    }
  if (kind !== "vendor")
    for (const e of list(db, "expenses")) {
      if ((e.bookingId && db.bookings[e.bookingId]?.draft) || !inRange(e.date, r) || (mode && e.mode !== mode) || (status && e.status !== status) || (cat && e.category !== cat)) continue;
      if (!match(e.title, e.category, e.paidTo, e.description, evName(e.bookingId), e.by)) continue;
      rows.push({ id: e.id, date: e.date, at: e.at, title: e.title || e.category, sub: `${e.paidTo ? `${e.paidTo} · ` : ""}${evName(e.bookingId)}`, cat: e.category, mode: e.mode, status: e.status, amount: e.amount, bookingId: e.bookingId, open: () => onEdit({ kind: "expense", e }) });
    }
  rows.sort((a, b) => b.date.localeCompare(a.date) || (b.at || "").localeCompare(a.at || ""));
  const cats = [...new Set(list(db, "expenses").map((e) => e.category))].sort();
  const paid = sum(rows.filter((x) => x.status === "paid"), (x) => x.amount);
  const unpaid = sum(rows.filter((x) => x.status === "unpaid"), (x) => x.amount);
  const est = sum(rows.filter((x) => x.status === "estimate"), (x) => x.amount);
  const csv = () => downloadCsv(`expenses-${stamp}`, [["Date", "Description", "Category", "Event / payee", "Mode", "Status", "Amount"], ...rows.map((x) => [x.date, x.title, x.cat, x.sub, x.mode, EXPENSE_STATUS[x.status].label, x.amount])]);
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {(
          [
            ["all", "All spending"],
            ["vendor", "Vendor payments"],
            ["other", "Other expenses"],
          ] as const
        ).map(([k, l]) => (
          <Chip key={k} active={kind === k} onClick={() => setKind(k)}>
            {l}
          </Chip>
        ))}
        <Select value={status} onChange={(e) => setStatus(e.target.value as "" | ExpenseStatus)} aria-label="Status" className="min-h-8 w-auto py-0 text-[13px]">
          <option value="">Any status</option>
          {(["paid", "unpaid", "estimate"] as const).map((s) => (
            <option key={s} value={s}>
              {EXPENSE_STATUS[s].label}
            </option>
          ))}
        </Select>
        {kind !== "vendor" && (
          <Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category" className="min-h-8 w-auto py-0 text-[13px]">
            <option value="">Any category</option>
            {cats.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        )}
      </div>
      <ExportBar
        count={rows.length}
        onCsv={csv}
        total={
          <>
            {" "}
            · paid <b className="tabular text-ink">{rupees(paid)}</b>
            {unpaid > 0 && <> · to pay <b className="tabular text-warn">{rupees(unpaid)}</b></>}
            {est > 0 && <> · estimates {rupees(est)}</>}
          </>
        }
      />
      {rows.length ? (
        <div className="card overflow-hidden">
          <Table head={["Date", "What", "Category", "Status", "Amount"]} right={[4]}>
            {rows.map((x) => (
              <tr key={x.id} className={cx("border-b border-line last:border-0", canMoney && "cursor-pointer hover:bg-raised/60")} onClick={() => canMoney && x.open()}>
                <td className="whitespace-nowrap px-3 py-2.5">
                  {fmtShort(x.date)}
                  <span className="block text-xs text-mute">{x.mode}</span>
                </td>
                <td className="max-w-[320px] px-3 py-2.5">
                  <span className="block truncate font-medium">{x.title}</span>
                  <span className="block truncate text-xs text-mute">{x.sub}</span>
                </td>
                <td className="px-3 py-2.5 text-soft">{x.cat}</td>
                <td className="px-3 py-2.5">
                  <Pill tone={x.status === "paid" ? "mute" : x.status === "unpaid" ? "warn" : "info"}>{EXPENSE_STATUS[x.status].label}</Pill>
                </td>
                <td className={cx("tabular whitespace-nowrap px-3 py-2.5 text-right font-medium", x.amount < 0 && "text-ok", x.status === "estimate" && "text-mute")}>{rupees(x.amount)}</td>
              </tr>
            ))}
          </Table>
        </div>
      ) : (
        <Empty>No spending in this period.</Empty>
      )}
    </>
  );
}

function Receivables({ match }: { match: (...x: (string | undefined)[]) => boolean }) {
  const { db, canMoney } = useStore();
  const quick = useQuick();
  const rows = receivables(db).filter((x) => match(x.b.customer.name, x.b.customer.phone, x.b.code, x.b.type));
  const csv = () => downloadCsv(`receivables-${today()}`, [["Client", "Phone", "Event", "Booking", "Event date", "Contract", "Received", "Balance", "Overdue", "Next due"], ...rows.map((x) => [x.b.customer.name, x.b.customer.phone, x.b.type, x.b.code, x.b.date, x.f.contract, x.f.received, x.due, x.overdue, x.nextDue])]);
  return (
    <>
      <ExportBar count={rows.length} onCsv={csv} total={<> · to collect <b className="tabular text-ink">{rupees(sum(rows, (x) => x.due))}</b>{sum(rows, (x) => x.overdue) > 0 && <> · overdue <b className="tabular text-bad">{rupees(sum(rows, (x) => x.overdue))}</b></>}</>} />
      {rows.length ? (
        <div className="grid grid-cols-1 gap-2">
          {rows.map(({ b, f, due, overdue, nextDue }) => (
            <div key={b.id} className="card flex min-w-0 flex-wrap items-center gap-3 p-3.5">
              <Link to={`/event/${b.id}?tab=payments`} className="min-w-0 flex-1">
                <b className="block truncate font-medium hover:underline">{b.customer.name}</b>
                <span className="block truncate text-xs text-mute">
                  {b.type} · {b.code} · {b.date ? fmtShort(b.date) : "no date"} · received {rupees(f.received)} of {rupees(f.contract)}
                </span>
              </Link>
              <span className="text-right">
                <b className="tabular block font-semibold">{rupees(due)}</b>
                <span className={cx("block text-xs", overdue > 0 ? "text-bad" : "text-mute")}>{overdue > 0 ? `${rupees(overdue)} overdue` : nextDue ? `next due ${fmtShort(nextDue)}` : "no plan"}</span>
              </span>
              <span className="flex gap-1.5 max-sm:w-full max-sm:[&>*]:flex-1">
                {b.customer.phone && (
                  <a
                    className="inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg border border-line px-3 text-[13px] font-medium hover:bg-raised [&_svg]:h-4 [&_svg]:w-4"
                    target="_blank"
                    rel="noopener"
                    href={waLink(b.customer.phone, `Namaskaram ${b.customer.name} garu, a gentle reminder from ${db.settings.name}: ${rupees(overdue || due)} is ${overdue ? "due" : "pending"} for your ${b.type.toLowerCase()}${b.date ? ` on ${fmtShort(b.date)}` : ""}. Thank you!`)}
                  >
                    <MessageCircle /> Remind
                  </a>
                )}
                {canMoney && (
                  <Button size="sm" onClick={() => quick.open("payment", b.id)}>
                    Record payment
                  </Button>
                )}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <Empty>Nobody owes you anything right now.</Empty>
      )}
    </>
  );
}

function Payables({ match, onPay }: { match: (...x: (string | undefined)[]) => boolean; onPay: (e: Edit) => void }) {
  const { db, canMoney } = useStore();
  const [by, setBy] = useState<"payee" | "event">("payee");
  const rows = payables(db).filter((x) => match(x.name, x.services, x.b?.customer.name, x.b?.code));
  const groups = duesByPayee(rows);
  const late = sum(groups, (g) => g.overdue);
  const csv = () => downloadCsv(`payables-${today()}`, [["Pay to", "Type", "For", "Event", "Event date", "Pay by", "Amount"], ...rows.map((x) => [x.name, x.type, x.services, x.b ? `${x.b.customer.name} (${x.b.code})` : "General", x.date, x.due, x.amount])]);
  return (
    <>
      <ExportBar count={rows.length} onCsv={csv} total={<> · to pay <b className="tabular text-ink">{rupees(sum(rows, (x) => x.amount))}</b>{late > 0 && <> · late <b className="tabular text-bad">{rupees(late)}</b></>}</>}>
        <Chip active={by === "payee"} onClick={() => setBy("payee")}>By vendor</Chip>
        <Chip active={by === "event"} onClick={() => setBy("event")}>Each bill</Chip>
      </ExportBar>
      {rows.length && by === "payee" ? (
        <div className="grid grid-cols-1 gap-2">
          {groups.map((g) => (
            <div key={g.key} className="card flex min-w-0 flex-wrap items-center gap-3 p-3.5">
              <span className="min-w-0 flex-1">
                {g.type === "expense" ? <b className="block truncate font-medium">{g.name}</b> : <Link to={`/vendor/${g.id}`} className="block truncate font-medium hover:underline">{g.name}</Link>}
                <span className="block text-xs text-mute">
                  {g.type === "expense" ? g.rows[0].services : g.rows.map((r) => `${r.b?.customer.name || "Event"} ${rupees(r.amount)}`).join(" · ")}
                </span>
              </span>
              <span className="text-right">
                <b className="tabular block font-semibold">{rupees(g.amount)}</b>
                <span className={cx("block text-xs", g.overdue > 0 ? "text-bad" : "text-mute")}>{g.overdue > 0 ? `${rupees(g.overdue)} late` : g.nextDue ? `pay by ${fmtShort(g.nextDue)}` : "no date"}</span>
              </span>
              {canMoney && (
                <Button size="sm" variant="line" className="max-sm:w-full" onClick={() => onPay(g.type === "expense" ? { kind: "expense", e: db.expenses[g.id] } : { kind: "settle", dues: g })}>
                  {g.type === "expense" ? "Mark paid" : "Pay"}
                </Button>
              )}
            </div>
          ))}
        </div>
      ) : rows.length ? (
        <div className="grid grid-cols-1 gap-2">
          {rows.map((x) => (
            <div key={x.key} className="card flex min-w-0 flex-wrap items-center gap-3 p-3.5">
              <span className="min-w-0 flex-1">
                {x.type === "expense" ? <b className="block truncate font-medium">{x.name}</b> : (
                  <Link to={`/vendor/${x.id}`} className="block truncate font-medium hover:underline">
                    {x.name}
                  </Link>
                )}
                <span className="block truncate text-xs text-mute">
                  {x.services}
                  {x.b ? (
                    <>
                      {" · "}
                      <Link to={`/event/${x.b.id}?tab=vendors`} className="hover:underline">
                        {x.b.customer.name}
                        {x.b.date ? `, ${fmtShort(x.b.date)}` : ""}
                      </Link>
                    </>
                  ) : (
                    " · General business"
                  )}
                </span>
              </span>
              <b className="tabular font-semibold">{rupees(x.amount)}</b>
              {canMoney && (
                <Button
                  size="sm"
                  variant="line"
                  className="max-sm:w-full"
                  onClick={() => (x.type === "expense" ? onPay({ kind: "expense", e: db.expenses[x.id] }) : x.b && onPay({ kind: "payVendor", bookingId: x.b.id, payeeId: x.id }))}
                >
                  {x.type === "expense" ? "Mark paid" : "Pay"}
                </Button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <Empty>No unpaid vendor bills or expenses.</Empty>
      )}
    </>
  );
}

function Transactions({ r, match, mode, stamp, onEdit }: { r: Range; match: (...x: (string | undefined)[]) => boolean; mode: string; stamp: string; onEdit: (e: Edit) => void }) {
  const { db, canMoney } = useStore();
  const [dir, setDir] = useState<"" | "in" | "out">("");
  const rows = transactions(db).filter((t) => inRange(t.date, r) && (!mode || t.mode === mode) && (!dir || t.dir === dir) && match(t.title, t.sub, t.party));
  const tt = txTotals(rows);
  const open = (t: (typeof rows)[number]) => {
    if (!canMoney) return;
    if (t.src === "payment" && db.payments[t.id]) onEdit({ kind: "payment", p: db.payments[t.id] });
    else if (t.src === "vpayment" && db.vpayments[t.id]) onEdit({ kind: "vpayment", p: db.vpayments[t.id] });
    else if (t.src === "expense" && db.expenses[t.id]) onEdit({ kind: "expense", e: db.expenses[t.id] });
  };
  const csv = () => downloadCsv(`transactions-${stamp}`, [["Date", "Description", "Event / category", "Mode", "In", "Out"], ...rows.map((t) => [t.date, t.title, t.sub, t.mode, t.dir === "in" ? t.amount : "", t.dir === "out" ? t.amount : ""])]);
  return (
    <>
      <ExportBar
        count={rows.length}
        onCsv={csv}
        total={
          <>
            {" "}
            · in <b className="tabular text-ok">{rupees(tt.inn)}</b> · out <b className="tabular text-ink">{rupees(tt.out)}</b> · net <b className="tabular text-ink">{rupees(tt.net)}</b>
          </>
        }
      >
        {(
          [
            ["", "All"],
            ["in", "Money in"],
            ["out", "Money out"],
          ] as const
        ).map(([k, l]) => (
          <Chip key={k} active={dir === k} onClick={() => setDir(k)}>
            {l}
          </Chip>
        ))}
      </ExportBar>
      {rows.length ? (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-line">
            {rows.map((t) => (
              <li key={t.id}>
                <button type="button" disabled={!canMoney} onClick={() => open(t)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-raised/60 disabled:cursor-default">
                  <span className={cx("grid h-7 w-7 flex-none place-items-center rounded-full text-xs font-semibold", t.dir === "in" ? "bg-ok-soft text-ok" : "bg-raised text-soft")}>{t.dir === "in" ? "↓" : "↑"}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{t.title}</span>
                    <span className="block truncate text-xs text-mute">
                      {fmtShort(t.date)} · {t.sub} · {t.mode}
                    </span>
                  </span>
                  <b className={cx("tabular whitespace-nowrap text-sm font-semibold", t.dir === "in" ? "text-ok" : "text-ink")}>
                    {t.dir === "in" ? "+" : "−"}
                    {rupees(t.amount)}
                  </b>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <Empty>No money moved in this period.</Empty>
      )}
    </>
  );
}
