import { Building2, Check, ListPlus, Plus, Search, UserRound, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useOps } from "../../data/ops";
import { list } from "../../data/selectors";
import { vendorBusyOn } from "../../domain/jobs";
import { useStore } from "../../data/store";
import { EXPENSE_CATEGORIES, SUGGEST_EVENTS } from "../../domain/constants";
import { fmtDate, fmtShort, rupees, today } from "../../domain/format";
import { vendorFit } from "../../domain/catalogue";
import { lineTotal, subtotal } from "../../domain/money";
import { estimateRange, recount, withLevel, type QuoteLine } from "../../domain/quote";
import { newId, newTrackToken, nextBookingCode, rentNumber } from "../../domain/planning";
import type { Booking, Client, EventFunction, Instalment, LineItem } from "../../domain/types";
import { Button, Chip, DataList, Field, Input, Select, Textarea, cx } from "../../ui/kit";
import { useToast } from "../../ui/toast";
import { FunctionsEditor, HallPicker, PlanEditor } from "../event/editors";
import { CataloguePicker } from "../quote/CataloguePicker";
import { LineEditor } from "../quote/LineEditor";

type Line = QuoteLine;
type Est = { title: string; category: string; amount: number };
interface Draft {
  clientId: string;
  customer: { name: string; phone: string; email: string };
  type: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  guests: number;
  venue: string;
  address: string;
  internalNotes: string;
  manyFunctions: boolean;
  functions: EventFunction[];
  items: Line[];
  discountMode: "amount" | "percent";
  discountValue: number;
  extras: { name: string; amount: number }[];
  taxPct: number;
  schedule: Instalment[];
  estimates: Est[];
}

