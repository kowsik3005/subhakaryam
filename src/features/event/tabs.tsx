import { Check, Copy, ExternalLink, FileText, Link2, MessageCircle, MessagesSquare, Pencil, Phone, Plus, RotateCcw } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useOps } from "../../data/ops";
import { bookingPayments, list, venueName } from "../../data/selectors";
import { useStore } from "../../data/store";
import { eventThreads, linkOf, linkState, LINK_STATE } from "../../domain/chat";
import { EXPENSE_CATEGORIES, EXPENSE_STATUS, KIND_LABEL, PRIORITY_LABEL, VENDOR_STATUS } from "../../domain/constants";
import type { EventFinance, VendorAccount } from "../../domain/finance";
import { fmtDate, fmtShort, rupees, today, waLink } from "../../domain/format";
import { STEPS, STEPS_SHORT, type NextAction } from "../../domain/journey";
import { lineTotal, scheduleStatus } from "../../domain/money";
import { newId } from "../../domain/planning";
import type { Booking, Expense, ExpenseStatus, LineItem, Payment, VendorPayment } from "../../domain/types";
import { trackingUrl } from "../../lib/env";
import { dayPlanPdf, receiptPdf } from "../../pdf/pdf";
import { Button, Card, ConfirmButton, Empty, Input, LinkButton, Pill, Progress, Select, cx } from "../../ui/kit";
import { useToast } from "../../ui/toast";
import { bookingInfo, useRunAction } from "../shared";
import { ConfirmedSheet } from "../quote/ConfirmedSheet";
import { QuoteCard } from "../quote/QuoteCard";
import { EventCatalogue } from "../quote/EventCatalogue";
import { JobLinkButton } from "../chat/JobLinkButton";
import { ProgrammeCard } from "./ProgrammeCard";

export type Open =
  | { kind: "details" | "plan" | "payment" | "refund" | "agreement" | "addTask" | "dayplan" | "finish" | "expense" }
  | { kind: "payVendor"; payeeId?: string }
  | { kind: "function"; index: number }
  | { kind: "service"; index: number; fn?: string; template?: Partial<LineItem>; insertAt?: number }
  | { kind: "task"; index: number }
  | { kind: "editPayment"; payment: Payment }
  | { kind: "editVendorPayment"; payment: VendorPayment }
  | { kind: "editExpense"; expense: Expense };

export interface TabProps {
  b: Booking;
  f: EventFinance;
  open: (o: Open) => void;
}

const tone = (n: number) => (n < 0 ? "text-bad" : "");

/* ============================== Summary ============================== */

