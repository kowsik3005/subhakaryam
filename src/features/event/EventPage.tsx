import { ArrowLeft, Check, ClipboardList, Copy, ExternalLink, FileText, Link2, MessageCircle, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useOps } from "../../data/ops";
import { bookingPayments, bookingVendorLines, list, venueName } from "../../data/selectors";
import { useStore } from "../../data/store";
import { daysUntil, fmtDate, fmtShort, rupees, today, waLink } from "../../domain/format";
import { STEPS, STEPS_SHORT, type ActionKind, type NextAction } from "../../domain/journey";
import { scheduleStatus, vendorCost } from "../../domain/money";
import type { Payment, VendorPayment } from "../../domain/types";
import { trackingUrl } from "../../lib/env";
import { dayPlanPdf, receiptPdf } from "../../pdf/pdf";
import { Button, Card, ConfirmButton, Empty, Input, LinkButton, Pill, Progress, cx } from "../../ui/kit";
import { useToast } from "../../ui/toast";
import { bookingInfo, useRunAction } from "../shared";
import { ProgrammeCard } from "./ProgrammeCard";
import { AgreementSheet, DetailsSheet, FinishSheet, FunctionSheet, PaySheet, PayVendorSheet, PlanSheet, RunSheet, ServiceSheet, TaskSheet } from "./sheets";

type SheetKind = ActionKind | "plan" | "addTask" | "function";
type Open = { kind: SheetKind; index?: number; fn?: string } | null;
type EditPay = { kind: "payment"; payment: Payment } | { kind: "payVendor"; payment: VendorPayment } | null;

const JUMP_LINKS: [string, string][] = [
  ["programme", "Functions"],
  ["checklist", "Checklist"],
  ["dayplan", "Day plan"],
  ["money", "Money"],
  ["agreement", "Agreement"],
  ["tracking", "Tracking link"],
  ["details", "Details"],
  ["notes", "Notes"],
];

