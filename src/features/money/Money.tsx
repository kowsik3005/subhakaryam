import { Download, FileText } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { activeBookings, bookingVendorDue, bookingVendorLines, list, pending, received } from "../../data/selectors";
import { useStore } from "../../data/store";
import { fmtShort, rupees, today } from "../../domain/format";
import { bookingTotal, netAmounts as sumAmounts, vendorCost } from "../../domain/money";
import type { Booking, Payment, VendorPayment } from "../../domain/types";
import { PaySheet, PayVendorSheet } from "../event/sheets";
import { PageHead } from "../../layout/Shell";
import { receiptPdf } from "../../pdf/pdf";
import { Button, Chip, Empty, Input, Option, Sheet, cx } from "../../ui/kit";

type EditPay = { kind: "payment"; payment: Payment } | { kind: "payVendor"; payment: VendorPayment } | null;

/** Lets you jump straight to recording a payment for an event, without opening it and scrolling
 * to the Money card first — search by customer name, phone or booking code, pick one, done. */
function PickEventSheet({ kind, onClose }: { kind: "payment" | "payVendor"; onClose: () => void }) {
  const { db } = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const all = activeBookings(db);
  const needle = q.trim().toLowerCase();
  const rows = needle
    ? all.filter((b: Booking) => [b.customer?.name, b.customer?.phone, b.code].some((x) => (x || "").toLowerCase().includes(needle)))
    : all;
  return (
    <Sheet open onClose={onClose} title={kind === "payment" ? "Record a customer payment" : "Pay a vendor or hall"} sub="Pick the event first.">
      <div className="grid grid-cols-1 gap-3">
        <Input autoFocus placeholder="Search name, phone or booking number" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search events" />
        {rows.length ? (
          <div className="grid grid-cols-1 gap-2">
            {rows.map((b) => (
              <Option key={b.id} selected={false} onClick={() => nav(`/event/${b.id}?do=${kind}`)} title={b.customer?.name || "Booking"} sub={`${b.type || "Event"} · ${b.code}`} />
            ))}
          </div>
        ) : (
          <Empty>No active events match.</Empty>
        )}
      </div>
    </Sheet>
  );
}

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
  const [editPay, setEditPay] = useState<EditPay>(null);
  const [pick, setPick] = useState<"payment" | "payVendor" | null>(null);
  const ps = list(db, "payments").sort((a, b) => b.date.localeCompare(a.date));
  const vp = list(db, "vpayments").sort((a, b) => b.date.localeCompare(a.date));
  const mon = today().slice(0, 7);
  const inM = sumAmounts(ps.filter((p) => p.date.startsWith(mon)));
  const outM = sumAmounts(vp.filter((p) => p.date.startsWith(mon)));
  const act = activeBookings(db);
  const owedToUs = act.reduce((s, b) => s + pending(db, b), 0);
  const weOwe = act.reduce((s, b) => s + bookingVendorDue(db, b), 0);
  // Cash profit: what's actually in hand right now, across every event ever. Expected profit:
  // what active events will net once everything is collected and every vendor is paid.
  const cashProfit = sumAmounts(ps) - sumAmounts(vp);
  const expectedProfit = act.reduce((s, b) => s + (bookingTotal(b) - vendorCost(b)), 0);
  const ms = months(6);
  const series = ms.map((m) => ({ m, inn: sumAmounts(ps.filter((p) => p.date.startsWith(m))), out: sumAmounts(vp.filter((p) => p.date.startsWith(m))) }));
  const max = Math.max(1, ...series.flatMap((s) => [s.inn, s.out]));
  // Per event: what the customer pays us, what we pay vendors and halls for it, and the profit either way.
  const perEvent = list(db, "bookings")
    .filter((b) => b.status !== "cancelled")
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .map((b) => {
      const total = bookingTotal(b);
      const customerPaid = received(db, b.id);
      const cost = vendorCost(b);
      const vendorPaid = bookingVendorLines(db, b).reduce((s, l) => s + l.paid, 0);
      return { b, total, customerPaid, cost, vendorPaid, profitSoFar: customerPaid - vendorPaid, expectedProfit: total - cost };
    });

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
      <PageHead
        title="Money"
        sub={new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
        action={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setPick("payment")}>
              Record payment
            </Button>
            <Button size="sm" variant="line" onClick={() => setPick("payVendor")}>
              Pay vendor / hall
            </Button>
          </div>
        }
      />
      <div className="mx-4 mt-3 rounded-xl bg-ok-soft p-4 sm:mx-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-sm font-semibold text-ok">Profit in hand right now (everything collected − everything paid out, ever)</span>
          <b className="tabular text-2xl text-ok">{rupees(cashProfit)}</b>
        </div>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2 text-soft">
          <span className="text-xs">Expected profit once active events are fully settled</span>
          <b className="tabular text-sm">{rupees(expectedProfit)}</b>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 px-4 pt-3 sm:px-6 lg:grid-cols-4">
        {[
          ["Received this month", rupees(inM), "text-ok"],
          ["Paid out this month", rupees(outM), ""],
          ["Customers still owe", rupees(owedToUs), "text-bad"],
          ["We still owe vendors and halls", rupees(weOwe), "text-warn"],
        ].map(([l, v, c]) => (
          <div key={l} className="card p-4">
            <span className="text-xs font-semibold text-soft">{l}</span>
            <b className={cx("tabular mt-1 block text-xl font-semibold", c)}>{v}</b>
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

      <section className="card mx-4 mt-4 overflow-hidden sm:mx-6" aria-label="By event">
        <h2 className="p-5 pb-0 text-base font-semibold">By event</h2>
        {perEvent.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold text-soft">
                  <th className="p-3 font-semibold">Event</th>
                  <th className="p-3 text-right font-semibold">Customer paid</th>
                  <th className="p-3 text-right font-semibold">Paid to vendors/halls</th>
                  <th className="p-3 text-right font-semibold">Profit so far</th>
                  <th className="p-3 text-right font-semibold">Expected profit</th>
                </tr>
              </thead>
              <tbody>
                {perEvent.map(({ b, customerPaid, vendorPaid, profitSoFar, expectedProfit }) => (
                  <tr key={b.id} className="border-b border-line last:border-0 hover:bg-raised/60">
                    <td className="p-3">
                      <Link className="font-semibold text-brand-ink hover:underline" to={`/event/${b.id}`}>
                        {b.customer?.name}
                      </Link>
                      <span className="block text-xs text-soft">
                        {b.code} · {b.date ? fmtShort(b.date) : "no date"}
                      </span>
                    </td>
                    <td className="tabular p-3 text-right font-semibold text-ok">{rupees(customerPaid)}</td>
                    <td className="tabular p-3 text-right font-semibold">{rupees(vendorPaid)}</td>
                    <td className="tabular p-3 text-right font-semibold">{rupees(profitSoFar)}</td>
                    <td className="tabular p-3 text-right text-soft">{rupees(expectedProfit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4">
            <Empty>No events yet.</Empty>
          </div>
        )}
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
                    <tr key={p.id} className="cursor-pointer border-b border-line last:border-0 hover:bg-raised/60" onClick={() => setEditPay({ kind: "payment", payment: p })}>
                      <td className="p-3">
                        {fmtShort(p.date)}
                        <span className="block text-xs text-soft">
                          {p.receiptNo} · {p.mode}{p.note && ` · ${p.note}`}
                        </span>
                      </td>
                      <td className="p-3">
                        <Link className="font-semibold text-brand-ink hover:underline" to={`/event/${p.bookingId}`} onClick={(e) => e.stopPropagation()}>
                          {db.bookings[p.bookingId]?.customer?.name}
                        </Link>
                      </td>
                      <td className="tabular p-3 text-right font-semibold">{rupees(p.amount)}</td>
                      <td className="w-12 p-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label="Receipt PDF"
                          onClick={(e) => {
                            e.stopPropagation();
                            receiptPdf(db, p);
                          }}
                        >
                          <FileText />
                        </Button>
                      </td>
                    </tr>
                  ))
                : vp.map((p) => (
                    <tr key={p.id} className="cursor-pointer border-b border-line last:border-0 hover:bg-raised/60" onClick={() => setEditPay({ kind: "payVendor", payment: p })}>
                      <td className="p-3">
                        {fmtShort(p.date)}
                        <span className="block text-xs text-soft">
                          {p.hallId ? `${db.halls[p.hallId]?.name} (hall)` : db.vendors[p.vendorId]?.name} · {p.mode}{p.note && ` · ${p.note}`}
                        </span>
                      </td>
                      <td className="p-3">
                        <Link className="font-semibold text-brand-ink hover:underline" to={`/event/${p.bookingId}`} onClick={(e) => e.stopPropagation()}>
                          {db.bookings[p.bookingId]?.customer?.name}
                        </Link>
                      </td>
                      <td className="tabular p-3 text-right font-semibold">{rupees(p.amount)}</td>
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
      {editPay?.kind === "payment" && db.bookings[editPay.payment.bookingId] && <PaySheet b={db.bookings[editPay.payment.bookingId]} payment={editPay.payment} open onClose={() => setEditPay(null)} />}
      {editPay?.kind === "payVendor" && db.bookings[editPay.payment.bookingId] && <PayVendorSheet b={db.bookings[editPay.payment.bookingId]} payment={editPay.payment} open onClose={() => setEditPay(null)} />}
      {pick && <PickEventSheet kind={pick} onClose={() => setPick(null)} />}
    </div>
  );
}