export function SummaryTab({ b, f, open }: TabProps) {
  const { db, canEdit, canMoney } = useStore();
  const ops = useOps();
  const toast = useToast();
  const run = useRunAction();
  const { journey: j, next } = bookingInfo(db, b);
  const [noteText, setNoteText] = useState("");
  const [allNotes, setAllNotes] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const notes = list(db, "notes")
    .filter((x) => x.bookingId === b.id)
    .sort((x, y) => y.at.localeCompare(x.at));
  const link = trackingUrl(b.trackToken);
  const openFor = (a: NextAction) => {
    if (!a.kind) return;
    if (a.kind === "service") open({ kind: "service", index: a.index ?? -1 });
    else if (a.kind === "task") open({ kind: "task", index: a.index ?? -1 });
    else if (a.kind === "payVendor") open({ kind: "payVendor" });
    else open({ kind: a.kind } as Open);
  };
  const openTasks = b.tasks.filter((t) => !t.done);
  const unassigned = b.items.filter((i) => i.cat !== "Hall" && !i.vendorId && i.rate > 0).length;
  const client = b.clientId ? db.clients[b.clientId] : undefined;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr]">
      <div className="grid grid-cols-1 content-start gap-4">
        {next.button && b.status === "active" && !b.draft && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface p-4 shadow-card">
            <div className="min-w-0 flex-1">
              <span className="text-xs font-medium uppercase tracking-wide text-mute">Next step</span>
              <b className="mt-0.5 block text-[15px] font-semibold">{next.title}</b>
              {next.subtitle && <span className="block truncate text-[13px] text-soft">{next.subtitle}</span>}
            </div>
            {canEdit && <Button onClick={() => run(b, next, openFor)}>{next.button}</Button>}
          </div>
        )}
        {b.draft && (
          <QuoteCard b={b} onConfirmed={() => setConfirmed(true)} />
        )}
        {confirmed && !b.draft && (
          <ConfirmedSheet
            b={b}
            onClose={() => setConfirmed(false)}
            onAgreement={() => (setConfirmed(false), open({ kind: "agreement" }))}
            onVendors={() => (setConfirmed(false), setTimeout(() => document.getElementById("sec-vendors")?.scrollIntoView({ behavior: "smooth" }), 60))}
          />
        )}

        <Card title="Progress">
          <ol className="flex gap-1 overflow-x-auto pb-1">
            {STEPS.map((s, i) => {
              const done = j.done[i];
              const cur = i === j.current;
              return (
                <li key={s} className="flex min-w-[52px] flex-1 flex-col items-center gap-1.5 text-center">
                  <span className={cx("grid h-6 w-6 place-items-center rounded-full text-xs", done ? "bg-ok text-white" : cur ? "border-2 border-ink bg-surface" : "bg-line")}>{done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
                  <span className={cx("text-[11px] font-medium", cur ? "text-ink" : done ? "text-soft" : "text-mute")}>
                    <span className="lg:hidden">{STEPS_SHORT[i]}</span>
                    <span className="hidden lg:inline">{s}</span>
                  </span>
                </li>
              );
            })}
          </ol>
          <div className="mt-3 grid grid-cols-1 gap-2 border-t border-line pt-3 text-sm sm:grid-cols-3">
            <Glance label="Services" value={`${b.items.length}`} sub={unassigned ? `${unassigned} without a vendor` : "All assigned"} warn={unassigned > 0} />
            <Glance label="Open tasks" value={`${openTasks.length}`} sub={openTasks.some((t) => t.due && t.due < today()) ? "Some overdue" : "On track"} warn={openTasks.some((t) => t.due && t.due < today())} />
            <Glance label="Agreement" value={b.agreement?.signedAt ? "Signed" : b.agreement?.sentAt ? "Sent" : "Not sent"} sub={b.agreement?.signedAt ? fmtShort(b.agreement.signedAt) : ""} warn={!b.agreement?.sentAt} />
          </div>
        </Card>

        <Card
          title="Details"
          action={
            canEdit && (
              <Button variant="line" size="sm" onClick={() => open({ kind: "details" })}>
                <Pencil /> Edit
              </Button>
            )
          }
        >
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 text-sm sm:grid-cols-2">
            <Item label="Client">
              {client ? (
                <Link to={`/client/${client.id}`} className="font-medium hover:underline">
                  {b.customer.name}
                </Link>
              ) : (
                b.customer.name
              )}
              {b.customer.phone && (
                <a className="ml-2 inline-flex items-center gap-1 text-soft hover:text-ink" href={`tel:${b.customer.phone}`}>
                  <Phone className="h-3.5 w-3.5" />
                  {b.customer.phone}
                </a>
              )}
            </Item>
            <Item label="Event">{[b.type, b.title].filter(Boolean).join(" · ") || "—"}</Item>
            <Item label="Date">
              {b.date ? fmtDate(b.date) : "Not set"}
              {(b.startTime || b.endTime) && <span className="text-soft"> · {[b.startTime, b.endTime].filter(Boolean).join("–")}</span>}
            </Item>
            <Item label="Guests">{b.guests || "—"}</Item>
            <Item label="Venue">{venueName(db, b) || "—"}</Item>
            <Item label="Address">{b.address || b.customer.address || "—"}</Item>
            <Item label="Booking no.">{b.code}</Item>
            <Item label="Created">
              {b.createdAt ? fmtShort(b.createdAt.slice(0, 10)) : "—"}
              {b.owner && <span className="text-soft"> by {b.owner}</span>}
            </Item>
          </dl>
          {b.internalNotes && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-raised px-3 py-2 text-sm text-soft">{b.internalNotes}</p>}
        </Card>

        <Card title="Activity" action={<span className="text-xs text-mute">Team only</span>}>
          {canEdit && (
            <form
              className="flex gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!noteText.trim()) return;
                await ops.note(b.id, noteText.trim());
                setNoteText("");
                toast("Note added");
              }}
            >
              <Input placeholder="Add a note: call, meeting, decision…" value={noteText} onChange={(e) => setNoteText(e.target.value)} aria-label="New note" />
              <Button variant="line">Add</Button>
            </form>
          )}
          <div className="mt-2">
            {notes.slice(0, allNotes ? 999 : 8).map((x) => (
              <div key={x.id} className="border-b border-line py-2.5 text-sm last:border-0">
                <span className="text-xs text-mute">
                  {new Date(x.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                  {x.by && ` · ${x.by}`}
                </span>
                <p>{x.text}</p>
              </div>
            ))}
            {!notes.length && <p className="pt-2 text-sm text-mute">Changes and notes appear here.</p>}
            {notes.length > 8 && !allNotes && (
              <Button variant="ghost" size="sm" onClick={() => setAllNotes(true)}>
                Show all {notes.length}
              </Button>
            )}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 content-start gap-4">
        <Card title="Money at a glance">
          <Progress tone="ok" className="!h-2" value={f.contract ? (f.received / f.contract) * 100 : 0} />
          <div className="mt-3 grid grid-cols-1 gap-1.5 text-sm">
            <Line label="Received" value={f.received} sub={`of ${rupees(f.contract)}`} />
            <Line label="Client still owes" value={Math.max(0, f.clientBalance)} />
            <Line label="We still owe vendors" value={f.vendorBalance} />
            {f.expenseUnpaid > 0 && <Line label="Unpaid expense bills" value={f.expenseUnpaid} />}
          </div>
          {canMoney && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button size="sm" onClick={() => open({ kind: "payment" })}>
                Record payment
              </Button>
              <Button size="sm" variant="line" onClick={() => open({ kind: "expense" })}>
                Add expense
              </Button>
            </div>
          )}
        </Card>

        <Card title="Agreement">
          <p className="mb-3 text-sm text-soft">{b.agreement?.signedAt ? `Signed on ${fmtDate(b.agreement.signedAt)}` : b.agreement?.sentAt ? `Sent on ${fmtDate(b.agreement.sentAt)} · waiting for signature` : "Not sent yet"}</p>
          {b.agreement?.sentTotal != null && b.agreement.sentTotal !== f.contract && b.status !== "cancelled" && (
            <p className="mb-3 rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">
              Price changed since it was sent: {rupees(b.agreement.sentTotal)} → {rupees(f.contract)}. The client sees the same comparison on their tracking page; resend so the paperwork matches.
            </p>
          )}
          {canEdit && (
            <Button variant={b.agreement?.sentAt ? "line" : "primary"} wide onClick={() => open({ kind: "agreement" })}>
              <FileText /> {b.agreement?.sentAt ? "Agreement options" : "Prepare and send"}
            </Button>
          )}
        </Card>

        <Card
          title={
            <>
              <Link2 /> Client tracking link
            </>
          }
        >
          {b.status === "finished" || b.trackClosed ? (
            <>
              <p className="text-sm text-soft">Link closed. The client now sees a thank-you page.</p>
              {b.status !== "finished" && canEdit && (
                <Button variant="line" size="sm" className="mt-3" onClick={() => ops.setLinkClosed(b, false)}>
                  Reopen link
                </Button>
              )}
            </>
          ) : b.trackToken && !b.draft ? (
            <>
              <p className="mb-3 text-sm text-soft">The client sees progress, team, payments and the day plan. No costs or margins. No login.</p>
              <Input readOnly value={link} aria-label="Tracking link" className="text-xs" onFocus={(e) => e.target.select()} />
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="line"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(link);
                      toast("Link copied");
                    } catch {
                      toast("Select the link and copy it", true);
                    }
                  }}
                >
                  <Copy /> Copy
                </Button>
                <LinkButton size="sm" variant="line" target="_blank" rel="noopener" href={waLink(b.customer?.phone, `Namaskaram ${b.customer?.name || ""} garu, you can follow every step of your ${b.type || "event"} here: ${link}`)}>
                  <MessageCircle /> WhatsApp
                </LinkButton>
                <LinkButton size="sm" variant="line" target="_blank" rel="noopener" href={link}>
                  <ExternalLink /> Open
                </LinkButton>
                {canEdit && <ConfirmButton label="Close link" confirmLabel="Tap to close" onConfirm={() => ops.setLinkClosed(b, true)} />}
              </div>
            </>
          ) : b.draft ? (
            <p className="text-sm text-soft">Available once the event is confirmed.</p>
          ) : (
            canEdit && (
              <Button wide variant="line" onClick={() => ops.newLink(b)}>
                Create tracking link
              </Button>
            )
          )}
        </Card>

        {canEdit && (
          <Card title="Event status">
            {b.status === "active" ? (
              <div className="flex flex-wrap gap-2">
                {!b.draft && (
                  <Button variant="line" size="sm" onClick={() => open({ kind: "finish" })}>
                    Close event
                  </Button>
                )}
                <ConfirmButton label="Cancel event" confirmLabel="Tap again to cancel" onConfirm={() => ops.cancel(b)} />
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex-1 text-sm text-soft">{b.status === "cancelled" ? "Cancelled. Payments and costs stay on record." : `Closed${b.finishedAt ? ` on ${fmtShort(b.finishedAt.slice(0, 10))}` : ""}.`}</span>
                <Button variant="line" size="sm" onClick={() => ops.reactivate(b)}>
                  <RotateCcw /> Make active again
                </Button>
              </div>
            )}
            <p className="mt-2 text-xs text-mute">Closing marks the event done and closes the client's link. Cancelling keeps every payment on record; record a refund if you return money.</p>
          </Card>
        )}
      </div>
    </div>
  );
}