export default function EventPage() {
  const { id = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const { db } = useStore();
  const ops = useOps();
  const toast = useToast();
  const run = useRunAction();
  const [open, setOpen] = useState<Open>(null);
  const [editPay, setEditPay] = useState<EditPay>(null);
  const [allTasks, setAllTasks] = useState(false);
  const [allNotes, setAllNotes] = useState(false);
  const [noteText, setNoteText] = useState("");
  const b = db.bookings[id];

  // Deep links from Today: /event/:id?do=payment
  useEffect(() => {
    const k = params.get("do") as SheetKind | null;
    if (k) {
      setOpen({ kind: k, index: params.has("i") ? Number(params.get("i")) : undefined });
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  if (!b)
    return (
      <div className="p-6">
        <Empty>
          Event not found. <Link to="/events" className="font-semibold text-brand-ink">All events</Link>
        </Empty>
      </div>
    );

  const { got, total: T, journey: j, next } = bookingInfo(db, b);
  const n = daysUntil(b.date);
  const rows = scheduleStatus(b.schedule, got);
  const planSum = b.schedule.reduce((s, r) => s + r.amount, 0);
  const pays = bookingPayments(db, b.id);
  const vlines = bookingVendorLines(db, b);
  const vdue = vlines.reduce((s, l) => s + Math.max(0, l.cost - l.paid), 0);
  const vpays = list(db, "vpayments").filter((p) => p.bookingId === b.id).sort((x, y) => y.date.localeCompare(x.date));
  const link = trackingUrl(b.trackToken);
  const notes = list(db, "notes").filter((x) => x.bookingId === b.id).sort((x, y) => y.at.localeCompare(x.at));
  const tasks = b.tasks.map((t, k) => ({ t, k })).sort((x, y) => Number(x.t.done) - Number(y.t.done) || (x.t.due || "9").localeCompare(y.t.due || "9"));
  const close = () => setOpen(null);
  const openFor = (a: NextAction) => a.kind && setOpen({ kind: a.kind, index: a.index });
  const active = b.status === "active";

  return (
    <div className="animate-in">
      {/* Hero */}
      <header className="relative overflow-hidden bg-[#b3122e] px-4 pb-6 pt-5 text-white sm:px-6 lg:mx-6 lg:mt-6 lg:rounded-3xl lg:px-8 lg:pt-7">
        <svg viewBox="0 0 40 40" className="pointer-events-none absolute -right-8 -top-8 h-56 w-56 opacity-10" aria-hidden="true">
          <path d="M20 8c4 6 4 10 0 14-4-4-4-8 0-14z" fill="#fff" />
          <path d="M11 26h18l-2 5H13z" fill="#fff" />
        </svg>
        <Link to="/events" className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/80 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Events
        </Link>
        <p className="mt-3 text-sm text-white/80">
          {b.type || "Event"} · {b.date ? fmtShort(b.date) : "Date not set"}
          {venueName(db, b) && ` · ${venueName(db, b)}`}
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">{b.customer?.name || "New booking"}</h1>
        <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
          {b.status !== "active" ? (
            <span className="rounded-full bg-gold px-3 py-1 text-[#22140f]">{b.status === "finished" ? "Finished" : "Cancelled"}</span>
          ) : (
            n != null && <span className="rounded-full bg-white/15 px-3 py-1">{n > 0 ? `${n} days to go` : n === 0 ? "Today" : `${-n} days ago`}</span>
          )}
          {!!b.guests && <span className="rounded-full bg-gold px-3 py-1 text-[#22140f]">{b.guests} guests</span>}
          <span className="rounded-full bg-white/15 px-3 py-1">{b.code}</span>
        </div>
      </header>

      {/* Journey */}
      <nav aria-label="Progress" className="mx-4 -mt-0 overflow-x-auto sm:mx-6">
        <ol className="flex min-w-max gap-1 py-4">
          {STEPS.map((s, i) => {
            const done = j.done[i];
            const cur = i === j.current;
            return (
              <li key={s} className="flex flex-1 flex-col items-center gap-1.5 px-1 text-center">
                <span className={cx("grid h-7 w-7 place-items-center rounded-full text-xs font-semibold", done ? "bg-ok text-white" : cur ? "border-[2.5px] border-brand bg-surface" : "bg-line")}>{done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
                <span className={cx("text-[11px] font-semibold", cur ? "text-brand" : done ? "text-ink" : "text-mute")}>
                  <span className="lg:hidden">{STEPS_SHORT[i]}</span>
                  <span className="hidden lg:inline">{s}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Jump straight to a section instead of scrolling past everything */}
      <div className="sticky top-0 z-20 mx-4 overflow-x-auto bg-page/95 py-2 backdrop-blur sm:mx-6">
        <div className="flex min-w-max gap-2">
          {JUMP_LINKS.map(([id, label]) => (
            <a key={id} href={`#${id}`} className="whitespace-nowrap rounded-full bg-surface px-3 py-1.5 text-xs font-semibold text-soft shadow-card hover:text-ink">
              {label}
            </a>
          ))}
        </div>
      </div>

      <div className="grid gap-4 px-4 pt-2 sm:px-6 lg:grid-cols-[1.25fr_1fr]">
        <div className="grid grid-cols-1 content-start gap-4">
          {next.button && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#22140f] p-4 text-white shadow-pop sm:p-5">
              <div className="min-w-0 flex-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-gold">Your next step</span>
                <b className="mt-0.5 block text-lg">{next.title}</b>
              </div>
              <Button variant="gold" onClick={() => run(b, next, openFor)}>
                {next.button}
              </Button>
            </div>
          )}

          <div id="programme" className="scroll-mt-28">
            <ProgrammeCard b={b} onOpen={(o) => setOpen(o.kind === "function" ? { kind: "function", index: o.index } : { kind: "service", index: o.index, fn: o.fn })} />
          </div>

          <Card
            id="checklist"
            title={
              <>
                <ClipboardList /> Checklist <span className="text-sm font-semibold text-soft">{b.tasks.filter((t) => t.done).length} of {b.tasks.length}</span>
              </>
            }
            action={
              <Button variant="line" size="sm" onClick={() => setOpen({ kind: "addTask" })}>
                <Plus /> Add
              </Button>
            }
          >
            {b.tasks.length ? (
              <>
                {tasks.slice(0, allTasks ? 999 : 7).map(({ t, k }) => {
                  const late = !t.done && !!t.due && t.due < today();
                  return (
                    <label key={k} className="flex cursor-pointer items-center gap-3 border-b border-line py-2.5 last:border-0">
                      <input type="checkbox" checked={t.done} onChange={(e) => ops.toggleTask(b, k, e.target.checked)} className="h-5 w-5 flex-none accent-[rgb(var(--ok))]" />
                      <span className={cx("flex-1 text-sm", t.done && "text-mute line-through")}>{t.title}</span>
                      <span className={cx("text-xs font-semibold", late ? "text-bad" : "text-mute")}>{t.due ? fmtShort(t.due) : ""}</span>
                    </label>
                  );
                })}
                {b.tasks.length > 7 && !allTasks && (
                  <Button variant="ghost" size="sm" onClick={() => setAllTasks(true)}>
                    Show all {b.tasks.length}
                  </Button>
                )}
              </>
            ) : (
              <Empty>
                No checklist yet.
                <br />
                <Button size="sm" className="mt-3" onClick={() => ops.createChecklist(b)}>
                  Create standard checklist
                </Button>
              </Empty>
            )}
          </Card>

          <Card
            id="dayplan"
            title="Day plan"
            action={
              <>
                <Button variant="line" size="sm" onClick={() => setOpen({ kind: "dayplan" })}>
                  {b.runsheet.length ? "Edit" : "Create"}
                </Button>
                {b.runsheet.length > 0 && (
                  <Button variant="line" size="sm" onClick={() => dayPlanPdf(db, b)}>
                    <FileText /> PDF
                  </Button>
                )}
              </>
            }
          >
            {b.runsheet.length ? (
              <div>
                {b.runsheet.slice(0, 6).map((r, i) => (
                  <div key={i} className="flex gap-4 border-b border-line py-2.5 text-sm last:border-0">
                    <b className="tabular w-12">{r.time}</b>
                    <span className="flex-1">
                      {r.what}
                      {r.who && <span className="block text-xs text-soft">{r.who}</span>}
                    </span>
                  </div>
                ))}
                {b.runsheet.length > 6 && <p className="pt-2 text-xs text-soft">+ {b.runsheet.length - 6} more in the PDF</p>}
              </div>
            ) : (
              <p className="text-sm text-soft">A minute-by-minute plan for the day, built from your services.</p>
            )}
          </Card>
        </div>

        <div className="grid grid-cols-1 content-start gap-4">
          <Card
            id="money"
            title="Money"
            action={
              <Button size="sm" onClick={() => setOpen({ kind: "payment" })}>
                Record payment
              </Button>
            }
          >
            <Progress tone="ok" className="!h-2.5" value={T ? (got / T) * 100 : 0} />
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                ["Total", rupees(T), ""],
                ["Received", rupees(got), "text-ok"],
                ["Pending", T - got > 0 ? rupees(T - got) : "Nil", T - got > 0 ? "text-bad" : "text-ok"],
              ].map(([l, v, c]) => (
                <div key={l}>
                  <span className="block text-xs text-soft">{l}</span>
                  <b className={cx("tabular text-lg", c)}>{v}</b>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between">
              <b className="text-sm">Payment plan</b>
              <Button variant="ghost" size="sm" onClick={() => setOpen({ kind: "plan" })}>
                Edit plan
              </Button>
            </div>
            {rows.length ? (
              <>
                {rows.map((r, i) => (
                  <div key={i} className="flex items-center gap-3 border-b border-line py-2.5 text-sm last:border-0">
                    <span className="flex-1">
                      {r.label}
                      <span className="block text-xs text-soft">{r.due ? fmtShort(r.due) : "No date"}</span>
                    </span>
                    <b className="tabular">{rupees(r.amt)}</b>
                    <Pill tone={r.st === "paid" ? "ok" : r.st === "over" ? "bad" : r.st === "part" ? "warn" : "mute"} className="w-20 justify-center">
                      {{ paid: "Paid", part: "Part", over: "Overdue", due: "Due" }[r.st]}
                    </Pill>
                  </div>
                ))}
                {planSum !== T && <p className="mt-2 rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">Plan adds up to {rupees(planSum)}, total is {rupees(T)}. Edit the plan.</p>}
              </>
            ) : (
              <Button variant="line" wide onClick={() => setOpen({ kind: "plan" })}>
                Make payment plan
              </Button>
            )}
            {pays.length > 0 && (
              <div className="mt-4">
                <b className="text-sm">Receipts <span className="font-normal text-mute">(tap to edit or undo)</span></b>
                {pays.map((p) => (
                  <div
                    key={p.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setEditPay({ kind: "payment", payment: p })}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setEditPay({ kind: "payment", payment: p })}
                    className="flex w-full cursor-pointer items-center gap-3 border-b border-line py-2.5 text-left text-sm last:border-0 hover:bg-raised/60"
                  >
                    <span className="flex-1">
                      {fmtShort(p.date)} · {p.mode}{p.note && ` · ${p.note}`}
                      <span className="block text-xs text-soft">{p.receiptNo}</span>
                    </span>
                    <b className="tabular">{rupees(p.amount)}</b>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Receipt ${p.receiptNo} PDF`}
                      onClick={(e) => {
                        e.stopPropagation();
                        receiptPdf(db, p);
                      }}
                    >
                      <FileText />
                    </Button>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-4 border-t border-line pt-3">
              <div className="flex items-center justify-between">
                <b className="text-sm">Vendors and halls</b>
                {vlines.length > 0 && (
                  <Button variant="line" size="sm" onClick={() => setOpen({ kind: "payVendor" })}>
                    Pay vendor / hall
                  </Button>
                )}
              </div>
              <p className="mt-1 text-sm text-soft">
                Cost {rupees(vendorCost(b))} · paid {rupees(vendorCost(b) - vdue)} · due {rupees(vdue)}
              </p>
              {vpays.length > 0 && (
                <div className="mt-2">
                  {vpays.map((p) => (
                    <button key={p.id} onClick={() => setEditPay({ kind: "payVendor", payment: p })} className="flex w-full items-center gap-3 border-b border-line py-2 text-left text-sm last:border-0 hover:bg-raised/60">
                      <span className="flex-1">
                        {(p.hallId ? db.halls[p.hallId]?.name : db.vendors[p.vendorId]?.name) || "Vendor"}
                        <span className="block text-xs text-soft">
                          {fmtShort(p.date)} · {p.mode}{p.note && ` · ${p.note}`}
                        </span>
                      </span>
                      <b className="tabular">{rupees(p.amount)}</b>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="mt-4 rounded-lg bg-ok-soft px-3.5 py-3">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold text-ok">Profit so far (collected − paid out)</span>
                <b className="tabular text-xl text-ok">{rupees(got - (vendorCost(b) - vdue))}</b>
              </div>
              <div className="mt-1 flex items-baseline justify-between text-soft">
                <span className="text-xs">Expected profit once everything is settled</span>
                <b className="tabular text-sm">{rupees(T - vendorCost(b))}</b>
              </div>
            </div>
          </Card>

          <Card id="agreement" title="Agreement">
            <p className="mb-3 text-sm text-soft">{b.agreement?.signedAt ? `Signed on ${fmtDate(b.agreement.signedAt)}` : b.agreement?.sentAt ? `Sent on ${fmtDate(b.agreement.sentAt)} · waiting for signature` : "Not sent yet"}</p>
            {b.agreement?.sentTotal != null && b.agreement.sentTotal !== T && (
              <p className="mb-3 rounded-lg bg-warn-soft px-3.5 py-2.5 text-sm font-semibold text-warn">
                Price changed since sent: {rupees(b.agreement.sentTotal)} → {rupees(T)}. The customer sees this same comparison on their tracking page — resend the agreement so the paperwork matches too.
              </p>
            )}
            <Button variant={b.agreement?.sentAt ? "line" : "primary"} wide onClick={() => setOpen({ kind: "agreement" })}>
              <FileText /> {b.agreement?.sentAt ? "Agreement options" : "Prepare and send"}
            </Button>
          </Card>

          <Card
            id="tracking"
            title={
              <>
                <Link2 /> Customer tracking link
              </>
            }
          >
            {b.status === "finished" || b.trackClosed ? (
              <>
                <p className="text-sm text-soft">Link closed. The customer now sees a thank-you page.</p>
                {b.status !== "finished" && (
                  <Button variant="line" size="sm" className="mt-3" onClick={() => ops.setLinkClosed(b, false)}>
                    Reopen link
                  </Button>
                )}
              </>
            ) : b.trackToken ? (
              <>
                <p className="mb-3 text-sm text-soft">The customer sees progress, team, payments and the day plan. No login. It closes when you finish the event.</p>
                <Input readOnly value={link} aria-label="Tracking link" className="text-xs" onFocus={(e) => e.target.select()} />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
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
                  <LinkButton size="sm" variant="success" target="_blank" rel="noopener" href={waLink(b.customer?.phone, `Namaskaram ${b.customer?.name || ""} garu, you can follow every step of your ${b.type || "event"} here: ${link}`)}>
                    <MessageCircle /> WhatsApp
                  </LinkButton>
                  <LinkButton size="sm" variant="line" target="_blank" rel="noopener" href={link}>
                    <ExternalLink /> Open
                  </LinkButton>
                  <ConfirmButton label="Close link" confirmLabel="Tap to close" onConfirm={() => ops.setLinkClosed(b, true)} />
                </div>
              </>
            ) : (
              <Button wide onClick={() => ops.newLink(b)}>
                Create tracking link
              </Button>
            )}
          </Card>

          <Card
            id="details"
            title="Details"
            action={
              <Button variant="line" size="sm" onClick={() => setOpen({ kind: "details" })}>
                Edit
              </Button>
            }
          >
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-soft">Customer</dt>
              <dd className="text-right">
                {b.customer?.name}{" "}
                {b.customer?.phone && (
                  <a className="font-semibold text-brand-ink" href={`tel:${b.customer.phone}`}>
                    {b.customer.phone}
                  </a>
                )}
              </dd>
              <dt className="text-soft">Event</dt>
              <dd className="text-right">{b.type}</dd>
              <dt className="text-soft">Main date</dt>
              <dd className="text-right">{fmtDate(b.date)}</dd>
              <dt className="text-soft">Guests</dt>
              <dd className="text-right">{b.guests || "-"}</dd>
              <dt className="text-soft">Halls</dt>
              <dd className="text-right">{b.items.some((i) => i.cat === "Hall" && i.hallId) ? venueName(db, b) : "None booked"}</dd>
              <dt className="text-soft">Own place</dt>
              <dd className="text-right">{b.venue || "-"}</dd>
            </dl>
          </Card>

          <Card id="notes" title="Notes" action={<span className="text-xs font-semibold text-mute">Your team only · not shown to the customer</span>}>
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
              <Input placeholder="Call, meeting or decision…" value={noteText} onChange={(e) => setNoteText(e.target.value)} aria-label="New note" />
              <Button>Add</Button>
            </form>
            <div className="mt-2">
              {notes.slice(0, allNotes ? 999 : 10).map((x) => (
                <div key={x.id} className="border-b border-line py-2.5 text-sm last:border-0">
                  <span className="text-xs text-mute">
                    {new Date(x.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                    {x.by && ` · ${x.by}`}
                  </span>
                  <p>{x.text}</p>
                </div>
              ))}
              {notes.length > 10 && !allNotes && (
                <Button variant="ghost" size="sm" onClick={() => setAllNotes(true)}>
                  Show all {notes.length}
                </Button>
              )}
            </div>
          </Card>

          <div className="flex justify-between gap-2 pb-6">
            {active ? (
              <>
                <ConfirmButton label="Cancel event" confirmLabel="Tap to cancel event" onConfirm={() => ops.cancel(b)} />
                <Button variant="line" size="sm" onClick={() => setOpen({ kind: "finish" })}>
                  Finish event
                </Button>
              </>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => ops.reactivate(b)}>
                Make active again
              </Button>
            )}
          </div>
        </div>
      </div>

      {open?.kind === "details" && <DetailsSheet b={b} open onClose={close} />}
      {open?.kind === "function" && <FunctionSheet key={open.index} b={b} index={open.index ?? -1} open onClose={close} />}
      {open?.kind === "service" && <ServiceSheet key={`${open.index}-${open.fn}`} b={b} index={open.index ?? -1} fn={open.fn} open onClose={close} />}
      {open?.kind === "plan" && <PlanSheet b={b} open onClose={close} />}
      {open?.kind === "payment" && <PaySheet b={b} open onClose={close} />}
      {open?.kind === "payVendor" && <PayVendorSheet b={b} open onClose={close} />}
      {editPay?.kind === "payment" && <PaySheet b={b} payment={editPay.payment} open onClose={() => setEditPay(null)} />}
      {editPay?.kind === "payVendor" && <PayVendorSheet b={b} payment={editPay.payment} open onClose={() => setEditPay(null)} />}
      {open?.kind === "agreement" && <AgreementSheet b={b} open onClose={close} />}
      {open?.kind === "addTask" && <TaskSheet b={b} open onClose={close} />}
      {open?.kind === "dayplan" && <RunSheet b={b} open onClose={close} />}
      {open?.kind === "finish" && <FinishSheet b={b} open onClose={close} />}
    </div>
  );
}
