import { ArrowLeft, HandCoins, MessageCircle, Pencil, Phone } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { KIND_LABEL } from "../../domain/constants";
import { fmtShort, rupees, today, waLink } from "../../domain/format";
import { duesByPayee, payables, payeeAccount } from "../../domain/ledger";
import type { Booking, VendorPayment } from "../../domain/types";
import { Button, Card, Empty, LinkButton, Pill, cx } from "../../ui/kit";
import { StatStrip, Table } from "../../ui/page";
import { PayVendorSheet } from "../event/sheets";
import { SettleSheet } from "./SettleSheet";
import { HallSheet, VendorSheet } from "./sheets";

/** One vendor or hall: who they are, every event they're on, what we agreed, paid and still owe. */
export default function VendorPage() {
  const { id = "" } = useParams();
  const { db, canMoney, canEdit } = useStore();
  const v = db.vendors[id];
  const h = db.halls[id];
  const kind = h && !v ? "hall" : "vendor";
  const a = useMemo(() => payeeAccount(db, id, kind), [db, id, kind]);
  const dues = useMemo(() => duesByPayee(payables(db)).find((x) => x.id === id && x.type === kind), [db, id, kind]);
  const [settle, setSettle] = useState(false);
  const [edit, setEdit] = useState(false);
  const [pay, setPay] = useState<{ b: Booking; payment?: VendorPayment } | null>(null);

  if (!v && !h)
    return (
      <div className="p-6">
        <Empty>
          Vendor not found.{" "}
          <Link to="/vendors" className="font-medium underline">
            All vendors
          </Link>
        </Empty>
      </div>
    );

  const name = v ? v.name : h.name;
  const phone = v ? v.phone : h.phone;
  const payments = list(db, "vpayments")
    .filter((p) => (kind === "hall" ? p.hallId === id : p.vendorId === id && !p.hallId))
    .sort((x, y) => y.date.localeCompare(x.date));
  const holds = kind === "hall" ? list(db, "holds").filter((x) => x.hallId === id && x.date >= today()).sort((x, y) => x.date.localeCompare(y.date)) : [];

  return (
    <div className="animate-in pb-8">
      <header className="px-4 pt-5 sm:px-6 lg:pt-7">
        <Link to={kind === "hall" ? "/vendors?tab=halls" : "/vendors"} className="inline-flex items-center gap-1 text-[13px] text-soft hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> {kind === "hall" ? "Halls" : "Vendors"}
        </Link>
        <div className="mt-2 flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-[24px] font-semibold leading-tight tracking-tight">{name}</h1>
            <p className="mt-1 text-[14px] text-soft">
              {v ? [v.cat || "Other", v.contact, v.area].filter(Boolean).join(" · ") : [h.area, h.capacity ? `up to ${h.capacity} guests` : "", h.ac, h.contact].filter(Boolean).join(" · ")}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {v?.score ? <Pill>Rating {v.score}/100</Pill> : null}
              {v?.backup && <Pill>Backup</Pill>}
              {a.upcoming > 0 && <Pill tone="info">{a.upcoming} upcoming</Pill>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
            {canMoney && dues && (
              <Button onClick={() => setSettle(true)}>
                <HandCoins /> Pay {rupees(dues.amount)}
              </Button>
            )}
            {phone && (
              <>
                <LinkButton variant="line" href={`tel:${phone}`}>
                  <Phone /> Call
                </LinkButton>
                <LinkButton variant="line" target="_blank" rel="noopener" href={waLink(phone, `Namaskaram ${name} garu,`)}>
                  <MessageCircle /> WhatsApp
                </LinkButton>
              </>
            )}
            {canEdit && (
              <Button variant="line" onClick={() => setEdit(true)}>
                <Pencil /> Edit
              </Button>
            )}
          </div>
        </div>
      </header>

      <div className="px-4 pt-4 sm:px-6">
        <StatStrip
          items={[
            { label: "Events", value: `${a.events.length}`, sub: `${a.upcoming} upcoming` },
            { label: "Agreed", value: a.agreed, sub: "across all events" },
            { label: "Paid", value: a.paid, sub: `${payments.length} payments` },
            a.overpaid > 0 && a.balance <= 0 ? { label: "Paid extra", value: a.overpaid, tone: "warn" } : { label: "Still to pay", value: a.balance, tone: a.balance > 0 ? "warn" : undefined },
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 px-4 pt-4 sm:px-6 lg:grid-cols-[1fr_320px]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Card title="Events">
            {a.events.length ? (
              <Table head={["Event", "Services", "Agreed", "Paid", "Balance", ""]} right={[2, 3, 4]} className="-mx-4 sm:-mx-5">
                {a.events.map(({ b, acc }) => (
                  <tr key={b.id} className="border-b border-line last:border-0">
                    <td className="px-3 py-2.5">
                      <Link to={`/event/${b.id}?tab=vendors`} className="font-medium hover:underline">
                        {b.customer.name}
                      </Link>
                      <span className="block text-xs text-mute">
                        {b.type} · {b.date ? fmtShort(b.date) : "no date"}
                        {b.status === "cancelled" && " · cancelled"}
                      </span>
                    </td>
                    <td className="max-w-[220px] truncate px-3 py-2.5 text-soft">{acc.services.join(", ") || "—"}</td>
                    <td className="tabular px-3 py-2.5 text-right">{rupees(acc.agreed)}</td>
                    <td className="tabular px-3 py-2.5 text-right">{rupees(acc.paid)}</td>
                    <td className={cx("tabular px-3 py-2.5 text-right font-medium", acc.balance > 0 && "text-warn")}>{acc.balance > 0 ? rupees(acc.balance) : acc.overpaid > 0 ? <span className="text-info">+{rupees(acc.overpaid)}</span> : "Paid"}</td>
                    <td className="px-3 py-2 text-right">
                      {canMoney && acc.balance > 0 && b.status !== "cancelled" && (
                        <Button size="sm" variant="line" onClick={() => setPay({ b })}>
                          Pay
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Empty>Not on any event yet. Assign them from an event's Services tab or the new event wizard.</Empty>
            )}
          </Card>
          <Card title="Payments">
            {payments.length ? (
              <div className="-mx-4 divide-y divide-line sm:-mx-5">
                {payments.map((p) => {
                  const b = db.bookings[p.bookingId];
                  return (
                    <button key={p.id} type="button" disabled={!canMoney || !b} onClick={() => b && setPay({ b, payment: p })} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-raised/60 disabled:cursor-default sm:px-5">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm">
                          {fmtShort(p.date)} · {KIND_LABEL[p.kind] || "Payment"}
                          {p.kind === "refund" ? " (they returned)" : ""}
                        </span>
                        <span className="block truncate text-xs text-mute">
                          {b ? `${b.customer.name} · ${b.type}` : "Event removed"} · {p.mode}
                          {p.ref ? ` · ${p.ref}` : ""}
                          {p.by ? ` · by ${p.by}` : ""}
                        </span>
                      </span>
                      <b className={cx("tabular text-sm font-semibold", p.kind === "refund" && "text-ok")}>{p.kind === "refund" ? "−" : ""}{rupees(p.amount)}</b>
                    </button>
                  );
                })}
              </div>
            ) : (
              <Empty>No payments yet.</Empty>
            )}
          </Card>
        </div>
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Card title="Details">
            <dl className="grid grid-cols-1 gap-2.5 text-sm">
              {(v
                ? [
                    ["Phone", v.phone],
                    ["Contact person", v.contact],
                    ["Address", v.address || v.area],
                    ["Usual rate", v.rate ? `${rupees(v.rate)} per ${v.unit || "event"}` : ""],
                    ["Payment details", v.payDetails],
                    ["Notes", v.notes],
                  ]
                : [
                    ["Manager", [h.contact, h.phone].filter(Boolean).join(" · ")],
                    ["Rent", /^\d+$/.test(h.rent.trim()) ? rupees(Number(h.rent)) : h.rent],
                    ["Capacity", h.capacity ? `${h.capacity} guests` : ""],
                    ["Notes", h.notes],
                  ]
              ).map(([k, val]) => (
                <div key={k}>
                  <dt className="text-xs text-mute">{k}</dt>
                  <dd className="whitespace-pre-line break-words">{val || <span className="text-mute">—</span>}</dd>
                </div>
              ))}
            </dl>
          </Card>
          {kind === "hall" && (
            <Card title="Upcoming dates">
              {holds.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {holds.map((x) => (
                    <Link key={x.id} to={`/event/${x.bookingId}`}>
                      <Pill tone={x.state === "booked" ? "bad" : "warn"}>
                        {fmtShort(x.date)} · {x.state === "booked" ? "Booked" : "Held"}
                      </Pill>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-soft">No upcoming bookings.</p>
              )}
            </Card>
          )}
        </div>
      </div>

      {edit && (kind === "hall" ? <HallSheet id={id} onClose={() => setEdit(false)} /> : <VendorSheet id={id} onClose={() => setEdit(false)} />)}
      {settle && dues && <SettleSheet dues={dues} onClose={() => setSettle(false)} />}
      {pay && <PayVendorSheet b={pay.b} payment={pay.payment} payeeId={pay.payment ? undefined : id} open onClose={() => setPay(null)} />}
    </div>
  );
}