function Glance({ label, value, sub, warn }: { label: string; value: string; sub?: string; warn?: boolean }) {
  return (
    <div>
      <span className="block text-xs text-mute">{label}</span>
      <b className="block font-semibold">{value}</b>
      {sub && <span className={cx("block text-xs", warn ? "text-warn" : "text-soft")}>{sub}</span>}
    </div>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 border-b border-line pb-2 sm:block sm:border-0 sm:pb-0">
      <dt className="text-xs text-mute">{label}</dt>
      <dd className="text-right sm:text-left">{children}</dd>
    </div>
  );
}

function Line({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-soft">{label}</span>
      <span>
        <b className={cx("tabular font-semibold", tone(value))}>{rupees(value)}</b>
        {sub && <span className="tabular ml-1 text-xs text-mute">{sub}</span>}
      </span>
    </div>
  );
}

/* ============================== Services ============================== */

export function ServicesTab({ b, f, open }: TabProps) {
  const { db, canEdit } = useStore();
  const rows = b.items.map((i, k) => ({ i, k }));
  const [pick, setPick] = useState(false);
  const payee = (i: Booking["items"][number]) => (i.cat === "Hall" ? db.halls[i.hallId || ""]?.name : i.vendorId === "self" ? "We do it" : db.vendors[i.vendorId]?.name);
  return (
    <div className="grid grid-cols-1 gap-4">
      <Card
        title="Services and margins"
        action={
          canEdit && (
            <span className="flex flex-wrap justify-end gap-2">
              <Button size="sm" onClick={() => setPick(true)}>
                <Plus /> From catalogue
              </Button>
              <Button size="sm" variant="line" onClick={() => open({ kind: "service", index: -1 })}>
                Something else
              </Button>
            </span>
          )
        }
      >
        {rows.length ? (
          <div className="-mx-4 overflow-x-auto sm:-mx-5">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-left text-xs text-mute">
                <tr className="border-b border-line">
                  <th className="px-4 py-2 font-medium sm:px-5">Service</th>
                  <th className="py-2 text-right font-medium">Client price</th>
                  <th className="py-2 pl-4 font-medium">Vendor</th>
                  <th className="py-2 text-right font-medium">Our cost</th>
                  <th className="py-2 text-right font-medium">Margin</th>
                  <th className="py-2 pl-4 font-medium">Status</th>
                  <th className="px-4 py-2 sm:px-5" />
                </tr>
              </thead>
              <tbody className="tabular">
                {rows.map(({ i, k }) => {
                  const price = lineTotal(i);
                  const margin = price - (Number(i.cost) || 0);
                  const st = VENDOR_STATUS[i.vstatus] || VENDOR_STATUS.unassigned;
                  return (
                    <tr key={k} className="border-b border-line last:border-0">
                      <td className="px-4 py-2.5 sm:px-5">
                        <button type="button" disabled={!canEdit} onClick={() => open({ kind: "service", index: k, fn: i.fn })} className="text-left font-medium hover:underline disabled:no-underline">
                          {i.name}
                        </button>
                        <span className="block text-xs text-mute">
                          {i.cat}
                          {i.qty !== 1 ? ` · ${i.qty} × ${rupees(i.rate)}` : ""}
                          {b.functions.length > 0 && i.fn ? ` · ${i.fn}` : ""}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">{price ? rupees(price) : <span className="text-mute">—</span>}</td>
                      <td className="max-w-[160px] truncate py-2.5 pl-4">{payee(i) || <span className="text-warn">Not assigned</span>}</td>
                      <td className="py-2.5 text-right">{i.cost ? rupees(i.cost) : <span className="text-mute">—</span>}</td>
                      <td className={cx("py-2.5 text-right font-medium", margin < 0 && "text-bad")}>{rupees(margin)}</td>
                      <td className="py-2.5 pl-4">
                        <Pill tone={st.tone === "mute" ? "mute" : st.tone}>{st.label}</Pill>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right sm:px-5">
                        {canEdit && i.cat !== "Hall" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            title="Add another vendor to this service"
                            onClick={() => open({ kind: "service", index: -1, fn: i.fn, insertAt: k + 1, template: { cat: i.cat, name: `${i.name} (extra vendor)`, qty: 1, rate: 0 } })}
                          >
                            <Plus /> Vendor
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="tabular text-sm">
                <tr className="border-t border-line">
                  <td className="px-4 py-2.5 font-medium sm:px-5">Total{f.discount ? ` (after ${rupees(f.discount)} discount)` : ""}</td>
                  <td className="py-2.5 text-right font-semibold">{rupees(f.contract)}</td>
                  <td />
                  <td className="py-2.5 text-right font-semibold">{rupees(f.vendorAgreed + f.inHouseCost + f.unassignedCost)}</td>
                  <td className={cx("py-2.5 text-right font-semibold", f.contract - f.vendorAgreed - f.inHouseCost - f.unassignedCost < 0 && "text-bad")}>{rupees(f.contract - f.vendorAgreed - f.inHouseCost - f.unassignedCost)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <Empty>
            No services yet.
            {canEdit && (
              <>
                <br />
                <Button size="sm" className="mt-3" onClick={() => open({ kind: "service", index: -1 })}>
                  Add the first service
                </Button>
              </>
            )}
          </Empty>
        )}
        <p className="mt-3 text-xs text-mute">
          Two vendors on one service? Use <b className="font-medium">+ Vendor</b>: it adds a cost-only line, so the client's price stays the same. Margins here exclude event expenses; see Profit & loss for the full picture.
        </p>
      </Card>
      {pick && <EventCatalogue b={b} onClose={() => setPick(false)} />}
      <ProgrammeCard b={b} onOpen={(o) => (o.kind === "function" ? open({ kind: "function", index: o.index }) : open({ kind: "service", index: o.index, fn: o.fn }))} />
    </div>
  );
}

/* ============================== Vendors ============================== */

/** What the vendor said on their own page, and the buttons to ask or chat. */
function VendorAnswer({ b, vendorId }: { b: Booking; vendorId: string }) {
  const { db } = useStore();
  const st = linkState(b, vendorId, linkOf(db, b.id, vendorId));
  const unread = eventThreads(db, b).find((t) => t.vendorId === vendorId)?.unread || 0;
  return (
    <div className={cx("mb-3 flex flex-wrap items-center gap-2 rounded-lg px-3 py-2", st === "no" || st === "again" ? "bg-bad-soft" : "bg-raised")}>
      <span className="min-w-0 flex-1 text-[13.5px] font-medium">
        {st === "no" ? "They said they can't come. Assign someone else." : st === "again" ? "The date changed after they answered. Send the link again." : LINK_STATE[st].label}
      </span>
      <JobLinkButton b={b} vendorId={vendorId} primary={st === "none" || st === "again"} />
      <Link to={`/messages?e=${b.id}&v=${vendorId}`} className="flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-[13px] font-medium hover:border-gold">
        <MessagesSquare className="h-4 w-4" /> Chat{unread > 0 && ` (${unread} new)`}
      </Link>
    </div>
  );
}

export function VendorsTab({ b, f, open }: TabProps) {
  const { db, repo, canMoney } = useStore();
  const nameOf = (v: VendorAccount) => (v.kind === "hall" ? db.halls[v.payeeId]?.name : db.vendors[v.payeeId]?.name) || "Removed vendor";
  const phoneOf = (v: VendorAccount) => (v.kind === "hall" ? db.halls[v.payeeId]?.phone : db.vendors[v.payeeId]?.phone) || "";
  const statusOf = (v: VendorAccount) => {
    const items = b.items.filter((i) => (v.kind === "hall" ? i.cat === "Hall" && i.hallId === v.payeeId : i.vendorId === v.payeeId));
    if (!items.length) return { label: "Not on any service", tone: "mute" as const };
    if (v.agreed > 0 && v.balance <= 0) return { label: "Fully paid", tone: "ok" as const };
    const st = VENDOR_STATUS[items[0].vstatus] || VENDOR_STATUS.unassigned;
    return { label: v.paid > 0 ? "Part paid" : st.label, tone: v.paid > 0 ? ("warn" as const) : st.tone === "mute" ? ("mute" as const) : st.tone };
  };
  const unassigned = b.items.filter((i) => i.cat !== "Hall" && !i.vendorId && (i.rate > 0 || i.cost > 0));
  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Mini label="Agreed with vendors" value={f.vendorAgreed} />
        <Mini label="Paid so far" value={f.vendorPaid} />
        <Mini label="Still to pay" value={f.vendorBalance} warn={f.vendorBalance > 0} />
        <Mini label="Paid above agreed" value={f.vendorOverpaid} warn={f.vendorOverpaid > 0} />
      </div>
      {f.vendors.length ? (
        f.vendors.map((v) => {
          const st = statusOf(v);
          const advance = v.payments.filter((p) => p.kind === "advance").reduce((s, p) => s + p.amount, 0);
          const other = v.paid - advance;
          return (
            <Card
              key={`${v.kind}${v.payeeId}`}
              title={
                <span className="min-w-0">
                  <span className="block truncate">{nameOf(v)}</span>
                  <span className="block truncate text-xs font-normal text-mute">
                    {v.services.join(", ") || "Payments only"}
                  </span>
                </span>
              }
              action={<Pill tone={st.tone}>{st.label}</Pill>}
            >
              {repo.features.chat && v.kind === "vendor" && !b.draft && b.items.some((i) => i.vendorId === v.payeeId) && <VendorAnswer b={b} vendorId={v.payeeId} />}
              <div className="tabular grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-5">
                <Fig label="Agreed" value={v.agreed} />
                <Fig label="Advance paid" value={advance} />
                <Fig label="Other payments" value={other} />
                <Fig label="Total paid" value={v.paid} />
                <Fig label={v.overpaid > 0 ? "Paid extra" : "Remaining"} value={v.overpaid > 0 ? v.overpaid : v.balance} warn={v.overpaid > 0 || v.balance > 0} />
              </div>
              {v.overpaid > 0 && <p className="mt-3 rounded-lg bg-warn-soft px-3 py-2 text-[13px] text-warn">Paid {rupees(v.overpaid)} more than agreed. If the extra was for something real (e.g. transport), raise the agreed cost on the service so profit is right; otherwise ask for it back and record it as "Vendor refunded us".</p>}
              {v.payments.length > 0 && (
                <div className="mt-3 border-t border-line pt-2">
                  {v.payments.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      disabled={!canMoney}
                      onClick={() => open({ kind: "editVendorPayment", payment: p })}
                      className="flex w-full items-center gap-3 py-1.5 text-left text-sm hover:opacity-75 disabled:hover:opacity-100"
                    >
                      <span className="w-16 text-xs text-mute">{fmtShort(p.date)}</span>
                      <span className="flex-1 truncate">
                        {KIND_LABEL[p.kind] || "Payment"} · {p.mode}
                        {p.note && p.note.toLowerCase() !== (KIND_LABEL[p.kind] || "").toLowerCase() && <span className="text-soft"> · {p.note}</span>}
                      </span>
                      <b className={cx("tabular font-medium", p.kind === "refund" && "text-ok")}>
                        {p.kind === "refund" ? "−" : ""}
                        {rupees(p.amount)}
                      </b>
                    </button>
                  ))}
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {canMoney && (
                  <Button size="sm" variant={v.balance > 0 ? "primary" : "line"} onClick={() => open({ kind: "payVendor", payeeId: v.payeeId })}>
                    Record payment
                  </Button>
                )}
                {phoneOf(v) && (
                  <>
                    <LinkButton size="sm" variant="line" href={`tel:${phoneOf(v)}`}>
                      <Phone /> Call
                    </LinkButton>
                    <LinkButton size="sm" variant="line" target="_blank" rel="noopener" href={waLink(phoneOf(v), `Hello, regarding ${b.customer.name}'s ${b.type} on ${fmtDate(b.date)}.`)}>
                      <MessageCircle /> WhatsApp
                    </LinkButton>
                  </>
                )}
                {v.kind === "vendor" && db.vendors[v.payeeId] && (
                  <Link to={`/vendor/${v.payeeId}`} className="ml-auto self-center text-[13px] text-soft hover:text-ink">
                    Vendor profile
                  </Link>
                )}
              </div>
            </Card>
          );
        })
      ) : (
        <Empty>No vendors on this event yet. Assign them on the Services tab.</Empty>
      )}
      {unassigned.length > 0 && (
        <Card title="Services without a vendor">
          {unassigned.map((i) => (
            <button key={i.name + i.fn} type="button" onClick={() => open({ kind: "service", index: b.items.indexOf(i), fn: i.fn })} className="flex w-full items-center justify-between border-b border-line py-2 text-left text-sm last:border-0 hover:opacity-75">
              <span>{i.name}</span>
              <span className="text-[13px] text-soft">Assign vendor →</span>
            </button>
          ))}
        </Card>
      )}
    </div>
  );
}

function Mini({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  return (
    <div className="card px-3.5 py-3">
      <span className="block text-xs text-mute">{label}</span>
      <b className={cx("tabular block text-lg font-semibold", warn && value > 0 && "text-warn", tone(value))}>{rupees(value)}</b>
    </div>
  );
}

function Fig({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  return (
    <div>
      <span className="block text-xs text-mute">{label}</span>
      <b className={cx("font-semibold", warn && value > 0 && "text-warn", tone(value))}>{rupees(value)}</b>
    </div>
  );
}

/* ============================== Client payments ============================== */

export function PaymentsTab({ b, f, open }: TabProps) {
  const { db, canMoney } = useStore();
  const pays = bookingPayments(db, b.id);
  const rows = scheduleStatus(b.schedule, f.received);
  const planSum = b.schedule.reduce((s, r) => s + r.amount, 0);
  let running = 0;
  const history = pays.map((p) => {
    running += p.kind === "refund" ? -p.amount : p.amount;
    return { p, running };
  });
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr]">
      <Card
        title="Payment history"
        action={
          canMoney && (
            <>
              <Button size="sm" variant="ghost" onClick={() => open({ kind: "refund" })}>
                Refund
              </Button>
              <Button size="sm" onClick={() => open({ kind: "payment" })}>
                <Plus /> Record payment
              </Button>
            </>
          )
        }
      >
        <Progress tone="ok" className="!h-2" value={f.contract ? (f.received / f.contract) * 100 : 0} />
        <div className="tabular mt-3 grid grid-cols-3 gap-2 text-sm">
          <Fig label="Contract" value={f.contract} />
          <Fig label="Received" value={f.received} />
          <Fig label={f.clientBalance < 0 ? "Paid extra" : "Balance"} value={Math.abs(f.clientBalance)} warn={f.clientBalance !== 0} />
        </div>
        {history.length > 0 && (
          <div className="mt-4 divide-y divide-line border-t border-line sm:hidden">
            {[...history].reverse().map(({ p }) => (
              <button key={p.id} type="button" disabled={!canMoney} onClick={() => open({ kind: "editPayment", payment: p })} className="flex w-full items-center gap-3 py-2.5 text-left">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <Pill tone={p.kind === "refund" ? "bad" : p.kind === "final" ? "ok" : p.kind === "advance" ? "info" : "mute"}>{KIND_LABEL[p.kind] || "Payment"}</Pill>
                    <span className="text-xs text-mute">{fmtShort(p.date)}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-mute">
                    {p.mode}
                    {p.receiptNo && ` · ${p.receiptNo}`}
                    {p.note && ` · ${p.note}`}
                  </span>
                </span>
                <b className={cx("tabular font-semibold", p.kind === "refund" && "text-bad")}>
                  {p.kind === "refund" ? "−" : ""}
                  {rupees(p.amount)}
                </b>
              </button>
            ))}
          </div>
        )}
        {history.length ? (
          <div className="-mx-4 mt-4 hidden overflow-x-auto sm:-mx-5 sm:block">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="text-left text-xs text-mute">
                <tr className="border-y border-line">
                  <th className="px-4 py-2 font-medium sm:px-5">Date</th>
                  <th className="py-2 font-medium">Type</th>
                  <th className="py-2 font-medium">Mode</th>
                  <th className="py-2 text-right font-medium">Amount</th>
                  <th className="py-2 text-right font-medium">Total so far</th>
                  <th className="px-4 py-2 sm:px-5" />
                </tr>
              </thead>
              <tbody className="tabular">
                {history.map(({ p, running: r }) => (
                  <tr key={p.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-2.5 sm:px-5">
                      {fmtShort(p.date)}
                      <span className="block text-xs text-mute">{p.receiptNo}</span>
                    </td>
                    <td className="py-2.5">
                      <Pill tone={p.kind === "refund" ? "bad" : p.kind === "final" ? "ok" : p.kind === "advance" ? "info" : "mute"}>{KIND_LABEL[p.kind] || "Payment"}</Pill>
                      {p.note && <span className="block max-w-[160px] truncate pt-0.5 text-xs text-mute">{p.note}</span>}
                    </td>
                    <td className="py-2.5 text-soft">
                      {p.mode}
                      {p.ref && <span className="block text-xs text-mute">{p.ref}</span>}
                    </td>
                    <td className={cx("py-2.5 text-right font-semibold", p.kind === "refund" && "text-bad")}>
                      {p.kind === "refund" ? "−" : ""}
                      {rupees(p.amount)}
                    </td>
                    <td className="py-2.5 text-right text-soft">{rupees(r)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right sm:px-5">
                      {p.kind !== "refund" && (
                        <Button variant="ghost" size="sm" aria-label={`Receipt ${p.receiptNo} PDF`} title="Receipt PDF" onClick={() => receiptPdf(db, p)}>
                          <FileText />
                        </Button>
                      )}
                      {canMoney && (
                        <Button variant="ghost" size="sm" aria-label="Edit payment" title="Edit" onClick={() => open({ kind: "editPayment", payment: p })}>
                          <Pencil />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4">
            <Empty>No payments yet.</Empty>
          </div>
        )}
        <p className="mt-3 text-xs text-mute">Every payment is its own record with a receipt number; editing logs the change in Activity.</p>
      </Card>

      <Card
        title="Payment plan"
        action={
          canMoney && (
            <Button variant="line" size="sm" onClick={() => open({ kind: "plan" })}>
              {rows.length ? "Edit plan" : "Make plan"}
            </Button>
          )
        }
      >
        {rows.length ? (
          <>
            {rows.map((r, i) => (
              <div key={i} className="flex items-center gap-3 border-b border-line py-2.5 text-sm last:border-0">
                <span className="flex-1">
                  {r.label}
                  <span className="block text-xs text-soft">{r.due ? fmtShort(r.due) : "No date"}</span>
                </span>
                <b className="tabular font-semibold">{rupees(r.amt)}</b>
                <Pill tone={r.st === "paid" ? "ok" : r.st === "over" ? "bad" : r.st === "part" ? "warn" : "mute"} className="w-20 justify-center">
                  {{ paid: "Paid", part: "Part", over: "Overdue", due: "Due" }[r.st]}
                </Pill>
              </div>
            ))}
            {planSum !== f.contract && b.status !== "cancelled" && <p className="mt-2 rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">Plan adds up to {rupees(planSum)}; the contract is {rupees(f.contract)}.</p>}
          </>
        ) : (
          <p className="text-sm text-soft">Split the contract into instalments with due dates. The client sees it on their tracking page.</p>
        )}
        {f.discount > 0 && <p className="mt-3 text-sm text-soft">Discount given: {rupees(f.discount)} (on services worth {rupees(f.services)}).</p>}
      </Card>
    </div>
  );
}

/* ============================== Expenses ============================== */

export function ExpensesTab({ b, f, open }: TabProps) {
  const { canMoney } = useStore();
  const ops = useOps();
  const toast = useToast();
  const [q, setQ] = useState(() => ({ id: newId(), title: "", amount: 0, category: "Transportation", status: "paid" as ExpenseStatus }));
  const [busy, setBusy] = useState(false);
  async function quickAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!(q.amount > 0)) return toast("Enter the amount.", true);
    setBusy(true);
    const ok = await ops.saveExpense({ id: q.id, bookingId: b.id, title: q.title.trim() || q.category, category: q.category, amount: q.amount, date: today(), paidTo: "", mode: "Cash", description: "", status: q.status });
    setBusy(false);
    if (ok) setQ({ ...q, id: newId(), title: "", amount: 0 });
  }
  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="grid grid-cols-3 gap-3">
        <Mini label="Paid" value={f.expensePaid} />
        <Mini label="To pay" value={f.expenseUnpaid} warn />
        <Mini label="Estimates" value={f.expenseEstimated} />
      </div>
      <Card
        title="Expenses"
        action={
          canMoney && (
            <Button size="sm" variant="line" onClick={() => open({ kind: "expense" })}>
              <Plus /> Detailed entry
            </Button>
          )
        }
      >
        {canMoney && (
          <form onSubmit={quickAdd} className="mb-3 grid grid-cols-2 gap-2 rounded-lg bg-raised p-2.5 sm:grid-cols-[1.6fr_1fr_1fr_110px_auto]">
            <Input className="col-span-2 sm:col-span-1" placeholder="What for, e.g. Tempo for gifts" value={q.title} onChange={(e) => setQ({ ...q, title: e.target.value })} aria-label="Expense" />
            <Select value={q.category} onChange={(e) => setQ({ ...q, category: e.target.value })} aria-label="Category">
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
            <Select value={q.status} onChange={(e) => setQ({ ...q, status: e.target.value as ExpenseStatus })} aria-label="Status">
              {(["paid", "unpaid", "estimate"] as ExpenseStatus[]).map((s) => (
                <option key={s} value={s}>
                  {EXPENSE_STATUS[s].label}
                </option>
              ))}
            </Select>
            <Input type="number" min={1} inputMode="decimal" placeholder="₹ Amount" value={q.amount || ""} onChange={(e) => setQ({ ...q, amount: Number(e.target.value) })} aria-label="Amount" className="tabular" />
            <Button disabled={busy}>{busy ? "…" : "Add"}</Button>
          </form>
        )}
        {f.expenses.length ? (
          <div className="divide-y divide-line">
            {f.expenses.map((e) => (
              <button key={e.id} type="button" disabled={!canMoney} onClick={() => open({ kind: "editExpense", expense: e })} className="flex w-full items-center gap-3 py-2.5 text-left text-sm hover:opacity-75 disabled:hover:opacity-100">
                <span className="w-14 flex-none text-xs text-mute">{fmtShort(e.date)}</span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate font-medium">{e.title}</b>
                  <span className="block truncate text-xs text-mute">
                    {e.category}
                    {e.paidTo && ` · ${e.paidTo}`}
                    {e.by && ` · by ${e.by}`}
                  </span>
                </span>
                <Pill tone={e.status === "paid" ? "ok" : e.status === "unpaid" ? "warn" : "mute"}>{EXPENSE_STATUS[e.status].label}</Pill>
                <b className="tabular w-24 text-right font-semibold">{rupees(e.amount)}</b>
              </button>
            ))}
          </div>
        ) : (
          <Empty>No expenses yet. Add transport, fuel, food, labour or materials spent for this event.</Empty>
        )}
        <p className="mt-3 text-xs text-mute">Vendor and hall bills are tracked on the Vendors tab, not here, so nothing is counted twice. "Estimate" counts in expected profit only.</p>
      </Card>
    </div>
  );
}

/* ============================== Tasks ============================== */

export function TasksTab({ b, open }: TabProps) {
  const { db, canEdit } = useStore();
  const ops = useOps();
  const [showDone, setShowDone] = useState(false);
  const now = today();
  const rank = { high: 0, normal: 1, low: 2 } as const;
  const rows = b.tasks
    .map((t, k) => ({ t, k }))
    .filter(({ t }) => showDone || !t.done)
    .sort((x, y) => Number(x.t.done) - Number(y.t.done) || (x.t.due || "9").localeCompare(y.t.due || "9") || rank[x.t.priority || "normal"] - rank[y.t.priority || "normal"]);
  const doneCount = b.tasks.filter((t) => t.done).length;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
      <Card
        title={
          <>
            Tasks <span className="text-sm font-normal text-mute">{doneCount} of {b.tasks.length} done</span>
          </>
        }
        action={
          canEdit && (
            <Button size="sm" onClick={() => open({ kind: "addTask" })}>
              <Plus /> Add task
            </Button>
          )
        }
      >
        {b.tasks.length ? (
          <>
            <div className="divide-y divide-line">
              {rows.map(({ t, k }) => {
                const late = !t.done && !!t.due && t.due < now;
                return (
                  <div key={k} className="flex items-start gap-3 py-2.5">
                    <input type="checkbox" disabled={!canEdit} checked={t.done} onChange={(e) => ops.toggleTask(b, k, e.target.checked)} className="mt-0.5 h-[18px] w-[18px] flex-none accent-[rgb(var(--ok))]" aria-label={`Done: ${t.title}`} />
                    <button type="button" disabled={!canEdit} onClick={() => open({ kind: "task", index: k })} className="min-w-0 flex-1 text-left">
                      <span className={cx("block text-sm", t.done && "text-mute line-through")}>{t.title}</span>
                      <span className="flex flex-wrap gap-x-2 text-xs text-mute">
                        {t.assignee && <span>{t.assignee}</span>}
                        {t.notes && <span className="truncate">· {t.notes}</span>}
                        {t.done && t.doneBy && <span>· done by {t.doneBy}</span>}
                      </span>
                    </button>
                    {t.priority === "high" && !t.done && <Pill tone="bad">{PRIORITY_LABEL.high}</Pill>}
                    <span className={cx("w-14 flex-none text-right text-xs", late ? "font-medium text-bad" : "text-mute")}>{t.due ? fmtShort(t.due) : ""}</span>
                  </div>
                );
              })}
            </div>
            {doneCount > 0 && (
              <Button variant="ghost" size="sm" className="mt-1" onClick={() => setShowDone((s) => !s)}>
                {showDone ? "Hide done" : `Show ${doneCount} done`}
              </Button>
            )}
          </>
        ) : (
          <Empty>
            No tasks yet.
            {canEdit && (
              <>
                <br />
                <Button size="sm" className="mt-3" onClick={() => ops.createChecklist(b)}>
                  Create standard checklist
                </Button>
              </>
            )}
          </Empty>
        )}
      </Card>

      <Card
        title="Day plan"
        action={
          <>
            {canEdit && (
              <Button variant="line" size="sm" onClick={() => open({ kind: "dayplan" })}>
                {b.runsheet.length ? "Edit" : "Create"}
              </Button>
            )}
            {b.runsheet.length > 0 && (
              <Button variant="line" size="sm" onClick={() => dayPlanPdf(db, b)}>
                <FileText /> PDF
              </Button>
            )}
          </>
        }
      >
        {b.runsheet.length ? (
          <div className="divide-y divide-line">
            {b.runsheet.map((r, i) => (
              <div key={i} className="flex gap-4 py-2 text-sm">
                <b className="tabular w-12 font-medium">{r.time}</b>
                <span className="flex-1">
                  {r.what}
                  {r.who && <span className="block text-xs text-soft">{r.who}</span>}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-soft">A time-by-time plan for the day, built from your services. Share it as a PDF with the team.</p>
        )}
      </Card>
    </div>
  );
}

/* ============================== Profit & loss ============================== */

export function PnlTab({ b, f }: TabProps) {
  const cancelled = b.status === "cancelled";
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
      <Card title="Profit & loss">
        <Section title="Revenue">
          {cancelled ? (
            <>
              <Row label="Money received from the client" value={f.received + f.refunded} />
              {f.refunded > 0 && <Row label="Refunded" value={-f.refunded} />}
              <Row label="Revenue kept (event cancelled)" value={f.contract} total />
            </>
          ) : (
            <>
              <Row label="Services" value={f.services} />
              {f.discount > 0 && <Row label="Discount" value={-f.discount} />}
              <Row label="Contract value" value={f.contract} total />
            </>
          )}
        </Section>
        <Section title="Costs">
          <Row label="Vendors and halls" value={f.vendorCost} tag="actual" hint={f.vendorOverpaid > 0 ? `agreed ${rupees(f.vendorAgreed)} + ${rupees(f.vendorOverpaid)} paid above agreed` : cancelled ? "only what was actually paid" : "agreed price"} />
          {f.inHouseCost > 0 && <Row label="Services we do ourselves" value={f.inHouseCost} tag="actual" />}
          <Row label="Expenses paid" value={f.expensePaid} tag="actual" />
          <Row label="Expense bills to pay" value={f.expenseUnpaid} tag="actual" />
          <Row label="Actual costs" value={f.actualCost} total />
          {f.unassignedCost > 0 && <Row label="Costs on services with no vendor yet" value={f.unassignedCost} tag="estimate" />}
          {f.expenseEstimated > 0 && <Row label="Estimated expenses" value={f.expenseEstimated} tag="estimate" />}
          <Row label="Expected costs (actual + estimates)" value={f.expectedCost} total />
        </Section>
        <Section title="Profit">
          <Row label={`Expected profit = ${rupees(f.contract)} − ${rupees(f.expectedCost)}`} value={f.expectedProfit} total hint={`${f.margin}% margin`} />
          {f.realized ? (
            <Row label={`Actual profit = ${rupees(f.contract)} − ${rupees(f.actualCost)}`} value={f.actualProfit} total hint={`${f.actualMargin}% margin`} />
          ) : (
            <div className="flex items-baseline justify-between gap-3 py-2 text-sm">
              <span className="text-soft">Actual profit</span>
              <span className="text-right text-soft">
                After the event
                <span className="block text-xs text-mute">Would be {rupees(f.contract - f.actualCost)} on current actual costs</span>
              </span>
            </div>
          )}
        </Section>
      </Card>

      <div className="grid grid-cols-1 content-start gap-4">
        <Card title="Cash">
          <Row label="Received from client" value={f.cashIn} />
          <Row label="Paid to vendors" value={-f.vendorPaid} />
          <Row label="Expenses paid" value={-f.expensePaid} />
          <Row label="Cash in hand from this event" value={f.cashPosition} total />
          <p className="mt-2 text-xs text-mute">Cash is what has actually moved. It is not profit: money still owed to vendors will go out.</p>
        </Card>
        <Card title="Still to settle">
          <Row label="Client still owes us" value={Math.max(0, f.clientBalance)} />
          <Row label="We owe vendors" value={f.vendorBalance} />
          <Row label="Unpaid expense bills" value={f.expenseUnpaid} />
          {f.clientBalance < 0 && <p className="mt-2 rounded-lg bg-warn-soft px-3 py-2 text-[13px] text-warn">The client has paid {rupees(-f.clientBalance)} more than the contract. Add the service they paid for, or record a refund.</p>}
        </Card>
        <Card title="How these are worked out">
          <ul className="grid grid-cols-1 gap-1.5 text-[13px] text-soft">
            <li>
              <b className="font-medium text-ink">Actual</b> costs are real bills: agreed vendor prices and recorded expenses.
            </li>
            <li>
              <b className="font-medium text-ink">Estimates</b> are planned costs not yet confirmed; they count only in expected profit.
            </li>
            <li>Actual profit is shown once the event has taken place.</li>
            <li>Vendor bills and expenses never overlap, so nothing is counted twice.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-3 last:mb-0">
      <h4 className="mb-1 text-xs font-medium uppercase tracking-wide text-mute">{title}</h4>
      <div>{children}</div>
    </section>
  );
}

function Row({ label, value, total, tag, hint }: { label: string; value: number; total?: boolean; tag?: "actual" | "estimate"; hint?: string }) {
  return (
    <div className={cx("flex items-baseline justify-between gap-3 py-1.5 text-sm", total && "border-t border-line pt-2 font-semibold")}>
      <span className={cx("min-w-0", !total && "text-soft")}>
        {label}
        {tag && <Pill tone={tag === "actual" ? "mute" : "warn"} className="ml-2 align-middle !text-[10px]">{tag === "actual" ? "Actual" : "Estimate"}</Pill>}
        {hint && <span className="block text-xs font-normal text-mute">{hint}</span>}
      </span>
      <span className={cx("tabular whitespace-nowrap", value < 0 && "text-bad")}>{rupees(value)}</span>
    </div>
  );
}
