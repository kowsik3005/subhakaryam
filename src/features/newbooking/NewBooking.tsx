import { Building2, Plus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useOps } from "../../data/ops";
import { list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { SUGGEST_EVENTS } from "../../domain/constants";
import { fmtDate, fmtShort, rupees } from "../../domain/format";
import { lineTotal, subtotal } from "../../domain/money";
import { newId, newTrackToken, nextBookingCode, rentNumber } from "../../domain/planning";
import type { Booking, EventFunction, Instalment } from "../../domain/types";
import { Button, Chip, DataList, Field, Input, cx } from "../../ui/kit";
import { useToast } from "../../ui/toast";
import { FunctionsEditor, HallPicker, PlanEditor } from "../event/editors";

type Line = { name: string; cat: string; qty: number; rate: number; fn: string; hallId?: string };
interface Draft {
  customer: { name: string; phone: string };
  type: string;
  date: string;
  guests: number;
  venue: string;
  functions: EventFunction[];
  items: Line[];
  discount: number;
  schedule: Instalment[];
}

const STEPS = ["Customer", "Event", "Functions", "Services", "Payment plan", "Review"];
const WHOLE = "Whole event";
const H = ({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) => (
  <div className="mb-5">
    <h1 className="text-[28px] font-semibold leading-tight tracking-tight">{children}</h1>
    {sub && <p className="mt-1 text-soft">{sub}</p>}
  </div>
);

export default function NewBooking() {
  const { db, put, me } = useStore();
  const ops = useOps();
  const toast = useToast();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const enquiry = params.get("from") ? db.enquiries[params.get("from")!] : undefined;
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Draft>(() => ({
    customer: { name: enquiry?.name || "", phone: enquiry?.phone || "" },
    type: enquiry?.eventType?.replace(/s$/, "") || "",
    date: enquiry?.eventDate || "",
    guests: enquiry?.guests || 0,
    venue: "",
    functions: [],
    items: [],
    discount: 0,
    schedule: [],
  }));
  const [hallFor, setHallFor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const sub = subtotal(d.items);
  const total = Math.max(0, sub - (d.discount || 0));
  const catalogue = useMemo(() => list(db, "catalogue"), [db]);
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const fnNames = d.functions.filter((f) => f.name.trim()).map((f) => f.name.trim());
  const groups = fnNames.length ? [...fnNames, WHOLE] : [WHOLE];
  const fnOf = (name: string) => d.functions.find((f) => f.name.trim() === name);
  const dateOf = (name: string) => fnOf(name)?.date || d.date;
  const guestsOf = (name: string) => fnOf(name)?.guests || d.guests || 0;

  function validate(): string | null {
    if (step === 0 && !d.customer.name.trim()) return "Type the customer's name.";
    if (step === 1 && !d.type.trim()) return "Choose or type the event name.";
    if (step === 2 && new Set(fnNames.map((n) => n.toLowerCase())).size !== fnNames.length) return "Two functions have the same name.";
    if (step === 4 && d.schedule.length && d.schedule.reduce((s, r) => s + r.amount, 0) !== total) return "The plan doesn't match the total yet.";
    return null;
  }

  async function next() {
    const err = validate();
    if (err) return toast(err, true);
    if (step === 2) {
      // Services of a function that was removed fall back to the whole event.
      const keep = new Set(fnNames);
      set({ functions: d.functions.filter((f) => f.name.trim()).map((f) => ({ ...f, name: f.name.trim() })), items: d.items.map((i) => (i.fn === WHOLE || keep.has(i.fn) ? i : { ...i, fn: WHOLE })) });
    }
    if (step < 5) return setStep(step + 1);
    setSaving(true);
    const client = await ops.ensureClient(d.customer.name, d.customer.phone);
    if (!client) return setSaving(false);
    const id = newId();
    const b: Booking = {
      id,
      code: nextBookingCode(list(db, "bookings").map((x) => x.code)),
      status: "active",
      type: d.type.trim(),
      title: "",
      draft: false,
      clientId: client.id,
      startTime: "",
      endTime: "",
      address: "",
      internalNotes: "",
      date: d.date,
      guests: d.guests || 0,
      hallId: "",
      venue: d.venue.trim(),
      customer: { name: client.name, phone: client.phone || d.customer.phone.trim() },
      functions: d.functions,
      items: d.items
        .filter((i) => i.name.trim())
        .map((i) => ({ name: i.name.trim(), cat: i.cat || "Other", qty: i.qty, rate: i.rate, desc: "", fn: i.fn, vendorId: "", hallId: i.hallId, cost: 0, vstatus: i.hallId ? "asked" : "unassigned" })),
      discount: d.discount || 0,
      schedule: d.schedule.filter((r) => r.amount > 0),
      agreement: {},
      extraTerms: "",
      trackToken: newTrackToken(),
      trackClosed: false,
      eventDone: false,
      tasks: [],
      runsheet: [],
      owner: me,
      createdAt: new Date().toISOString(),
    };
    // save() books every chosen hall on its function's date, or refuses if one was just taken.
    if (await ops.save(b, true)) {
      if (enquiry) await put("enquiries", { ...enquiry, status: "converted" }, { quiet: true });
      toast("Event created");
      nav(`/event/${id}`, { replace: true });
    }
    setSaving(false);
  }

  const addLines = (fn: string, ids: string[]) => {
    const add = ids
      .map((cid) => db.catalogue[cid])
      .filter((c) => c && !d.items.some((i) => i.name === c.name && i.fn === fn))
      .map((c) => ({ name: c.name, cat: c.cat, qty: /plate|person/i.test(c.name) && guestsOf(fn) ? guestsOf(fn) : 1, rate: c.rate, fn }));
    set({ items: [...d.items, ...add] });
  };
  const setLine = (k: number, p: Partial<Line>) => set({ items: d.items.map((x, j) => (j === k ? { ...x, ...p } : x)) });

  return (
    <div className="mx-auto max-w-2xl px-4 pt-5 sm:px-6 lg:pt-10">
      <div className="mb-6 flex items-center gap-3">
        <Link to="/" aria-label="Close" className="grid h-10 w-10 place-items-center rounded-full bg-surface text-soft shadow-card hover:text-ink">
          <X className="h-5 w-5" />
        </Link>
        <div className="flex flex-1 gap-1.5">
          {STEPS.map((s, i) => (
            <span key={s} title={s} className={cx("h-1.5 flex-1 rounded-full transition-colors", i <= step ? "bg-brand" : "bg-line")} />
          ))}
        </div>
        <span className="text-sm font-semibold text-soft">
          {step + 1} of {STEPS.length}
        </span>
      </div>
      {step > 0 && d.customer.name && (
        <p className="mb-2 text-sm text-soft">
          {d.customer.name}
          {d.type && ` · ${d.type}`}
          {d.date && ` · ${fmtShort(d.date)}`}
          {fnNames.length > 0 && ` · ${fnNames.join(", ")}`}
        </p>
      )}
      {enquiry && step === 0 && <p className="mb-4 rounded-lg bg-info-soft px-3.5 py-2.5 text-sm font-semibold text-info">Starting from a website enquiry. Details are filled in for you.</p>}

      <div key={step} className="animate-in">
        {step === 0 && (
          <>
            <H>Who is the customer?</H>
            <div className="grid gap-4">
              <Field label="Name">
                <Input autoFocus value={d.customer.name} placeholder="e.g. Priya garu" autoComplete="off" onChange={(e) => set({ customer: { ...d.customer, name: e.target.value } })} />
              </Field>
              <Field label="Phone (WhatsApp)">
                <Input inputMode="tel" value={d.customer.phone} placeholder="10-digit number" onChange={(e) => set({ customer: { ...d.customer, phone: e.target.value } })} />
              </Field>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <H sub="Name the whole event. You add its functions (Haldi, Mehendi…) in the next step.">What is the event?</H>
            <div className="grid gap-4">
              <div className="flex flex-wrap gap-2">
                {SUGGEST_EVENTS.slice(0, 8).map((e) => (
                  <Chip key={e} active={d.type === e} onClick={() => set({ type: e })}>
                    {e}
                  </Chip>
                ))}
              </div>
              <Field label="Event name (type anything)" hint="e.g. Priya's wedding functions">
                <Input value={d.type} list="ev-list" onChange={(e) => set({ type: e.target.value })} />
              </Field>
              <DataList id="ev-list" options={SUGGEST_EVENTS} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Main date" hint="Functions can have their own dates">
                  <Input type="date" value={d.date} onChange={(e) => set({ date: e.target.value })} />
                </Field>
                <Field label="Guests (overall)">
                  <Input type="number" min={0} value={d.guests || ""} onChange={(e) => set({ guests: Number(e.target.value) })} />
                </Field>
              </div>
              <Field label="Customer's own place (optional)" hint="For functions that are not in a hall: home, temple, garden…">
                <Input value={d.venue} placeholder="e.g. Customer's home, Gandhi Nagar" onChange={(e) => set({ venue: e.target.value })} />
              </Field>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <H sub="Add each function with its own date, time and guest count. Skip this for a single-function event (a birthday, a housewarming).">Which functions?</H>
            <FunctionsEditor value={d.functions} onChange={(functions) => set({ functions })} defaultDate={d.date} />
          </>
        )}

        {step === 3 && (
          <>
            <H sub="Add what each function needs. Add a hall to a function to book it now. Vendors are assigned later on the event page.">What will we provide?</H>
            {db.settings.packages.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-soft">Packages:</span>
                {db.settings.packages.map((p) => (
                  <Chip
                    key={p.name}
                    onClick={() => {
                      addLines(groups[0], p.items);
                      toast(`${p.name} added to ${groups[0]}`);
                    }}
                  >
                    + {p.name}
                  </Chip>
                ))}
              </div>
            )}
            <div className="grid gap-4">
              {groups.map((g) => {
                const rows = d.items.map((it, k) => ({ it, k })).filter(({ it }) => it.fn === g);
                const gsub = rows.reduce((s, { it }) => s + lineTotal(it), 0);
                return (
                  <section key={g} className="card p-4">
                    <header className="mb-3 flex flex-wrap items-baseline gap-x-3">
                      <b className="text-base">{g === WHOLE ? (fnNames.length ? "For the whole event" : "Services") : g}</b>
                      {g !== WHOLE && (
                        <span className="text-xs font-semibold text-soft">
                          {dateOf(g) ? fmtShort(dateOf(g)) : "No date"} · {guestsOf(g) || "?"} guests
                        </span>
                      )}
                      <b className="tabular ml-auto text-sm">{rupees(gsub)}</b>
                    </header>
                    <div className="grid gap-2">
                      {rows.map(({ it, k }) => (
                        <div key={k} className="grid grid-cols-[1fr_60px_120px_auto] items-center gap-2">
                          {it.hallId ? (
                            <span className="flex min-h-11 items-center gap-2 rounded-lg bg-info-soft px-3 text-sm font-semibold text-info">
                              <Building2 className="h-4 w-4 flex-none" /> <span className="truncate">{db.halls[it.hallId]?.name}</span>
                            </span>
                          ) : (
                            <Input value={it.name} placeholder="Service name" aria-label="Service" list="svc-list" onChange={(e) => setLine(k, { name: e.target.value })} />
                          )}
                          <Input type="number" min={0} step="any" value={it.qty} aria-label="Quantity" onChange={(e) => setLine(k, { qty: Number(e.target.value) })} />
                          <Input type="number" min={0} value={it.rate || ""} placeholder="₹ each" aria-label="Price each" onChange={(e) => setLine(k, { rate: Number(e.target.value) })} />
                          <button type="button" aria-label="Remove" onClick={() => set({ items: d.items.filter((_, j) => j !== k) })} className="grid h-11 w-11 place-items-center rounded-lg text-mute hover:bg-bad-soft hover:text-bad">
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                    {catalogue.length > 0 && (
                      <details className="mt-3">
                        <summary className="cursor-pointer text-sm font-semibold text-soft">Add from your price list ({catalogue.length})</summary>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {catalogue.map((c) => (
                            <Chip key={c.id} onClick={() => addLines(g, [c.id])}>
                              + {c.name} <span className="font-normal text-mute">{rupees(c.rate)}</span>
                            </Chip>
                          ))}
                        </div>
                      </details>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button variant="line" size="sm" onClick={() => set({ items: [...d.items, { name: "", cat: "Other", qty: 1, rate: 0, fn: g }] })}>
                        <Plus /> Own service
                      </Button>
                      <Button variant={hallFor === g ? "dark" : "line"} size="sm" onClick={() => setHallFor(hallFor === g ? null : g)}>
                        <Building2 /> {hallFor === g ? "Close halls" : "Add a hall"}
                      </Button>
                    </div>
                    {hallFor === g && (
                      <div className="mt-3 grid gap-2">
                        <p className="text-sm text-soft">{dateOf(g) ? `Halls free on ${fmtShort(dateOf(g))} are green. Choosing one books it when you create the event.` : "Set a date for this function to see which halls are free."}</p>
                        <HallPicker
                          date={dateOf(g)}
                          guests={guestsOf(g)}
                          selected=""
                          exceptBooking=""
                          onPick={(hallId) => {
                            const h = db.halls[hallId];
                            set({ items: [...d.items.filter((x) => !(x.fn === g && x.hallId)), { name: `Hall: ${h?.name || ""}`, cat: "Hall", qty: 1, rate: rentNumber(h?.rent || ""), fn: g, hallId }] });
                            setHallFor(null);
                          }}
                        />
                      </div>
                    )}
                  </section>
                );
              })}
              <DataList id="svc-list" options={catalogue.map((c) => c.name)} />
              <div className="rounded-lg bg-ok-soft px-3.5 py-2.5 font-semibold text-ok">Total {rupees(sub)}</div>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <H sub={`Services ${rupees(sub)}`}>How will they pay?</H>
            <div className="grid gap-4">
              <Field label="Discount (₹)">
                <Input type="number" min={0} value={d.discount || ""} onChange={(e) => set({ discount: Number(e.target.value) })} />
              </Field>
              <PlanEditor total={total} eventDate={d.date} value={d.schedule} onChange={(schedule) => set({ schedule })} />
            </div>
          </>
        )}

        {step === 5 && (
          <>
            <H sub="Next, on the event page you assign vendors, send the agreement and share the tracking link.">Check and create</H>
            <div className="card divide-y divide-line p-1 text-sm">
              {[
                ["Customer", `${d.customer.name} ${d.customer.phone}`],
                ["Event", d.type],
                ["Main date", fmtDate(d.date)],
                ["Guests", d.guests || "-"],
                ...(d.venue ? [["Own place", d.venue]] : []),
              ].map(([l, v], i) => (
                <div key={i} className="flex justify-between gap-4 px-3 py-2.5">
                  <span className="text-soft">{l}</span>
                  <span className="text-right">{v}</span>
                </div>
              ))}
              {groups.map((g) => {
                const rows = d.items.filter((i) => i.fn === g && i.name.trim());
                if (!rows.length && g === WHOLE) return null;
                return (
                  <div key={g} className="px-3 py-2.5">
                    <div className="flex justify-between font-semibold">
                      <span>
                        {g === WHOLE ? (fnNames.length ? "Whole event" : "Services") : g}
                        {g !== WHOLE && <span className="ml-2 text-xs font-semibold text-soft">{fmtShort(dateOf(g))} · {fnOf(g)?.time || "time not set"} · {guestsOf(g) || "?"} guests</span>}
                      </span>
                      <span className="tabular">{rupees(rows.reduce((s, i) => s + lineTotal(i), 0))}</span>
                    </div>
                    {rows.map((i, k) => (
                      <div key={k} className="flex justify-between gap-4 pl-3 pt-1 text-soft">
                        <span>
                          {i.name}
                          {i.qty !== 1 && ` × ${i.qty}`}
                        </span>
                        <span className="tabular">{rupees(lineTotal(i))}</span>
                      </div>
                    ))}
                    {!rows.length && <p className="pl-3 pt-1 text-xs text-mute">No services yet</p>}
                  </div>
                );
              })}
              {!!d.discount && (
                <div className="flex justify-between px-3 py-2.5">
                  <span className="text-soft">Discount</span>
                  <span>- {rupees(d.discount)}</span>
                </div>
              )}
              <div className="flex justify-between gap-4 px-3 py-3 text-base font-semibold">
                <span>Total</span>
                <span className="tabular">{rupees(total)}</span>
              </div>
              {d.schedule.map((r, i) => (
                <div key={i} className="flex justify-between gap-4 px-3 py-2 text-soft">
                  <span>
                    {r.label}
                    {r.due && ` · ${fmtShort(r.due)}`}
                  </span>
                  <span className="tabular">{rupees(r.amount)}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-2xl gap-2">
          {step > 0 && (
            <Button variant="line" size="lg" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          )}
          <Button size="lg" className="flex-1" onClick={next} disabled={saving}>
            {["Next: event", "Next: functions", fnNames.length ? "Next: services" : "Skip: single function", "Next: payment plan", "Next: review", saving ? "Creating…" : "Create event"][step]}
          </Button>
        </div>
      </div>
    </div>
  );
}