const STEPS = ["Client and functions", "Services and estimate", "Quote", "Vendors", "Payment plan", "Confirm"];
const WHOLE = "Whole event";
const H = ({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) => (
  <div className="mb-5">
    <h1 className="text-[24px] font-semibold leading-tight tracking-tight">{children}</h1>
    {sub && <p className="mt-1 text-[15px] text-soft">{sub}</p>}
  </div>
);
const EXTRA_CAT = "Additional charges";
const TAXES = [0, 5, 12, 18];
/** Percentage in one of our own tax lines, or 0 when it is not one we can edit as a percentage. */
const taxOf = (i: LineItem) => (i.cat === "Tax" ? TAXES.find((t) => t > 0 && i.name === `Tax (${t}%)`) || 0 : 0);

/** A saved quote back in the form, so the client's changes can be made in the same place. */
function draftOf(b: Booking, email: string): Draft {
  return {
    clientId: b.clientId || "",
    customer: { name: b.customer.name, phone: b.customer.phone, email },
    type: b.type, title: b.title, date: b.date, startTime: b.startTime, endTime: b.endTime, guests: b.guests,
    venue: b.venue, address: b.address, internalNotes: b.internalNotes,
    manyFunctions: b.functions.length > 0,
    functions: structuredClone(b.functions),
    items: structuredClone(b.items.filter((i) => i.cat !== EXTRA_CAT && !taxOf(i))),
    discountMode: "amount", discountValue: b.discount,
    extras: b.items.filter((i) => i.cat === EXTRA_CAT).map((i) => ({ name: i.name, amount: lineTotal(i) })),
    taxPct: b.items.map(taxOf).find(Boolean) || 0,
    schedule: structuredClone(b.schedule),
    estimates: [],
  };
}
const digits = (p: string) => p.replace(/\D/g, "").slice(-10);

export default function NewBooking() {
  const { db, put, me, canEdit } = useStore();
  const ops = useOps();
  const toast = useToast();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const enquiry = params.get("from") ? db.enquiries[params.get("from")!] : undefined;
  const preClient = params.get("client") ? db.clients[params.get("client")!] : undefined;
  // One id for the whole wizard: saving twice (double tap, draft then create) updates the same event.
  const [editing] = useState(() => {
    const b = params.get("edit") ? db.bookings[params.get("edit")!] : undefined;
    return b?.draft && b.status === "active" ? b : undefined;
  });
  const [id] = useState(() => editing?.id || newId());
  const [savedOnce, setSavedOnce] = useState(!!editing);
  const [step, setStep] = useState(editing ? 1 : 0);
  const [picking, setPicking] = useState<string | null>(null);
  const [d, setD] = useState<Draft>(() => editing ? draftOf(editing, db.clients[editing.clientId]?.email || "") : ({
    clientId: preClient?.id || "",
    customer: { name: preClient?.name || enquiry?.name || "", phone: preClient?.phone || enquiry?.phone || "", email: preClient?.email || "" },
    type: enquiry?.eventType?.replace(/s$/, "") || "",
    title: "",
    date: enquiry?.eventDate || "",
    startTime: "",
    endTime: "",
    guests: enquiry?.guests || 0,
    venue: "",
    address: "",
    internalNotes: enquiry?.needs || "",
    manyFunctions: false,
    functions: [],
    items: [],
    discountMode: "amount",
    discountValue: 0,
    extras: [],
    taxPct: 0,
    schedule: [],
    estimates: [],
  }));
  const [hallFor, setHallFor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const catalogue = useMemo(() => list(db, "catalogue"), [db]);

  const fnNames = d.manyFunctions ? d.functions.filter((f) => f.name.trim()).map((f) => f.name.trim()) : [];
  const groups = fnNames.length ? [...fnNames, WHOLE] : [WHOLE];
  const fnOf = (name: string) => d.functions.find((f) => f.name.trim() === name);
  const dateOf = (name: string) => fnOf(name)?.date || d.date;
  const guestsOf = (name: string) => fnOf(name)?.guests || d.guests || 0;

  // Pricing. Additional charges and tax become ordinary line items, so the contract value is
  // always "services − discount" everywhere else in the app.
  const servicesTotal = subtotal(d.items);
  const extrasTotal = d.extras.reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const discount = Math.round(d.discountMode === "percent" ? ((servicesTotal + extrasTotal) * (d.discountValue || 0)) / 100 : d.discountValue || 0);
  const taxable = Math.max(0, servicesTotal + extrasTotal - discount);
  const tax = Math.round((taxable * (d.taxPct || 0)) / 100);
  const total = taxable + tax;
  const vendorCost = d.items.reduce((s, i) => s + (Number(i.cost) || 0), 0);
  const estTotal = d.estimates.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  // Tax is collected for the government, so it is never profit.
  const profit = total - tax - vendorCost - estTotal;

  const matches = useMemo(() => {
    if (d.clientId) return [];
    const n = d.customer.name.trim().toLowerCase();
    const ph = digits(d.customer.phone);
    if (n.length < 2 && ph.length < 4) return [];
    return list(db, "clients")
      .filter((c) => (ph.length >= 4 && digits(c.phone).includes(ph)) || (n.length >= 2 && c.name.toLowerCase().includes(n)))
      .slice(0, 5);
  }, [db, d.clientId, d.customer.name, d.customer.phone]);
  const phoneOwner = !d.clientId && digits(d.customer.phone).length === 10 ? list(db, "clients").find((c) => digits(c.phone) === digits(d.customer.phone)) : undefined;

  const pickClient = (c: Client) => set({ clientId: c.id, customer: { name: c.name, phone: c.phone, email: c.email } });

  function validate(target: number): string | null {
    if (!d.customer.name.trim()) return "Type the client's name.";
    if (target > 0 && !d.type.trim()) return "Choose or type the event type.";
    if (target > 0 && new Set(fnNames.map((n) => n.toLowerCase())).size !== fnNames.length) return "Two functions have the same name.";
    if (target > 4 && d.schedule.length && d.schedule.reduce((s, r) => s + r.amount, 0) !== total) return "The payment plan doesn't add up to the total yet.";
    return null;
  }

  function go(to: number) {
    if (to > step) {
      const err = validate(to);
      if (err) return toast(err, true);
    }
    if (step === 0 && to > 0) {
      // Services of a function that was removed fall back to the whole event.
      const keep = new Set(fnNames);
      set({ items: recount(d.items.map((i) => (i.fn === WHOLE || keep.has(i.fn) ? i : { ...i, fn: WHOLE })), guestsOf) });
    }
    setStep(to);
    window.scrollTo({ top: 0 });
  }

  function build(code: string, client: Client, draft: boolean): Booking {
    const lines: LineItem[] = d.items
      .filter((i) => i.name.trim())
      .map((i) => {
        const who = i.hallId || i.vendorId;
        // A status set earlier (confirmed, advance paid) stays while the same person is on it.
        const kept = i.vstatus && !["unassigned", "self"].includes(i.vstatus) ? i.vstatus : "asked";
        return { ...i, name: i.name.trim(), desc: i.desc.trim(), cat: i.cat || "Other", vendorId: i.hallId ? "" : i.vendorId, cost: Number(i.cost) || 0, vstatus: !who ? "unassigned" : who === "self" ? "self" : kept };
      });
    for (const x of d.extras.filter((x) => x.name.trim() && x.amount)) lines.push({ name: x.name.trim(), cat: EXTRA_CAT, qty: 1, rate: x.amount, desc: "", fn: WHOLE, vendorId: "self", cost: 0, vstatus: "self" });
    if (tax > 0) lines.push({ name: `Tax (${d.taxPct}%)`, cat: "Tax", qty: 1, rate: tax, desc: `${d.taxPct}% on ${rupees(taxable)}`, fn: WHOLE, vendorId: "self", cost: tax, vstatus: "self" });
    const prev = db.bookings[id] as Booking | undefined;
    return {
      agreement: {},
      extraTerms: "",
      trackToken: newTrackToken(),
      trackClosed: false,
      eventDone: false,
      tasks: [],
      runsheet: [],
      owner: me,
      createdAt: new Date().toISOString(),
      // Saving an existing quote again keeps its link, tasks, day plan and history.
      ...prev,
      id,
      code,
      status: "active",
      draft,
      type: d.type.trim() || "Event",
      title: d.title.trim(),
      clientId: client.id,
      date: d.date,
      startTime: d.startTime,
      endTime: d.endTime,
      guests: d.guests || 0,
      hallId: "",
      venue: d.venue.trim(),
      address: d.address.trim(),
      internalNotes: d.internalNotes.trim(),
      customer: { ...prev?.customer, name: client.name, phone: client.phone },
      functions: d.manyFunctions ? d.functions.filter((f) => f.name.trim()).map((f) => ({ ...f, name: f.name.trim() })) : [],
      items: lines,
      discount,
      schedule: d.schedule.filter((r) => r.amount > 0),
    };
  }

  async function save(draft: boolean) {
    const err = validate(draft ? 0 : 5);
    if (err) return toast(err, true);
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    try {
      const client = d.clientId && db.clients[d.clientId] ? db.clients[d.clientId] : await ops.ensureClient(d.customer.name, d.customer.phone, { email: d.customer.email.trim() });
      if (!client) return;
      const existing = db.bookings[id];
      const code = existing?.code || nextBookingCode(list(db, "bookings").map((x) => x.code));
      // Never turn an event back into a quote if someone confirmed it while this form was open.
      const b = build(code, client, draft && (existing ? existing.draft : true));
      // save() books every chosen hall on its function's date, or refuses if one was just taken.
      if (!(await ops.save(b, true))) return;
      if (!savedOnce) {
        for (const e of d.estimates.filter((e) => e.amount > 0))
          await ops.saveExpense({ id: newId(), bookingId: id, title: e.title.trim() || e.category, category: e.category, amount: e.amount, date: d.date || today(), paidTo: "", mode: "Cash", description: "Planned when the event was created", status: "estimate" });
        await ops.note(id, draft ? "Quote saved" : "Event created");
      } else await ops.note(id, draft ? `Quote changed to about ${rupees(total)}` : "Quote confirmed as an event");
      setSavedOnce(true);
      if (enquiry && !draft) await put("enquiries", { ...enquiry, status: "converted" }, { quiet: true });
      if (enquiry?.status === "new" && draft) await put("enquiries", { ...enquiry, status: "contacted" }, { quiet: true });
      toast(draft ? "Quote saved" : "Event confirmed");
      nav(`/event/${id}`, { replace: true });
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }

  const addLines = (fn: string, ids: string[]) => {
    const add = ids
      .map((cid) => db.catalogue[cid])
      .filter((c) => c && !d.items.some((i) => i.name === c.name && i.fn === fn))
      .map((c) => ({ name: c.name, cat: c.cat, desc: "", qty: /plate|person/i.test(c.name) && guestsOf(fn) ? guestsOf(fn) : 1, rate: c.rate, fn, vendorId: "", cost: 0 }));
    set({ items: [...d.items, ...add] });
  };
  const setLine = (k: number, p: Partial<Line>) => set({ items: d.items.map((x, j) => (j === k ? { ...x, ...p } : x)) });

  // A confirmed event is changed on its own page, not as a quote.
  if (params.get("edit") && !editing) return <Navigate to={`/event/${params.get("edit")}`} replace />;
  if (!canEdit)
    return (
      <div className="p-6">
        <p className="text-soft">Your role can view events but not create them.</p>
      </div>
    );

  return (
    <div className="mx-auto max-w-3xl px-4 pt-5 sm:px-6 lg:pt-8">
      <div className="mb-6 flex items-center gap-3">
        <Link to="/events" aria-label="Close" className="grid grid-cols-1 h-9 w-9 place-items-center rounded-lg border border-line bg-surface text-soft hover:text-ink">
          <X className="h-4 w-4" />
        </Link>
        <ol className="flex flex-1 gap-1.5" aria-label="Steps">
          {STEPS.map((s, i) => (
            <li key={s} className="flex-1">
              <button type="button" onClick={() => go(i)} className="group block w-full text-left" aria-current={i === step ? "step" : undefined}>
                <span className={cx("block h-1 rounded-full transition-colors", i <= step ? "bg-gold" : "bg-line group-hover:bg-mute")} />
                <span className={cx("mt-1.5 hidden truncate text-[11px] font-medium sm:block", i === step ? "text-ink" : "text-mute")}>{s}</span>
              </button>
            </li>
          ))}
        </ol>
        <span className="text-[13px] text-mute sm:hidden">
          {step + 1}/{STEPS.length}
        </span>
      </div>
      {step > 0 && d.customer.name && (
        <p className="mb-2 truncate text-[13px] text-mute">
          {d.customer.name}
          {d.type && ` · ${d.type}`}
          {d.date && ` · ${fmtShort(d.date)}`}
          {total > 0 && ` · ${rupees(total)}`}
        </p>
      )}
      {enquiry && step === 0 && <p className="mb-4 rounded-lg bg-info-soft px-3 py-2 text-sm text-info">Starting from a website enquiry. Details are filled in for you.</p>}

      <div key={step} className="animate-in pb-6">
        {step === 0 && (
          <>
            <H sub="Only the name is needed to start. Add the functions they want: each gets its own services and estimate.">Client and functions</H>
            <div className="grid grid-cols-1 gap-5">
              <section className="card grid grid-cols-1 gap-3 p-4">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <UserRound className="h-4 w-4 text-mute" /> Client
                </h2>
                {d.clientId ? (
                  <div className="flex items-center gap-3 rounded-lg border border-line bg-raised px-3 py-2.5">
                    <Check className="h-4 w-4 text-ok" />
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-sm font-semibold">{d.customer.name}</b>
                      <span className="block text-xs text-soft">
                        {d.customer.phone || "No phone"} · existing client · {list(db, "bookings").filter((b) => b.clientId === d.clientId).length} earlier event(s)
                      </span>
                    </span>
                    <Button variant="ghost" size="sm" onClick={() => set({ clientId: "", customer: { name: "", phone: "", email: "" } })}>
                      Change
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <Field label="Name">
                        <Input autoFocus value={d.customer.name} placeholder="Search or type a new name" autoComplete="off" onChange={(e) => set({ customer: { ...d.customer, name: e.target.value } })} />
                      </Field>
                      <Field label="Phone (WhatsApp)">
                        <Input inputMode="tel" value={d.customer.phone} placeholder="10-digit number" onChange={(e) => set({ customer: { ...d.customer, phone: e.target.value } })} />
                      </Field>
                    </div>
                    <Field label="Email (optional)">
                      <Input type="email" value={d.customer.email} onChange={(e) => set({ customer: { ...d.customer, email: e.target.value } })} />
                    </Field>
                    {phoneOwner ? (
                      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">
                        <span className="flex-1">This number belongs to existing client {phoneOwner.name}. The event will be added to them, not a new client.</span>
                        <Button size="sm" variant="line" onClick={() => pickClient(phoneOwner)}>
                          Use {phoneOwner.name}
                        </Button>
                      </div>
                    ) : (
                      matches.length > 0 && (
                        <div className="grid grid-cols-1 gap-1">
                          <span className="flex items-center gap-1.5 text-xs text-mute">
                            <Search className="h-3.5 w-3.5" /> Existing clients
                          </span>
                          {matches.map((c) => (
                            <button key={c.id} type="button" onClick={() => pickClient(c)} className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-left text-sm hover:bg-raised">
                              <span className="font-medium">{c.name}</span>
                              <span className="text-xs text-soft">{c.phone || "no phone"}</span>
                            </button>
                          ))}
                        </div>
                      )
                    )}
                  </>
                )}
              </section>

              <section className="card grid grid-cols-1 gap-3 p-4">
                <h2 className="text-sm font-semibold">Event</h2>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGEST_EVENTS.slice(0, 8).map((e) => (
                    <Chip key={e} active={d.type === e} onClick={() => set({ type: e })}>
                      {e}
                    </Chip>
                  ))}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Event type">
                    <Input value={d.type} list="ev-list" placeholder="e.g. Wedding" onChange={(e) => set({ type: e.target.value })} />
                  </Field>
                  <Field label="Event name (optional)">
                    <Input value={d.title} placeholder="e.g. Rahul's 5th birthday" onChange={(e) => set({ title: e.target.value })} />
                  </Field>
                </div>
                <DataList id="ev-list" options={SUGGEST_EVENTS} />
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Field label="Date" className="col-span-2 sm:col-span-1">
                    <Input type="date" value={d.date} onChange={(e) => set({ date: e.target.value })} />
                  </Field>
                  <Field label="Starts">
                    <Input type="time" value={d.startTime} onChange={(e) => set({ startTime: e.target.value })} />
                  </Field>
                  <Field label="Ends">
                    <Input type="time" value={d.endTime} onChange={(e) => set({ endTime: e.target.value })} />
                  </Field>
                  <Field label="Guests" className="col-span-2 sm:col-span-1">
                    <Input type="number" min={0} value={d.guests || ""} onChange={(e) => set({ guests: Number(e.target.value) })} />
                  </Field>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Venue (if not one of our halls)" hint="Halls are added as a service in the next step">
                    <Input value={d.venue} placeholder="e.g. Client's home" onChange={(e) => set({ venue: e.target.value })} />
                  </Field>
                  <Field label="Venue address">
                    <Input value={d.address} onChange={(e) => set({ address: e.target.value })} />
                  </Field>
                </div>
                <Field label="Internal notes (team only)">
                  <Textarea className="min-h-16" value={d.internalNotes} onChange={(e) => set({ internalNotes: e.target.value })} />
                </Field>
                <label className="flex items-center gap-3 border-t border-line pt-3 text-sm">
                  <input type="checkbox" className="h-[18px] w-[18px] accent-[rgb(var(--ink))]" checked={d.manyFunctions} onChange={(e) => set({ manyFunctions: e.target.checked })} />
                  This event has several functions (Haldi, Mehendi, Reception…)
                </label>
                {d.manyFunctions && <FunctionsEditor value={d.functions} onChange={(functions) => set({ functions })} defaultDate={d.date} />}
              </section>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <H sub="Tap services as the client asks for them. Every amount is approximate and you can change it.">Services and estimate</H>
            {db.settings.packages.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="text-xs text-mute">Packages:</span>
                {db.settings.packages.map((p) => (
                  <Chip
                    key={p.name}
                    onClick={() => {
                      addLines(groups[0], p.items);
                      toast(`${p.name} added`);
                    }}
                  >
                    + {p.name}
                  </Chip>
                ))}
              </div>
            )}
            <div className="grid grid-cols-1 gap-4">
              {groups.map((g) => {
                const rows = d.items.map((it, k) => ({ it, k })).filter(({ it }) => it.fn === g);
                const gsub = rows.reduce((s, { it }) => s + lineTotal(it), 0);
                return (
                  <section key={g} className="card p-4">
                    <header className="mb-3 flex flex-wrap items-baseline gap-x-3">
                      <b className="text-[15px] font-semibold">{g === WHOLE ? (fnNames.length ? "For the whole event" : "Services") : g}</b>
                      {g !== WHOLE && (
                        <span className="text-xs text-mute">
                          {dateOf(g) ? fmtShort(dateOf(g)) : "No date"} · {guestsOf(g) || "?"} guests
                        </span>
                      )}
                      <b className="tabular ml-auto text-sm font-semibold">{rupees(gsub)}</b>
                    </header>
                    <div className="grid grid-cols-1 gap-2">
                      {rows.map(({ it, k }) => (
                        <LineEditor
                          key={`${it.svc || ""}${k}`}
                          line={it}
                          hallName={it.hallId ? db.halls[it.hallId]?.name : undefined}
                          onChange={(p) => setLine(k, p)}
                          onLevel={(l) => setLine(k, withLevel(it, l, catalogue))}
                          onRemove={() => set({ items: d.items.filter((_, j) => j !== k) })}
                        />
                      ))}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => setPicking(g)}>
                        <ListPlus /> Choose services
                      </Button>
                      <Button variant="line" size="sm" onClick={() => set({ items: [...d.items, { name: "", cat: "Other", desc: "", qty: 1, rate: 0, fn: g, vendorId: "", cost: 0 }] })}>
                        <Plus /> Something else
                      </Button>
                      <Button variant={hallFor === g ? "dark" : "line"} size="sm" onClick={() => setHallFor(hallFor === g ? null : g)}>
                        <Building2 /> {hallFor === g ? "Close halls" : "Pick one of our halls"}
                      </Button>
                    </div>
                    {hallFor === g && (
                      <div className="mt-3 grid grid-cols-1 gap-2">
                        <p className="text-sm text-soft">{dateOf(g) ? `Halls free on ${fmtShort(dateOf(g))} are shown first. Choosing one holds it when you save.` : "Set a date to see which halls are free."}</p>
                        <HallPicker
                          date={dateOf(g)}
                          guests={guestsOf(g)}
                          selected=""
                          exceptBooking={id}
                          onPick={(hallId) => {
                            const h = db.halls[hallId];
                            set({ items: [...d.items.filter((x) => !(x.fn === g && x.cat === "Hall")), { desc: "", name: `Hall: ${h?.name || ""}`, cat: "Hall", qty: 1, rate: rentNumber(h?.rent || ""), fn: g, hallId, vendorId: "", cost: rentNumber(h?.rent || "") }] });
                            setHallFor(null);
                          }}
                        />
                      </div>
                    )}
                  </section>
                );
              })}
              <DataList id="svc-list" options={catalogue.map((c) => c.name)} />
              {!d.items.length && <p className="text-sm text-mute">No services yet. You can save now and add them later.</p>}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <H sub="Read this out to the client. Add a discount or extra charges, then save the quote to send it.">Quote</H>
            <div className="grid grid-cols-1 gap-4">
              <section className="rounded-xl border border-gold/60 bg-surface p-4 shadow-card">
                <span className="text-xs font-medium uppercase tracking-wide text-mute">Approximate total</span>
                <b className="tabular block font-display text-[30px] font-semibold leading-tight">{rupees(total)}</b>
                {total > 0 && <span className="tabular text-sm text-soft">Tell the client: between {rupees(estimateRange(total)[0])} and {rupees(estimateRange(total)[1])}</span>}
                <div className="mt-3 border-t border-line pt-2">
                  {groups.map((g) => {
                    const t = subtotal(d.items.filter((i) => i.fn === g));
                    return d.items.some((i) => i.fn === g) ? <Row key={g} label={g === WHOLE && fnNames.length ? "For the whole event" : g} value={t} /> : null;
                  })}
                </div>
                <Button wide size="lg" className="mt-3" disabled={saving || !total} onClick={() => save(true)}>
                  {saving ? "Saving…" : "Save the quote to send it"}
                </Button>
                <p className="mt-1.5 text-xs text-mute">Opens the quote with a PDF and a WhatsApp message. Come back any time to change services. If they agree now, tap Next.</p>
              </section>
              <section className="card p-4">
                <Row label="Services" value={servicesTotal} />
                <div className="mt-3 grid grid-cols-1 gap-2">
                  <b className="text-sm font-semibold">Additional charges</b>
                  {d.extras.map((x, k) => (
                    <div key={k} className="grid grid-cols-[1fr_120px_40px] gap-2">
                      <Input value={x.name} placeholder="e.g. Transport charges" aria-label="Charge" onChange={(e) => set({ extras: d.extras.map((y, j) => (j === k ? { ...y, name: e.target.value } : y)) })} />
                      <Input type="number" min={0} value={x.amount || ""} placeholder="₹" aria-label="Amount" className="tabular" onChange={(e) => set({ extras: d.extras.map((y, j) => (j === k ? { ...y, amount: Number(e.target.value) } : y)) })} />
                      <button type="button" aria-label="Remove" onClick={() => set({ extras: d.extras.filter((_, j) => j !== k) })} className="grid grid-cols-1 h-10 w-10 place-items-center rounded-lg text-mute hover:bg-bad-soft hover:text-bad">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-1.5">
                    {["Transport charges", "Service charge", "Late night charges"].filter((n) => !d.extras.some((x) => x.name === n)).map((n) => (
                      <Chip key={n} onClick={() => set({ extras: [...d.extras, { name: n, amount: 0 }] })}>
                        + {n}
                      </Chip>
                    ))}
                    <Chip onClick={() => set({ extras: [...d.extras, { name: "", amount: 0 }] })}>+ Other</Chip>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Discount">
                    <div className="flex gap-2">
                      <Input type="number" min={0} value={d.discountValue || ""} className="tabular" onChange={(e) => set({ discountValue: Number(e.target.value) })} aria-label="Discount" />
                      <Select value={d.discountMode} className="w-24 flex-none" onChange={(e) => set({ discountMode: e.target.value as Draft["discountMode"] })} aria-label="Discount type">
                        <option value="amount">₹</option>
                        <option value="percent">%</option>
                      </Select>
                    </div>
                  </Field>
                  <Field label="Tax (GST %)" hint="Leave 0 if you don't charge tax">
                    <Select value={String(d.taxPct)} onChange={(e) => set({ taxPct: Number(e.target.value) })}>
                      {TAXES.map((p) => (
                        <option key={p} value={p}>
                          {p ? `${p}%` : "No tax"}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <div className="mt-4 border-t border-line pt-3">
                  {extrasTotal > 0 && <Row label="Additional charges" value={extrasTotal} />}
                  {discount > 0 && <Row label={`Discount${d.discountMode === "percent" ? ` (${d.discountValue}%)` : ""}`} value={-discount} />}
                  {tax > 0 && <Row label={`Tax ${d.taxPct}% on ${rupees(taxable)}`} value={tax} />}
                  <Row label="Total for the client" value={total} strong />
                </div>
              </section>
              {tax > 0 && <p className="text-xs text-mute">Tax is saved as its own line on the bill. If you change services later, update the tax line too.</p>}
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <H sub="What the client pays us and what we pay the vendor. You can leave this until the client agrees.">Vendors</H>
            {d.items.filter((i) => i.name.trim()).length ? (
              <div className="grid grid-cols-1 gap-2">
                {d.items.map((it, k) => {
                  if (!it.name.trim()) return null;
                  const price = lineTotal(it);
                  const dates = fnOf(it.fn) ? [dateOf(it.fn)] : [d.date, ...fnNames.map(dateOf)].filter(Boolean);
                  const fit = (v: (typeof db.vendors)[string]) => vendorFit(v, it.svc, it.cat);
                  const vs = list(db, "vendors").sort((x, y) => fit(y) - fit(x) || y.score - x.score);
                  const same = vs.filter((v) => fit(v) > 0);
                  const others = vs.filter((v) => !fit(v));
                  const taken = (v: { id: string }) => (vendorBusyOn(db, v.id, dates, id).length ? " · BUSY that day" : "");
                  const pick = (vendorId: string) => {
                    const v = db.vendors[vendorId];
                    const each = ["plate", "person", "piece", "guest"].includes(v?.unit || "");
                    setLine(k, { vendorId, vstatus: undefined, cost: it.cost || (v?.rate ? v.rate * (each ? it.qty || 1 : 1) : 0) });
                  };
                  const busy = it.vendorId && it.vendorId !== "self" ? vendorBusyOn(db, it.vendorId, dates, id) : [];
                  return (
                    <section key={k} className="card grid grid-cols-1 gap-2 p-3.5 sm:grid-cols-[1fr_200px_130px] sm:items-center">
                      <span className="min-w-0">
                        <b className="block truncate text-sm font-semibold">{it.name}</b>
                        <span className="block text-xs text-mute">
                          Client pays {rupees(price)}
                          {it.cost > 0 && <span className={cx(price - it.cost < 0 && "text-bad")}> · margin {rupees(price - it.cost)}</span>}
                        </span>
                      </span>
                      {it.hallId ? (
                        <span className="text-sm text-soft">{db.halls[it.hallId]?.name}</span>
                      ) : (
                        <Select value={it.vendorId} onChange={(e) => pick(e.target.value)} aria-label={`Vendor for ${it.name}`}>
                          <option value="">Decide later</option>
                          <option value="self">We do it ourselves</option>
                          {same.length > 0 && (
                            <optgroup label={it.cat}>
                              {same.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {v.name}{v.rate ? ` · ${rupees(v.rate)}/${v.unit || "event"}` : ""}{taken(v)}
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {others.length > 0 && (
                            <optgroup label="Other vendors">
                              {others.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {v.name} · {v.cat}{taken(v)}
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </Select>
                      )}
                      <Input type="number" min={0} value={it.cost || ""} placeholder="Our cost ₹" aria-label={`Our cost for ${it.name}`} className="tabular" onChange={(e) => setLine(k, { cost: Number(e.target.value) })} />
                      {busy.length > 0 && <p className="rounded-lg bg-warn-soft px-3 py-2 text-[13px] text-warn sm:col-span-3">Already booked that day for {busy.map((x) => x.customer.name).join(", ")}. You can still assign them if they have enough people.</p>}
                    </section>
                  );
                })}
                <div className="card mt-2 p-4">
                  <Row label="Client total" value={total} />
                  <Row label="Agreed with vendors" value={-vendorCost} />
                  <Row label="Margin before expenses" value={total - vendorCost} strong />
                </div>
              </div>
            ) : (
              <p className="text-sm text-mute">Add services first, or skip this step.</p>
            )}
          </>
        )}

        {step === 4 && (
          <>
            <H sub="When the client pays, and what else we expect to spend.">Payment plan</H>
            <div className="grid grid-cols-1 gap-4">
              <section className="card p-4">
                <b className="mb-3 block text-sm font-semibold">Client payment plan · {rupees(total)}</b>
                <PlanEditor total={total} eventDate={d.date} value={d.schedule} onChange={(schedule) => set({ schedule })} />
              </section>
              <section className="card p-4">
                <b className="block text-sm font-semibold">Expected expenses</b>
                <p className="mb-3 text-xs text-mute">Transport, fuel, food, labour… Saved as estimates on the event; mark them paid when the money goes out.</p>
                <div className="grid grid-cols-1 gap-2">
                  {d.estimates.map((e, k) => (
                    <div key={k} className="grid grid-cols-[1fr_120px_40px] gap-2 sm:grid-cols-[1fr_170px_120px_40px]">
                      <Input value={e.title} placeholder="e.g. Tempo for decoration" aria-label="Expense" onChange={(ev) => set({ estimates: d.estimates.map((x, j) => (j === k ? { ...x, title: ev.target.value } : x)) })} />
                      <Select value={e.category} className="hidden sm:block" aria-label="Category" onChange={(ev) => set({ estimates: d.estimates.map((x, j) => (j === k ? { ...x, category: ev.target.value } : x)) })}>
                        {EXPENSE_CATEGORIES.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </Select>
                      <Input type="number" min={0} value={e.amount || ""} placeholder="₹" aria-label="Amount" className="tabular" onChange={(ev) => set({ estimates: d.estimates.map((x, j) => (j === k ? { ...x, amount: Number(ev.target.value) } : x)) })} />
                      <button type="button" aria-label="Remove" onClick={() => set({ estimates: d.estimates.filter((_, j) => j !== k) })} className="grid grid-cols-1 h-10 w-10 place-items-center rounded-lg text-mute hover:bg-bad-soft hover:text-bad">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-1.5">
                    {["Transportation", "Fuel", "Food", "Labour", "Decoration materials"].map((c) => (
                      <Chip key={c} onClick={() => set({ estimates: [...d.estimates, { title: "", category: c, amount: 0 }] })}>
                        + {c}
                      </Chip>
                    ))}
                  </div>
                </div>
              </section>
              <section className="card p-4">
                <Row label="Client total" value={total} />
                {tax > 0 && <Row label="Tax (paid to the government)" value={-tax} />}
                <Row label="Vendor costs" value={-vendorCost} />
                <Row label="Expected expenses" value={-estTotal} />
                <Row label={`Expected profit${total ? ` · ${Math.round((profit / total) * 1000) / 10}% margin` : ""}`} value={profit} strong />
              </section>
            </div>
          </>
        )}

        {step === 5 && (
          <>
            <H sub="Has the client agreed? Confirm to open their tracking link. If not, save it as a quote.">Confirm</H>
            <div className="card divide-y divide-line text-sm">
              {[
                ["Client", `${d.customer.name}${d.customer.phone ? ` · ${d.customer.phone}` : ""}${d.clientId ? " (existing)" : " (new)"}`],
                ["Event", [d.type, d.title].filter(Boolean).join(" · ") || "—"],
                ["Date", d.date ? `${fmtDate(d.date)}${d.startTime ? ` · ${d.startTime}${d.endTime ? `–${d.endTime}` : ""}` : ""}` : "Not set"],
                ["Guests", d.guests || "—"],
                ["Venue", [d.venue, d.address].filter(Boolean).join(", ") || (d.items.some((i) => i.hallId) ? "Hall booked as a service" : "—")],
                ...(fnNames.length ? [["Functions", fnNames.join(", ")]] : []),
              ].map(([l, v], i) => (
                <div key={i} className="flex justify-between gap-4 px-4 py-2.5">
                  <span className="text-soft">{l}</span>
                  <span className="text-right">{v}</span>
                </div>
              ))}
              {groups.map((g) => {
                const rows = d.items.filter((i) => i.fn === g && i.name.trim());
                if (!rows.length) return null;
                return (
                  <div key={g} className="px-4 py-2.5">
                    <div className="flex justify-between font-medium">
                      <span>{g === WHOLE ? (fnNames.length ? "Whole event" : "Services") : g}</span>
                      <span className="tabular">{rupees(rows.reduce((s, i) => s + lineTotal(i), 0))}</span>
                    </div>
                    {rows.map((i, k) => (
                      <div key={k} className="flex justify-between gap-4 pl-3 pt-1 text-soft">
                        <span>
                          {i.name}
                          {i.level && ` (${i.level})`}
                          {i.qty !== 1 && ` × ${i.qty}`}
                          {i.vendorId && <span className="text-mute"> · {i.vendorId === "self" ? "we do it" : db.vendors[i.vendorId]?.name}</span>}
                        </span>
                        <span className="tabular">{rupees(lineTotal(i))}</span>
                      </div>
                    ))}
                  </div>
                );
              })}
              <div className="px-4 py-2.5">
                {extrasTotal > 0 && <Row label="Additional charges" value={extrasTotal} />}
                {discount > 0 && <Row label="Discount" value={-discount} />}
                {tax > 0 && <Row label={`Tax ${d.taxPct}%`} value={tax} />}
                <Row label="Total for the client" value={total} strong />
                <Row label="Expected profit" value={profit} />
              </div>
              {d.schedule.length > 0 && (
                <div className="px-4 py-2.5">
                  {d.schedule.map((r, i) => (
                    <div key={i} className="flex justify-between gap-4 py-0.5 text-soft">
                      <span>
                        {r.label}
                        {r.due && ` · ${fmtShort(r.due)}`}
                      </span>
                      <span className="tabular">{rupees(r.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {picking && <CataloguePicker fn={picking} eventType={d.type} guests={guestsOf(picking)} lines={d.items} onChange={(items) => set({ items })} onClose={() => setPicking(null)} />}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:left-60">
        {step === 1 && total > 0 && (
          <p className="tabular mx-auto mb-2 flex max-w-3xl items-baseline justify-between text-sm" aria-live="polite">
            <span className="text-soft">Approximate total</span>
            <span><b className="text-lg font-semibold">{rupees(total)}</b> <span className="text-xs text-mute max-sm:hidden">({rupees(estimateRange(total)[0])} to {rupees(estimateRange(total)[1])})</span></span>
          </p>
        )}
        <div className="mx-auto flex max-w-3xl gap-2">
          {step > 0 && (
            <Button variant="line" size="lg" onClick={() => go(step - 1)}>
              Back
            </Button>
          )}
          <Button variant="line" size="lg" onClick={() => save(true)} disabled={saving || !d.customer.name.trim()}>
            {saving ? "Saving…" : "Save quote"}
          </Button>
          {step < 5 ? (
            <Button size="lg" className="flex-1" onClick={() => go(step + 1)}>
              Next<span className="max-sm:hidden">: {STEPS[step + 1].toLowerCase()}</span>
            </Button>
          ) : (
            <Button size="lg" className="flex-1" onClick={() => save(false)} disabled={saving}>
              {saving ? "Saving…" : "Confirm event"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className={cx("flex items-baseline justify-between gap-3 py-1 text-sm", strong && "border-t border-line pt-2 text-[15px] font-semibold")}>
      <span className={cx(!strong && "text-soft")}>{label}</span>
      <span className={cx("tabular", value < 0 && !strong && "text-soft", strong && value < 0 && "text-bad")}>{value < 0 ? `−${rupees(-value)}` : rupees(value)}</span>
    </div>
  );
}
