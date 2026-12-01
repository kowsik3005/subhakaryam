import { Plus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { holdKey, list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { SUGGEST_EVENTS } from "../../domain/constants";
import { fmtDate, fmtShort, rupees } from "../../domain/format";
import { subtotal } from "../../domain/money";
import { newId, newTrackToken, nextBookingCode } from "../../domain/planning";
import type { Booking, EventFunction, Instalment } from "../../domain/types";
import { Button, Chip, DataList, Field, Input, Option, cx } from "../../ui/kit";
import { useToast } from "../../ui/toast";
import { FunctionsEditor, HallPicker, PlanEditor } from "../event/editors";

type Line = { name: string; cat: string; qty: number; rate: number };
interface Draft {
  customer: { name: string; phone: string };
  type: string;
  date: string;
  guests: number;
  functions: EventFunction[];
  hallId: string;
  venue: string;
  items: Line[];
  discount: number;
  schedule: Instalment[];
}

const STEPS = ["Customer", "Event", "Venue", "Services", "Payment plan", "Review"];
const H = ({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) => (
  <div className="mb-5">
    <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">{children}</h1>
    {sub && <p className="mt-1 text-soft">{sub}</p>}
  </div>
);

export default function NewBooking() {
  const { db, put, me } = useStore();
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
    functions: [],
    hallId: "",
    venue: "",
    items: [],
    discount: 0,
    schedule: [],
  }));
  const [saving, setSaving] = useState(false);
  const sub = subtotal(d.items);
  const total = Math.max(0, sub - (d.discount || 0));
  const catalogue = useMemo(() => list(db, "catalogue"), [db]);
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));

  function validate(): string | null {
    if (step === 0 && !d.customer.name.trim()) return "Type the customer's name.";
    if (step === 1 && !d.type.trim()) return "Choose or type the function.";
    if (step === 4 && d.schedule.length && d.schedule.reduce((s, r) => s + r.amount, 0) !== total) return "The plan doesn't match the total yet.";
    return null;
  }

  async function next() {
    const err = validate();
    if (err) return toast(err, true);
    if (step < 5) return setStep(step + 1);
    setSaving(true);
    const id = newId();
    const b: Booking = {
      id,
      code: nextBookingCode(list(db, "bookings").map((x) => x.code)),
      status: "active",
      type: d.type.trim(),
      date: d.date,
      guests: d.guests || 0,
      hallId: d.hallId,
      venue: d.hallId ? "" : d.venue.trim(),
      customer: { name: d.customer.name.trim(), phone: d.customer.phone.trim() },
      functions: d.functions.filter((f) => f.name.trim()),
      items: d.items.filter((i) => i.name.trim()).map((i) => ({ ...i, cat: i.cat || "Other", desc: "", fn: "Whole event", vendorId: "", cost: 0, vstatus: "unassigned" })),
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
    if (await put("bookings", b, { quiet: true })) {
      if (b.hallId && b.date) await put("holds", { id: holdKey(b.hallId, b.date), hallId: b.hallId, date: b.date, state: "held", bookingId: id }, { quiet: true });
      if (enquiry) await put("enquiries", { ...enquiry, status: "converted" }, { quiet: true });
      toast("Booking created");
      nav(`/event/${id}`, { replace: true });
    }
    setSaving(false);
  }

  const addCatalogue = (ids: string[]) => {
    const add = ids
      .map((cid) => db.catalogue[cid])
      .filter((c) => c && !d.items.some((i) => i.name === c.name))
      .map((c) => ({ name: c.name, cat: c.cat, qty: /plate/i.test(c.name) && d.guests ? d.guests : 1, rate: c.rate }));
    set({ items: [...d.items, ...add] });
  };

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
        <span className="text-sm font-bold text-soft">
          {step + 1} of {STEPS.length}
        </span>
      </div>
      {step > 0 && d.customer.name && (
        <p className="mb-2 text-sm text-soft">
          {d.customer.name}
          {d.type && ` · ${d.type}`}
          {d.date && ` · ${fmtShort(d.date)}`}
          {!!d.guests && ` · ${d.guests} guests`}
        </p>
      )}
      {enquiry && step === 0 && <p className="mb-4 rounded-xl bg-info-soft px-3.5 py-2.5 text-sm font-semibold text-info">Starting from a website enquiry. Details are filled in for you.</p>}

      <div key={step} className="animate-in">
        {step === 0 && (
          <>
            <H>Who is the customer?</H>
            <div className="grid gap-4">
              <Field label="Name">
                <Input autoFocus value={d.customer.name} placeholder="e.g. Ravi Kumar garu" autoComplete="off" onChange={(e) => set({ customer: { ...d.customer, name: e.target.value } })} />
              </Field>
              <Field label="Phone (WhatsApp)">
                <Input inputMode="tel" value={d.customer.phone} placeholder="10-digit number" onChange={(e) => set({ customer: { ...d.customer, phone: e.target.value } })} />
              </Field>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <H>What are they celebrating?</H>
            <div className="grid gap-4">
              <div className="flex flex-wrap gap-2">
                {SUGGEST_EVENTS.slice(0, 8).map((e) => (
                  <Chip key={e} active={d.type === e} onClick={() => set({ type: e })}>
                    {e}
                  </Chip>
                ))}
              </div>
              <Field label="Or type any function name">
                <Input value={d.type} list="ev-list" onChange={(e) => set({ type: e.target.value })} />
              </Field>
              <DataList id="ev-list" options={SUGGEST_EVENTS} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="Date">
                  <Input type="date" value={d.date} onChange={(e) => set({ date: e.target.value })} />
                </Field>
                <Field label="Guests">
                  <Input type="number" min={0} value={d.guests || ""} onChange={(e) => set({ guests: Number(e.target.value) })} />
                </Field>
              </div>
              <div>
                <b className="text-sm">Programme (optional)</b>
                <p className="mb-2 text-xs text-mute">Add each part with its own name and time.</p>
                <FunctionsEditor value={d.functions} onChange={(functions) => set({ functions })} defaultDate={d.date} />
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <H sub={`Green halls are free on ${d.date ? fmtShort(d.date) : "the date"}.`}>Where is it?</H>
            <div className="grid gap-3">
              <HallPicker date={d.date} guests={d.guests} selected={d.hallId} exceptBooking="" onPick={(hallId) => set({ hallId, venue: "" })} />
              <Option selected={!d.hallId && !!d.venue} onClick={() => set({ hallId: "" })} title="Customer's own venue / other place" sub="Home, temple, garden…" />
              <Input placeholder="Address or place name" value={d.venue} onChange={(e) => set({ venue: e.target.value, hallId: "" })} />
              <Button
                variant="ghost"
                size="sm"
                className="justify-self-start"
                onClick={() => {
                  set({ hallId: "", venue: "" });
                  setStep(3);
                }}
              >
                Decide later
              </Button>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <H sub="Pick a package to fill in services, then change anything. Assign people later.">What will we provide?</H>
            <div className="grid gap-4">
              {db.settings.packages.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {db.settings.packages.map((p) => (
                    <Chip
                      key={p.name}
                      onClick={() => {
                        addCatalogue(p.items);
                        toast(`${p.name} added`);
                      }}
                    >
                      + {p.name}
                    </Chip>
                  ))}
                </div>
              )}
              {catalogue.length > 0 && (
                <details>
                  <summary className="cursor-pointer text-sm font-semibold text-soft">Add from your price list</summary>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {catalogue.map((c) => (
                      <Chip key={c.id} onClick={() => addCatalogue([c.id])}>
                        {c.name} <span className="font-normal text-mute">{rupees(c.rate)}</span>
                      </Chip>
                    ))}
                  </div>
                </details>
              )}
              <p className="text-xs text-mute">Each line: service name, quantity and price each (₹).</p>
              {d.items.map((i, k) => (
                <div key={k} className="grid grid-cols-[1fr_80px_110px_auto] gap-2">
                  <Input value={i.name} placeholder="Service name" aria-label="Service" onChange={(e) => set({ items: d.items.map((x, j) => (j === k ? { ...x, name: e.target.value } : x)) })} />
                  <Input type="number" min={0} step="any" value={i.qty} aria-label="Quantity" onChange={(e) => set({ items: d.items.map((x, j) => (j === k ? { ...x, qty: Number(e.target.value) } : x)) })} />
                  <Input type="number" min={0} value={i.rate || ""} placeholder="₹ each" aria-label="Price" onChange={(e) => set({ items: d.items.map((x, j) => (j === k ? { ...x, rate: Number(e.target.value) } : x)) })} />
                  <button type="button" aria-label="Remove" onClick={() => set({ items: d.items.filter((_, j) => j !== k) })} className="grid h-11 w-11 place-items-center rounded-xl text-mute hover:bg-bad-soft hover:text-bad">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
              <Button variant="line" size="sm" className="justify-self-start" onClick={() => set({ items: [...d.items, { name: "", cat: "Other", qty: 1, rate: 0 }] })}>
                <Plus /> Add your own service
              </Button>
              <div className="rounded-xl bg-ok-soft px-3.5 py-2.5 font-bold text-ok">Total {rupees(sub)}</div>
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
            <H sub="Next, on the event page you will assign people, send the agreement and share the tracking link.">Check and create</H>
            <div className="card divide-y divide-line p-1 text-sm">
              {[
                ["Customer", `${d.customer.name} ${d.customer.phone}`],
                ["Function", d.type],
                ["Date", fmtDate(d.date)],
                ["Guests", d.guests || "-"],
                ["Venue", db.halls[d.hallId]?.name || d.venue || "Decide later"],
                ...d.items.map((i) => [i.name, rupees(i.qty * i.rate)]),
                ...(d.discount ? [["Discount", `- ${rupees(d.discount)}`]] : []),
              ].map(([l, v], i) => (
                <div key={i} className="flex justify-between gap-4 px-3 py-2.5">
                  <span className="text-soft">{l}</span>
                  <span className="text-right">{v}</span>
                </div>
              ))}
              <div className="flex justify-between gap-4 px-3 py-3 text-base font-extrabold">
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
            {["Next: event", "Next: venue", "Next: services", "Next: payment plan", "Next: review", saving ? "Creating…" : "Create booking"][step]}
          </Button>
        </div>
      </div>
    </div>
  );
}
