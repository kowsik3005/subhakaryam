import { ArrowRight } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../../data/store";
import { fmtShort, rupees, today } from "../../domain/format";
import { eventRows } from "../../domain/ledger";
import { Chip, cx } from "../../ui/kit";

type Show = "upcoming" | "past" | "all";

/**
 * Money in plain words: what came in, what clients still owe, what we owe vendors, and the profit,
 * then the same four figures for each event. It only reads; payments are recorded with the usual forms.
 */
export function MoneyOverview({ onTab }: { onTab: (t: "receivables" | "payables" | "income") => void }) {
  const { db } = useStore();
  const [show, setShow] = useState<Show>("upcoming");
  const on = today();
  const rows = useMemo(() => eventRows(db, undefined, (b) => b.status !== "cancelled"), [db]);
  const tot = useMemo(() => {
    const s = (f: (x: (typeof rows)[number]) => number) => Math.round(rows.reduce((a, x) => a + f(x) * 100, 0)) / 100;
    return {
      received: s((x) => x.f.received),
      pending: s((x) => Math.max(0, x.f.clientBalance)),
      owed: s((x) => x.f.vendorBalance + x.f.expenseUnpaid),
      expected: s((x) => x.f.expectedProfit),
      earned: s((x) => (x.f.realized ? x.f.actualProfit : 0)),
    };
  }, [rows]);
  const shown = rows.filter(({ b }) => (show === "all" ? true : show === "upcoming" ? !b.date || b.date >= on : !!b.date && b.date < on));
  const ordered = show === "past" ? [...shown].reverse() : shown;

  const big = [
    { label: "Received from clients", value: tot.received, sub: "all money in so far", tone: "text-ok", go: () => onTab("income") },
    { label: "Pending from clients", value: tot.pending, sub: "still to collect", tone: tot.pending > 0 ? "text-warn" : "", go: () => onTab("receivables") },
    { label: "Owed to vendors", value: tot.owed, sub: "vendors, halls and bills", tone: tot.owed > 0 ? "text-bad" : "", go: () => onTab("payables") },
    { label: "Profit", value: tot.expected, sub: `${rupees(tot.earned)} earned from events already held`, tone: "text-gold-deep", go: undefined },
  ];

  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {big.map((c, i) => (
          <button
            type="button"
            key={c.label}
            disabled={!c.go}
            onClick={c.go}
            style={{ animationDelay: `${i * 60}ms` }}
            className="animate-rise press rounded-2xl border border-line bg-surface p-4 text-left shadow-card enabled:hover:border-gold/60 disabled:cursor-default"
          >
            <span className="block text-[13px] font-medium text-soft">{c.label}</span>
            <b className={cx("tabular mt-1 block truncate font-display text-[26px] font-semibold leading-tight tracking-tight sm:text-[30px]", c.tone)}>{rupees(c.value)}</b>
            <span className="mt-0.5 block text-[12px] text-mute">{c.sub}</span>
          </button>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <div className="flex flex-wrap items-center gap-2 border-b border-line/70 px-4 py-3">
          <h2 className="flex-1 font-display text-[17px] font-semibold">Money by event</h2>
          <div className="flex gap-1.5">
            <Chip active={show === "upcoming"} onClick={() => setShow("upcoming")}>Upcoming</Chip>
            <Chip active={show === "past"} onClick={() => setShow("past")}>Past</Chip>
            <Chip active={show === "all"} onClick={() => setShow("all")}>All</Chip>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-[14px]">
            <thead>
              <tr className="border-b border-line/70 text-left text-[12px] font-semibold uppercase tracking-wide text-mute">
                <th className="px-4 py-2.5">Event</th>
                <th className="px-3 py-2.5 text-right">Total</th>
                <th className="px-3 py-2.5 text-right">Received</th>
                <th className="px-3 py-2.5 text-right">Client owes</th>
                <th className="px-3 py-2.5 text-right">We owe vendors</th>
                <th className="px-3 py-2.5 text-right">Profit</th>
                <th className="w-8" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {ordered.map(({ b, f }) => {
                const owe = f.vendorBalance + f.expenseUnpaid;
                const profit = f.realized ? f.actualProfit : f.expectedProfit;
                return (
                  <tr key={b.id} className="transition hover:bg-raised/60">
                    <td className="px-4 py-2.5">
                      <Link to={`/event/${b.id}`} className="block font-semibold hover:underline">
                        {b.title || [b.customer?.name, b.type].filter(Boolean).join(" · ")}
                      </Link>
                      <span className="text-[12px] text-mute">{b.date ? fmtShort(b.date) : "No date"}</span>
                    </td>
                    <td className="tabular px-3 py-2.5 text-right">{rupees(f.contract)}</td>
                    <td className="tabular px-3 py-2.5 text-right text-ok">{rupees(f.received)}</td>
                    <td className={cx("tabular px-3 py-2.5 text-right", f.clientBalance > 0 ? "font-semibold text-warn" : "text-mute")}>{f.clientBalance > 0 ? rupees(f.clientBalance) : "Paid"}</td>
                    <td className={cx("tabular px-3 py-2.5 text-right", owe > 0 ? "font-semibold text-bad" : "text-mute")}>{owe > 0 ? rupees(owe) : "Settled"}</td>
                    <td className={cx("tabular px-3 py-2.5 text-right font-semibold", profit < 0 && "text-bad")}>
                      {rupees(profit)}
                      {!f.realized && <span className="block text-[11px] font-normal text-mute">expected</span>}
                    </td>
                    <td className="pr-3">
                      <Link to={`/event/${b.id}`} aria-label="Open event" className="text-mute hover:text-ink">
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!ordered.length && <p className="px-4 py-6 text-[14px] text-mute">No events here.</p>}
        </div>
      </section>
    </div>
  );
}
