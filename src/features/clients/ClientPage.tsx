import { ArrowLeft, CalendarPlus, FileText, MessageCircle, Pencil, Phone } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useStore } from "../../data/store";
import { KIND_LABEL } from "../../domain/constants";
import { EVENT_STATUS, eventStatus } from "../../domain/eventStatus";
import { PAYMENT_STATUS_LABEL, paymentStatus } from "../../domain/finance";
import { fmtShort, rupees, waLink } from "../../domain/format";
import { clientAccount } from "../../domain/ledger";
import { receiptPdf } from "../../pdf/pdf";
import { Button, Card, Empty, LinkButton, Pill, cx } from "../../ui/kit";
import { StatStrip } from "../../ui/page";
import { useQuick } from "../quick/QuickActions";
import { ClientSheet } from "./ClientSheet";

export default function ClientPage() {
  const { id = "" } = useParams();
  const { db, canEdit, canMoney } = useStore();
  const nav = useNavigate();
  const quick = useQuick();
  const c = db.clients[id];
  const a = useMemo(() => (c ? clientAccount(db, c) : null), [db, c]);
  const [edit, setEdit] = useState(false);

  if (!c || !a)
    return (
      <div className="p-6">
        <Empty>
          Client not found.{" "}
          <Link to="/clients" className="font-medium underline">
            All clients
          </Link>
        </Empty>
      </div>
    );

  const ids = new Set(a.events.map((e) => e.b.id));
  const payments = Object.values(db.payments)
    .filter((p) => ids.has(p.bookingId))
    .sort((x, y) => y.date.localeCompare(x.date));

  return (
    <div className="animate-in pb-8">
      <header className="px-4 pt-5 sm:px-6 lg:pt-7">
        <Link to="/clients" className="inline-flex items-center gap-1 text-[13px] text-soft hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Clients
        </Link>
        <div className="mt-2 flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[24px] font-semibold leading-tight tracking-tight">{c.name}</h1>
            <p className="mt-1 text-[14px] text-soft">{[c.phone || "No phone", c.email, c.address].filter(Boolean).join(" · ")}</p>
            <p className="mt-1 text-xs text-mute">Client since {fmtShort(c.createdAt.slice(0, 10))}</p>
          </div>
          <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
            {c.phone && (
              <>
                <LinkButton variant="line" href={`tel:${c.phone}`}>
                  <Phone /> Call
                </LinkButton>
                <LinkButton variant="line" target="_blank" rel="noopener" href={waLink(c.phone, `Namaskaram ${c.name} garu,`)}>
                  <MessageCircle /> WhatsApp
                </LinkButton>
              </>
            )}
            {canEdit && (
              <>
                <Button variant="line" onClick={() => setEdit(true)}>
                  <Pencil /> Edit
                </Button>
                <Button onClick={() => nav(`/new?client=${c.id}`)}>
                  <CalendarPlus /> New event
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="px-4 pt-4 sm:px-6">
        <StatStrip
          items={[
            { label: "Events", value: `${a.events.filter((e) => !e.b.draft).length}`, sub: a.nextDate ? `next on ${fmtShort(a.nextDate)}` : a.lastDate ? `last on ${fmtShort(a.lastDate)}` : "" },
            { label: "Total value", value: a.contract },
            { label: "Received", value: a.received, tone: "ok" },
            { label: "Outstanding", value: a.outstanding, tone: a.outstanding > 0 ? "warn" : undefined },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 px-4 pt-4 sm:px-6 lg:grid-cols-[1fr_320px]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Card title="Events">
            {a.events.length ? (
              <div className="-mx-4 divide-y divide-line sm:-mx-5">
                {a.events.map(({ b, f }) => {
                  const st = eventStatus(b);
                  const ps = paymentStatus(f);
                  return (
                    <div key={b.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                      <Link to={`/event/${b.id}`} className="min-w-0 flex-1">
                        <b className="block truncate text-[15px] font-medium hover:underline">{b.title || b.type}</b>
                        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-mute">
                          {b.date ? fmtShort(b.date) : "No date"} · {b.code}
                          <Pill tone={EVENT_STATUS[st].tone}>{EVENT_STATUS[st].label}</Pill>
                          {f.contract > 0 && <Pill tone={ps === "paid" ? "ok" : ps === "partial" ? "warn" : "mute"}>{PAYMENT_STATUS_LABEL[ps]}</Pill>}
                        </span>
                      </Link>
                      <span className="text-right">
                        <b className="tabular block text-sm font-semibold">{rupees(f.contract)}</b>
                        <span className={cx("tabular block text-xs", f.clientBalance > 0 ? "text-warn" : "text-mute")}>{f.clientBalance > 0 ? `${rupees(f.clientBalance)} due` : `${rupees(f.received)} received`}</span>
                      </span>
                      {canMoney && !b.draft && b.status !== "cancelled" && f.clientBalance > 0 && (
                        <Button size="sm" variant="line" onClick={() => quick.open("payment", b.id)}>
                          Record payment
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty>No events yet.</Empty>
            )}
          </Card>
          <Card title="Payments received">
            {payments.length ? (
              <div className="-mx-4 divide-y divide-line sm:-mx-5">
                {payments.map((p) => {
                  const b = db.bookings[p.bookingId];
                  const refund = p.kind === "refund";
                  return (
                    <div key={p.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm">
                          {fmtShort(p.date)} · {KIND_LABEL[p.kind] || "Payment"}
                        </span>
                        <span className="block truncate text-xs text-mute">
                          {b?.type || "Event"} · {p.mode}
                          {p.receiptNo ? ` · ${p.receiptNo}` : ""}
                        </span>
                      </span>
                      <b className={cx("tabular text-sm font-semibold", refund ? "text-bad" : "text-ok")}>
                        {refund ? "−" : ""}
                        {rupees(p.amount)}
                      </b>
                      {!refund && (
                        <Button variant="ghost" size="sm" aria-label={`Receipt ${p.receiptNo}`} onClick={() => receiptPdf(db, p)}>
                          <FileText />
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <Empty>No payments yet.</Empty>
            )}
          </Card>
        </div>
        <Card title="Notes" className="content-start self-start">
          <p className="whitespace-pre-line break-words text-sm">{c.notes || <span className="text-mute">No notes. Use Edit to add preferences or family details.</span>}</p>
        </Card>
      </div>
      {edit && <ClientSheet id={c.id} onClose={() => setEdit(false)} />}
    </div>
  );
}
