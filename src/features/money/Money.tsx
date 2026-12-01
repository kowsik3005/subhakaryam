import { Download, FileText } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { activeBookings, bookingVendorDue, list, pending } from "../../data/selectors";
import { useStore } from "../../data/store";
import { fmtShort, rupees, today } from "../../domain/format";
import { sumAmounts } from "../../domain/money";
import { PageHead } from "../../layout/Shell";
import { receiptPdf } from "../../pdf/pdf";
import { Button, Chip, Empty, cx } from "../../ui/kit";

/** Last six months of money in and out, for the bar chart. */
function months(n: number) {
  const out: string[] = [];
  const d = new Date();
  d.setDate(1);
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

function csv(rows: (string | number)[][]) {
  return rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
}

export default function Money() {
  const { db } = useStore();
  const [tab, setTab] = useState<"in" | "out">("in");
  const ps = list(db, "payments").sort((a, b) => b.date.localeCompare(a.date));
  const vp = list(db, "vpayments").sort((a, b) => b.date.localeCompare(a.date));
  const mon = today().slice(0, 7);
  const inM = sumAmounts(ps.filter((p) => p.date.startsWith(mon)));
  const outM = sumAmounts(vp.filter((p) => p.date.startsWith(mon)));
  const act = activeBookings(db);
  const owedToUs = act.reduce((s, b) => s + pending(db, b), 0);
  const weOwe = act.reduce((s, b) => s + bookingVendorDue(db, b), 0);
  const ms = months(6);
  const series = ms.map((m) => ({ m, inn: sumAmounts(ps.filter((p) => p.date.startsWith(m))), out: sumAmounts(vp.filter((p) => p.date.startsWith(m))) }));
  const max = Math.max(1, ...series.flatMap((s) => [s.inn, s.out]));

  function exportCsv() {
    const rows: (string | number)[][] =
      tab === "in"
        ? [["Date", "Receipt", "Booking", "Customer", "Mode", "Reference", "Amount"], ...ps.map((p) => [p.date, p.receiptNo, db.bookings[p.bookingId]?.code || "", db.bookings[p.bookingId]?.customer?.name || "", p.mode, p.ref, p.amount])]
        : [["Date", "Vendor", "Booking", "Customer", "Mode", "Reference", "Amount"], ...vp.map((p) => [p.date, (p.hallId ? db.halls[p.hallId]?.name : db.vendors[p.vendorId]?.name) || "", db.bookings[p.bookingId]?.code || "", db.bookings[p.bookingId]?.customer?.name || "", p.mode, p.ref, p.amount])];
    const url = URL.createObjectURL(new Blob([csv(rows)], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `nandan-events-${tab === "in" ? "received" : "paid-out"}-${today()}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="animate-in">
      <PageHead title="Money" sub={new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" })} />
      <div className="grid grid-cols-2 gap-3 px-4 pt-3 sm:px-6 lg:grid-cols-4">
        {[
          ["Received this month", rupees(inM), "text-ok"],
          ["Paid out this month", rupees(outM), ""],
          ["Customers still owe", rupees(owedToUs), "text-bad"],
          ["We still owe vendors and halls", rupees(weOwe), "text-warn"],
        ].map(([l, v, c]) => (
          <div key={l} className="card p-4">
            <span className="text-xs font-semibold text-soft">{l}</span>
            <b className={cx("tabular mt-1 block text-xl font-extrabold", c)}>{v}</b>
          </div>
        ))}
      </div>

      <section className="card mx-4 mt-4 p-5 sm:mx-6" aria-label="Last six months">
        <div className="mb-4 flex items-center gap-4 text-xs font-semibold text-soft">
          <b className="flex-1 text-base text-ink">Last six months</b>
          <span className="flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-sm bg-ok" /> Received
          </span>
          <span className="flex items-center gap-1.5">
            <i className="h-2.5 w-2.5 rounded-sm bg-mute" /> Paid out
          </span>
        </div>
        <div className="flex h-40 items-end gap-3">
          {series.map((s) => (
            <div key={s.m} className="flex h-full flex-1 flex-col justify-end gap-1">
              <div className="flex flex-1 items-end justify-center gap-1">
                <div className="w-1/3 max-w-6 rounded-t bg-ok transition-[height] duration-700" style={{ height: `${(s.inn / max) * 100}%` }} title={`Received ${rupees(s.inn)}`} />
                <div className="w-1/3 max-w-6 rounded-t bg-mute/60 transition-[height] duration-700" style={{ height: `${(s.out / max) * 100}%` }} title={`Paid out ${rupees(s.out)}`} />
              </div>
              <span className="text-center text-[11px] font-semibold text-soft">{new Date(s.m + "-01").toLocaleDateString("en-IN", { month: "short" })}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="flex items-center gap-2 px-4 pt-5 sm:px-6">
        <Chip active={tab === "in"} onClick={() => setTab("in")}>
          Received
        </Chip>
        <Chip active={tab === "out"} onClick={() => setTab("out")}>
          Paid out
        </Chip>
        <span className="flex-1" />
        <Button variant="line" size="sm" onClick={exportCsv}>
          <Download /> Export CSV
        </Button>
      </div>
      <div className="card mx-4 mt-3 overflow-hidden sm:mx-6">
        {(tab === "in" ? ps : vp).length ? (
          <table className="w-full text-sm">
            <tbody>
              {tab === "in"
                ? ps.map((p) => (
                    <tr key={p.id} className="border-b border-line last:border-0">
                      <td className="p-3">
                        {fmtShort(p.date)}
                        <span className="block text-xs text-soft">
                          {p.receiptNo} · {p.mode}
                        </span>
                      </td>
                      <td className="p-3">
                        <Link className="font-semibold text-brand-ink hover:underline" to={`/event/${p.bookingId}`}>
                          {db.bookings[p.bookingId]?.customer?.name}
                        </Link>
                      </td>
                      <td className="tabular p-3 text-right font-bold">{rupees(p.amount)}</td>
                      <td className="w-12 p-2">
                        <Button variant="ghost" size="sm" aria-label="Receipt PDF" onClick={() => receiptPdf(db, p)}>
                          <FileText />
                        </Button>
                      </td>
                    </tr>
                  ))
                : vp.map((p) => (
                    <tr key={p.id} className="border-b border-line last:border-0">
                      <td className="p-3">
                        {fmtShort(p.date)}
                        <span className="block text-xs text-soft">
                          {p.hallId ? `${db.halls[p.hallId]?.name} (hall)` : db.vendors[p.vendorId]?.name} · {p.mode}
                        </span>
                      </td>
                      <td className="p-3">
                        <Link className="font-semibold text-brand-ink hover:underline" to={`/event/${p.bookingId}`}>
                          {db.bookings[p.bookingId]?.customer?.name}
                        </Link>
                      </td>
                      <td className="tabular p-3 text-right font-bold">{rupees(p.amount)}</td>
                    </tr>
                  ))}
            </tbody>
          </table>
        ) : (
          <div className="p-4">
            <Empty>Nothing yet.</Empty>
          </div>
        )}
      </div>
    </div>
  );
}
