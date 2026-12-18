import { Download, FileText } from "lucide-react";
import { useMemo, useState } from "react";
import { useStore } from "../../data/store";
import { rupees } from "../../domain/format";
import { cashReport, eventReport, monthReport, pendingReport, performanceReport, periodRange, serviceReport, vendorReport, type PeriodKey, type Range, type ReportTable } from "../../domain/ledger";
import type { DB } from "../../domain/types";
import { enquiryReport } from "../../domain/agenda";
import { PageHead } from "../../layout/Shell";
import { tableCsv, tablePdf } from "../../lib/export";
import { Button, Empty, cx } from "../../ui/kit";
import { PeriodPicker, Tabs, periodLabel, useTab } from "../../ui/page";
import { useToast } from "../../ui/toast";

const REPORTS = ["events", "monthly", "vendors", "services", "pending", "performance", "enquiries", "cash"] as const;
type Key = (typeof REPORTS)[number];
const META: Record<Key, { label: string; hint: string; build: (db: DB, r: Range) => ReportTable }> = {
  events: { label: "Event-wise", hint: "Contract, collections, costs and profit for each event, by event date.", build: eventReport },
  monthly: { label: "Monthly", hint: "Revenue, costs and cash per month.", build: monthReport },
  vendors: { label: "Vendor-wise", hint: "What each vendor and hall was agreed, paid and is still owed, for events in the period.", build: vendorReport },
  services: { label: "Service-wise", hint: "Which service categories bring revenue and margin.", build: serviceReport },
  pending: { label: "Pending payments", hint: "Open client balances and unpaid bills for events in the period.", build: (db, r) => pendingReport(db, r) },
  performance: { label: "Performance", hint: "Events, value and margin by event type.", build: performanceReport },
  enquiries: { label: "Enquiry sources", hint: "Where enquiries come from and how many became bookings.", build: enquiryReport },
  cash: { label: "Transactions", hint: "Every payment in and out, by payment date.", build: cashReport },
};

export default function Reports() {
  const { db } = useStore();
  const toast = useToast();
  const [key, setKey] = useTab(REPORTS);
  const [period, setPeriod] = useState<PeriodKey>("fy");
  const [custom, setCustom] = useState<Range>({ from: "", to: "" });
  const [busy, setBusy] = useState(false);
  const r = periodRange(period, custom);
  const t = useMemo(() => META[key].build(db, r), [db, key, r.from, r.to]); // eslint-disable-line react-hooks/exhaustive-deps
  const file = `${META[key].label.toLowerCase().replace(/\W+/g, "-")}-${period === "all" ? "all-time" : `${r.from}_to_${r.to}`}`;
  const cell = (c: string | number, i: number) =>
    t.money.includes(i) && typeof c === "number"
      ? rupees(c)
      : c === ""
        ? "—"
        : typeof c === "string" && /^\d{4}-\d{2}-\d{2}$/.test(c)
          ? new Date(`${c}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
          : String(c);

  async function pdf() {
    setBusy(true);
    try {
      await tablePdf(file, db.settings.name, t, periodLabel(period, custom));
    } catch (e) {
      toast(`Could not make the PDF: ${(e as Error).message}`, true);
    }
    setBusy(false);
  }

  return (
    <div className="animate-in">
      <PageHead
        title="Reports"
        sub={periodLabel(period, custom)}
        action={
          <>
            <Button variant="line" onClick={() => tableCsv(file, t)} disabled={!t.rows.length}>
              <Download /> CSV
            </Button>
            <Button onClick={pdf} disabled={!t.rows.length || busy}>
              <FileText /> {busy ? "Making…" : "PDF"}
            </Button>
          </>
        }
      />
      <Tabs label="Reports" value={key} onChange={setKey} tabs={REPORTS.map((k) => [k, META[k].label] as const)} />
      <div className="flex flex-wrap items-center gap-3 px-4 pt-4 sm:px-6">
        <PeriodPicker value={period} custom={custom} onChange={setPeriod} onCustom={setCustom} />
        <p className="min-w-0 flex-1 text-sm text-soft">{META[key].hint}</p>
      </div>
      <div className="px-4 pb-8 pt-3 sm:px-6">
        {t.rows.length ? (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-mute">
                    {t.head.map((h, i) => (
                      <th key={h} className={cx("whitespace-nowrap px-3 py-2.5 font-medium", t.money.includes(i) && "text-right")}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {t.rows.map((row, ri) => (
                    <tr key={ri} className="border-b border-line last:border-0">
                      {row.map((c, i) => (
                        <td key={i} className={cx("px-3 py-2", t.money.includes(i) ? "tabular whitespace-nowrap text-right" : i === 0 ? "whitespace-nowrap" : "", typeof c === "number" && c < 0 && "text-bad")}>
                          {cell(c, i)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                {t.total && (
                  <tfoot>
                    <tr className="border-t-2 border-line bg-raised font-semibold">
                      {t.total.map((c, i) => (
                        <td key={i} className={cx("px-3 py-2.5", t.money.includes(i) && "tabular whitespace-nowrap text-right", typeof c === "number" && c < 0 && "text-bad")}>
                          {c === "" ? "" : cell(c, i)}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        ) : (
          <Empty>No data for this period. Try a wider period.</Empty>
        )}
        {t.note && <p className="mt-2 text-xs text-mute">{t.note}</p>}
      </div>
    </div>
  );
}
