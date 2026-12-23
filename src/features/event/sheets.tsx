import { FileText, MessageCircle, Plus, X } from "lucide-react";
import { useState } from "react";
import { useOps } from "../../data/ops";
import { bookingVendorLines, list, pending, received, venueName } from "../../data/selectors";
import { useStore } from "../../data/store";
import { DEF_CATS, MODES, PAYMENT_KINDS, PRIORITY_LABEL, SUGGEST_EVENTS, SUGGEST_FUNCS, VENDOR_STATUS } from "../../domain/constants";
import { amountWords, fmtDate, fmtShort, rupees, rupeesPlain, today, waLink } from "../../domain/format";
import { jobDates, placeOf, vendorBusyOn } from "../../domain/jobs";
import { bookingTotal, scheduleStatus, subtotal } from "../../domain/money";
import { itemDate, itemGuests, newId, rentNumber, standardRunsheet } from "../../domain/planning";
import type { Booking, EventFunction, LineItem, Payment, PaymentKind, PaymentMode, RunRow, Task, TaskPriority, VendorPayment, VendorStatus } from "../../domain/types";
import { trackingUrl } from "../../lib/env";
import { agreementPdf, receiptPdf } from "../../pdf/pdf";
import { Button, CategoryPicker, Chip, ConfirmButton, DataList, Field, Input, LinkButton, Option, Select, Sheet, Textarea, cx } from "../../ui/kit";
import { useToast } from "../../ui/toast";
import { useJobLink } from "../chat/JobLinkButton";
import { HallPicker, PlanEditor, VendorPicker } from "./editors";

type P = { b: Booking; open: boolean; onClose: () => void };

/** Sheet footer. Save and delete are hidden for roles that may not make this change (the database refuses it anyway). */
function Foot({ onClose, label, onSave, busy, extra, money }: { onClose: () => void; label: string; onSave: () => void; busy?: boolean; extra?: React.ReactNode; money?: boolean }) {
  const { canEdit, canMoney } = useStore();
  const allowed = money ? canMoney : canEdit;
  if (!allowed)
    return (
      <>
        <span className="flex-1 text-sm text-soft">{money ? "Only owners and managers can change money records." : "Your role can view but not change this."}</span>
        <Button variant="line" onClick={onClose}>
          Close
        </Button>
      </>
    );
  return (
    <>
      {extra}
      <Button variant="line" onClick={onClose}>
        Cancel
      </Button>
      <Button className="flex-1" onClick={onSave} disabled={busy}>
        {label}
      </Button>
    </>
  );
}

/* ---------------- Details ---------------- */
export function DetailsSheet({ b, open, onClose }: P) {
  const { db } = useStore();
  const ops = useOps();
  const toast = useToast();
  const [f, setF] = useState(() => ({
    ...b.customer,
    title: b.title,
    type: b.type,
    guests: b.guests,
    date: b.date,
    startTime: b.startTime,
    endTime: b.endTime,
    venue: b.venue,
    address: b.address,
    customerAddress: b.customer.address || "",
    internalNotes: b.internalNotes,
  }));
  const client = b.clientId ? db.clients[b.clientId] : undefined;
  const others = client ? Object.values(db.bookings).filter((x) => x.clientId === client.id && x.id !== b.id).length : 0;
  async function save() {
    if (!f.name.trim()) return toast("Type the client's name.", true);
    const x = ops.fresh(b);
    x.customer = { name: f.name.trim(), phone: f.phone.trim(), address: f.customerAddress.trim() };
    x.title = f.title.trim();
    x.type = f.type.trim();
    x.guests = Number(f.guests) || 0;
    x.venue = f.venue.trim();
    x.address = f.address.trim();
    x.startTime = f.startTime;
    x.endTime = f.endTime;
    x.internalNotes = f.internalNotes.trim();
    // Functions without their own date, and their halls, follow the main date; save() moves the holds.
    x.date = f.date;
    if (!x.clientId) {
      const c = await ops.ensureClient(x.customer.name, x.customer.phone, { address: x.customer.address || "" });
      if (c) x.clientId = c.id;
    }
    if (!(await ops.save(x))) return;
    // The client record is the source of truth for name and phone; keep it (and their other events) in step.
    const c = x.clientId ? db.clients[x.clientId] : undefined;
    if (c && (c.name !== x.customer.name || c.phone !== x.customer.phone || c.address !== (x.customer.address || ""))) await ops.saveClient({ ...c, name: x.customer.name, phone: x.customer.phone, address: x.customer.address || "" }, x.id);
    onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title="Event details" wide footer={<Foot onClose={onClose} label="Save" onSave={save} />}>
      <div className="grid grid-cols-1 gap-4">
        <p className="text-xs font-medium uppercase tracking-wide text-mute">Client</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Client name">
            <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Phone (WhatsApp)">
            <Input inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </Field>
        </div>
        <Field label="Client address">
          <Input value={f.customerAddress} onChange={(e) => setF({ ...f, customerAddress: e.target.value })} />
        </Field>
        {others > 0 && <p className="-mt-2 text-xs text-mute">Changes to the client also update their {others} other event{others > 1 ? "s" : ""}.</p>}
        <p className="pt-2 text-xs font-medium uppercase tracking-wide text-mute">Event</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Event type" hint="e.g. Wedding, Birthday party">
            <Input list="ev-suggest" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} />
          </Field>
          <Field label="Event name (optional)" hint="e.g. Rahul's 5th birthday">
            <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Main date" className="col-span-2 sm:col-span-1">
            <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </Field>
          <Field label="Starts">
            <Input type="time" value={f.startTime} onChange={(e) => setF({ ...f, startTime: e.target.value })} />
          </Field>
          <Field label="Ends">
            <Input type="time" value={f.endTime} onChange={(e) => setF({ ...f, endTime: e.target.value })} />
          </Field>
          <Field label="Guests">
            <Input type="number" min={0} value={f.guests || ""} onChange={(e) => setF({ ...f, guests: Number(e.target.value) })} />
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Venue name" hint="If not one of our halls: home, temple, garden…">
            <Input value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })} placeholder="e.g. Client's home" />
          </Field>
          <Field label="Venue address">
            <Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
          </Field>
        </div>
        <Field label="Internal notes" hint="Only your team sees this">
          <Textarea className="min-h-16" value={f.internalNotes} onChange={(e) => setF({ ...f, internalNotes: e.target.value })} />
        </Field>
        <DataList id="ev-suggest" options={SUGGEST_EVENTS} />
      </div>
    </Sheet>
  );
}

/* ---------------- One function (Haldi, Mehendi, Reception…) ---------------- */
export function FunctionSheet({ b, index, open, onClose }: P & { index: number }) {
  const ops = useOps();
  const toast = useToast();
  const isNew = index < 0 || !b.functions[index];
  const orig = isNew ? undefined : b.functions[index];
  const [f, setF] = useState<EventFunction>(() => (orig ? { ...orig } : { name: "", date: b.date, time: "", guests: 0 }));
  const services = orig ? b.items.filter((i) => i.fn === orig.name).length : 0;
  async function save() {
    const name = f.name.trim();
    if (!name) return toast("Type the function name.", true);
    if (name === "Whole event" || b.functions.some((x, j) => j !== index && x.name.toLowerCase() === name.toLowerCase())) return toast("Another function already has that name.", true);
    const x = ops.fresh(b);
    const next = { ...f, name, guests: Number(f.guests) || 0 };
    if (isNew) x.functions.push(next);
    else {
      x.functions[index] = next;
      if (orig && orig.name !== name) x.items.forEach((i) => i.fn === orig.name && (i.fn = name));
    }
    x.functions.sort((p, q) => `${p.date || x.date} ${p.time}`.localeCompare(`${q.date || x.date} ${q.time}`));
    if (await ops.save(x)) onClose();
  }
  async function removeFn() {
    const x = ops.fresh(b);
    x.functions.splice(index, 1);
    x.items = x.items.filter((i) => i.fn !== orig?.name);
    if (await ops.save(x)) onClose();
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isNew ? "Add a function" : `Edit ${orig?.name}`}
      sub="Each function has its own date, time, guests and services."
      footer={
        <Foot
          onClose={onClose}
          label={isNew ? "Add function" : "Save"}
          onSave={save}
          extra={!isNew && <ConfirmButton label="Delete" confirmLabel={services ? `Delete with ${services} service${services > 1 ? "s" : ""}` : "Tap to delete"} onConfirm={removeFn} size="md" />}
        />
      }
    >
      <div className="grid grid-cols-1 gap-4">
        {isNew && (
          <div className="flex flex-wrap gap-2">
            {SUGGEST_FUNCS.filter((n) => !b.functions.some((x) => x.name === n)).map((n) => (
              <Chip key={n} active={f.name === n} onClick={() => setF({ ...f, name: n })}>
                {n}
              </Chip>
            ))}
          </div>
        )}
        <Field label="Function name (type any)">
          <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Haldi" />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Date">
            <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </Field>
          <Field label="Time">
            <Input type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} />
          </Field>
          <Field label="Guests">
            <Input type="number" min={0} value={f.guests || ""} placeholder={String(b.guests || "")} onChange={(e) => setF({ ...f, guests: Number(e.target.value) })} />
          </Field>
        </div>
        {!isNew && orig && orig.date !== f.date && b.items.some((i) => i.fn === orig.name && i.cat === "Hall" && i.hallId) && (
          <p className="rounded-lg bg-info-soft px-3.5 py-2.5 text-sm font-semibold text-info">The hall for this function moves to the new date if it is free.</p>
        )}
      </div>
    </Sheet>
  );
}

/* ---------------- Service line (vendor service or hall) ---------------- */
const BLANK: LineItem = { cat: "", name: "", desc: "", qty: 1, rate: 0, fn: "Whole event", vendorId: "", cost: 0, vstatus: "unassigned" };
const HALL_STATUS: [VendorStatus, string][] = [
  ["asked", "Held · waiting for the hall manager"],
  ["confirmed", "Confirmed by the hall"],
  ["advance", "Advance paid to the hall"],
  ["done", "Event done"],
];

export function ServiceSheet({ b, index, fn, template, insertAt, open, onClose }: P & { index: number; fn?: string; template?: Partial<LineItem>; insertAt?: number }) {
  const { db, me } = useStore();
  const ops = useOps();
  const toast = useToast();
  const isNew = index < 0 || !b.items[index];
  const [i, setI] = useState<LineItem>(() => (isNew ? { ...BLANK, fn: fn || "Whole event", ...template } : structuredClone(b.items[index])));
  const [warned, setWarned] = useState("");
  const cats = [...new Set([...DEF_CATS, ...list(db, "vendors").map((v) => v.cat), ...list(db, "catalogue").map((c) => c.cat)])].filter(Boolean);
  const isHall = i.cat === "Hall";
  const vendor = !isHall && i.vendorId && i.vendorId !== "self" ? db.vendors[i.vendorId] : undefined;
  const hall = isHall && i.hallId ? db.halls[i.hallId] : undefined;
  const date = itemDate(b, i);
  const guests = itemGuests(b, i);
  const lineT = (i.qty || 0) * (i.rate || 0);
  const leads = [...new Set([me, ...list(db, "bookings").flatMap((x) => [...x.items.map((l) => l.lead || ""), ...x.tasks.map((t) => t.assignee || "")])].filter(Boolean))].sort();

  function pickVendor(id: string) {
    const v = db.vendors[id];
    if (date && id !== i.vendorId && warned !== id && vendorBusyOn(db, id, jobDates(b, i), b.id).length) {
      setWarned(id);
      return toast("This vendor is busy that day. Tap again to assign anyway.", true);
    }
    setI((p) => ({
      ...p,
      vendorId: id,
      vstatus: p.vstatus === "unassigned" || p.vstatus === "self" ? "asked" : p.vstatus,
      cost: p.cost || (v?.rate ? v.rate * (v.unit === "plate" || v.unit === "person" ? p.qty || 1 : 1) : 0),
    }));
  }
  function pickHall(id: string) {
    const h = db.halls[id];
    setI((p) => ({
      ...p,
      hallId: id,
      vendorId: "",
      name: !p.name.trim() || p.name.startsWith("Hall") ? `Hall: ${h?.name || ""}` : p.name,
      vstatus: p.hallId === id ? p.vstatus : "asked",
      qty: p.qty || 1,
      rate: p.rate || rentNumber(h?.rent || ""),
    }));
  }
  function setCategory(cat: string) {
    setI((p) => (cat === "Hall" ? { ...p, cat, vendorId: "", vstatus: p.hallId ? p.vstatus : "unassigned", name: p.name || "Hall" } : { ...p, cat, hallId: undefined }));
  }

  function commit(): Booking | null {
    if (!i.name.trim()) {
      toast("Type the service name.", true);
      return null;
    }
    const x = ops.fresh(b);
    const it: LineItem = { ...i, name: i.name.trim(), cat: i.cat.trim() || "Other", desc: i.desc.trim(), lead: (i.lead || "").trim(), qty: Number(i.qty) || 0, rate: Number(i.rate) || 0, cost: Number(i.cost) || 0 };
    if (it.cat === "Hall") {
      it.vendorId = "";
      if (!it.hallId) it.vstatus = "unassigned";
      else if (it.vstatus === "unassigned" || it.vstatus === "self") it.vstatus = "asked";
    } else {
      delete it.hallId;
      if (it.vendorId === "self") it.vstatus = "self";
      else if (!it.vendorId) it.vstatus = "unassigned";
    }
    if (isNew && insertAt != null) x.items.splice(insertAt, 0, it);
    else if (isNew) x.items.push(it);
    else x.items[index] = it;
    return x;
  }
  async function save() {
    const x = commit();
    if (!x) return;
    if (await ops.save(x)) {
      onClose();
      const prev = isNew ? undefined : b.items[index];
      if (isHall && i.hallId && i.hallId !== prev?.hallId) ops.note(b.id, `${hall?.name} booked for ${i.fn === "Whole event" ? b.type || "the event" : i.fn} on ${fmtDate(date)}`);
      else if (!isHall && i.vendorId && i.vendorId !== "self" && i.vendorId !== prev?.vendorId) ops.note(b.id, `${i.name}: assigned to ${vendor?.name}`);
    }
  }
  async function removeLine() {
    const x = ops.fresh(b);
    x.items.splice(index, 1);
    if (await ops.save(x)) onClose();
  }

  const fnInfo = b.functions.find((f) => f.name === i.fn);
  const forWhat = i.fn === "Whole event" ? b.type || "event" : `${i.fn} (${b.type || "event"})`;
  const job = useJobLink(b, vendor ? i.vendorId : "");
  const waTarget = hall ? { phone: hall.phone, name: hall.contact || hall.name } : vendor ? { phone: vendor.phone, name: vendor.name } : undefined;
  const waText = hall
    ? `Namaskaram ${hall.contact || ""} garu. ${db.settings.name} would like to book ${hall.name} for ${forWhat}.\nDate: ${fmtDate(date)}${fnInfo?.time ? ` at ${fnInfo.time}` : ""}\nGuests: about ${guests || "-"}\nPlease confirm the date and rent.`
    : vendor
      ? `Namaskaram ${vendor.name} garu. Booking from ${db.settings.name}:\n${i.name} for ${forWhat}\nDate: ${fmtDate(date)}${fnInfo?.time ? ` at ${fnInfo.time}` : ""}\nVenue: ${placeOf(db, b, i.fn) || "to be confirmed"}${i.arrive ? `\nPlease arrive by: ${i.arrive}` : ""}${i.lead ? `\nOur person there: ${i.lead}` : ""}\nAmount: ${rupees(i.cost)}\n${job.on ? `Please confirm here: ${job.url}` : "Please confirm."}`
      : "";

  return (
    <Sheet
      open={open}
      onClose={onClose}
      wide
      title={isNew ? `Add a service${i.fn !== "Whole event" ? ` to ${i.fn}` : ""}` : i.name || "Service"}
      sub={`${b.customer?.name || ""} · ${date ? fmtShort(date) : "date not set"}${guests ? ` · ${guests} guests` : ""}`}
      footer={<Foot onClose={onClose} label={isNew ? "Add service" : "Save"} onSave={save} extra={!isNew && <ConfirmButton label="Remove" confirmLabel="Tap to remove" onConfirm={removeLine} size="md" />} />}
    >
      <div className="grid grid-cols-1 gap-4">
        {isNew && (
          <div className="flex flex-wrap gap-2">
            <Chip active={isHall} onClick={() => setCategory("Hall")}>
              Hall
            </Chip>
            {list(db, "catalogue").map((c) => (
              <Chip key={c.id} onClick={() => setI((p) => ({ ...p, name: c.name, cat: c.cat, rate: c.rate, hallId: c.cat === "Hall" ? p.hallId : undefined, qty: /plate|person/i.test(c.name) && guests ? guests : p.qty }))}>
                {c.name}
              </Chip>
            ))}
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="For function">
            <Select value={i.fn} onChange={(e) => setI({ ...i, fn: e.target.value })}>
              {["Whole event", ...b.functions.map((f) => f.name)].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </Select>
          </Field>
          <Field label="Category">
            <CategoryPicker value={i.cat} options={cats} onChange={setCategory} />
          </Field>
        </div>
        <Field label="Service name (type anything)">
          <Input value={i.name} list="svc-suggest" onChange={(e) => setI({ ...i, name: e.target.value })} />
        </Field>
        <Field label="Details for the customer" hint="Shown to the customer on their tracking page and in the agreement">
          <Input value={i.desc} placeholder={isHall ? "Hours, AC, dining hall, rooms…" : "Size, hours, items, colours…"} onChange={(e) => setI({ ...i, desc: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Quantity" hint={guests ? `${guests} guests at this function` : undefined}>
            <Input type="number" min={0} step="any" value={i.qty} onChange={(e) => setI({ ...i, qty: Number(e.target.value), autoQty: false })} />
          </Field>
          <Field label="Customer price per unit (₹)">
            <Input type="number" min={0} value={i.rate || ""} onChange={(e) => setI({ ...i, rate: Number(e.target.value) })} />
          </Field>
        </div>
        <div className="rounded-lg bg-ok-soft px-3.5 py-2.5 text-sm font-semibold text-ok">
          Customer pays {rupees(lineT)}
          {i.cost > 0 && ` · you pay ${rupees(i.cost)} · margin ${rupees(lineT - i.cost)}`}
        </div>

        {isHall ? (
          <>
            <h3 className="mt-2 text-base font-semibold">Which hall?</h3>
            <p className="-mt-2 text-sm text-soft">
              {date ? `Free halls on ${fmtShort(date)} are marked green. Choosing one books it for ${b.customer?.name || "this customer"}; no other event can take it.` : "Set the date for this function first to see which halls are free."}
            </p>
            <HallPicker date={date} guests={guests} selected={i.hallId || ""} exceptBooking={b.id} onPick={pickHall} />
            {i.hallId && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="We pay the hall (₹)">
                  <Input type="number" min={0} value={i.cost || ""} onChange={(e) => setI({ ...i, cost: Number(e.target.value) })} />
                </Field>
                <Field label="Hall status">
                  <Select value={i.vstatus} onChange={(e) => setI({ ...i, vstatus: e.target.value as VendorStatus })}>
                    {HALL_STATUS.map(([k, l]) => (
                      <option key={k} value={k}>
                        {l}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Button variant="ghost" size="sm" className="col-span-2 justify-self-start" onClick={() => setI({ ...i, hallId: undefined, vstatus: "unassigned", cost: 0 })}>
                  <X /> Release this hall
                </Button>
              </div>
            )}
          </>
        ) : (
          <>
            <h3 className="mt-2 text-base font-semibold">Who will do it?</h3>
            <VendorPicker b={b} date={date} dates={jobDates(b, i)} cat={i.cat} svc={i.svc} selected={i.vendorId} index={index} onPick={pickVendor} />
            <Option selected={i.vendorId === "self"} onClick={() => setI((p) => ({ ...p, vendorId: "self", vstatus: "self" }))} title="We do it ourselves" sub="No outside vendor" />
            {i.vendorId === "self" && (
              <Field label="Our own cost, if any (₹)" hint="Transport, delivery, fuel, materials — leave 0 if it's just your own time">
                <Input type="number" min={0} value={i.cost || ""} onChange={(e) => setI({ ...i, cost: Number(e.target.value) })} />
              </Field>
            )}
            {i.vendorId && i.vendorId !== "self" && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="We pay vendor (₹)">
                  <Input type="number" min={0} value={i.cost || ""} onChange={(e) => setI({ ...i, cost: Number(e.target.value) })} />
                </Field>
                <Field label="Vendor status">
                  <Select value={i.vstatus} onChange={(e) => setI({ ...i, vstatus: e.target.value as VendorStatus })}>
                    {(Object.keys(VENDOR_STATUS) as VendorStatus[])
                      .filter((k) => k !== "self" && k !== "unassigned")
                      .map((k) => (
                        <option key={k} value={k}>
                          {VENDOR_STATUS[k].label}
                        </option>
                      ))}
                  </Select>
                </Field>
                <Button variant="ghost" size="sm" className="col-span-2 justify-self-start" onClick={() => setI({ ...i, vendorId: "", vstatus: "unassigned", cost: 0 })}>
                  <X /> Unassign
                </Button>
              </div>
            )}
          </>
        )}
        <div className="grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-3">
          <Field label="Arrive by">
            <Input type="time" value={i.arrive || ""} onChange={(e) => setI({ ...i, arrive: e.target.value })} />
          </Field>
          <Field label="Our person in charge">
            <Input value={i.lead || ""} list="lead-people" placeholder="Name" onChange={(e) => setI({ ...i, lead: e.target.value })} />
            <DataList id="lead-people" options={leads} />
          </Field>
          {(vendor || hall) && (
            <Field label={hall ? "Pay the hall by" : "Pay the vendor by"} hint="Empty means the event date">
              <Input type="date" value={i.payBy || ""} onChange={(e) => setI({ ...i, payBy: e.target.value })} />
            </Field>
          )}
        </div>
        {waTarget?.phone && (
          <LinkButton
            variant="success"
            wide
            target="_blank"
            rel="noopener"
            href={waLink(waTarget.phone, waText)}
            onClick={async () => {
              const x = commit();
              if (x && (await ops.save(x, true))) await job.save();
            }}
          >
            <MessageCircle /> Save and send details to {waTarget.name}
          </LinkButton>
        )}
        <DataList id="svc-suggest" options={list(db, "catalogue").map((c) => c.name)} />
      </div>
    </Sheet>
  );
}

/* ---------------- Payment plan ---------------- */
export function PlanSheet({ b, open, onClose }: P) {
  const ops = useOps();
  const [discount, setDiscount] = useState(b.discount);
  const [rows, setRows] = useState(b.schedule);
  const total = Math.max(0, subtotal(b.items) - (Number(discount) || 0));
  async function save() {
    const x = ops.fresh(b);
    x.discount = Number(discount) || 0;
    x.schedule = rows.filter((r) => r.amount > 0);
    if (await ops.save(x)) onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} wide title="Payment plan" sub={`Services ${rupees(subtotal(b.items))}`} footer={<Foot onClose={onClose} label="Save plan" onSave={save} />}>
      <div className="grid grid-cols-1 gap-4">
        <Field label="Discount (₹)">
          <Input type="number" min={0} value={discount || ""} onChange={(e) => setDiscount(Number(e.target.value))} />
        </Field>
        <PlanEditor total={total} eventDate={b.date} value={rows} onChange={setRows} />
      </div>
    </Sheet>
  );
}

/* ---------------- Customer payment ---------------- */
export function PaySheet({ b, payment, refund: asRefund, open, onClose }: P & { payment?: Payment; refund?: boolean }) {
  const { db } = useStore();
  const ops = useOps();
  const toast = useToast();
  const isEdit = !!payment;
  const got = received(db, b.id);
  const next = scheduleStatus(b.schedule, got).find((r) => r.st !== "paid");
  const owed = pending(db, b);
  // Minted once per opening of the form, so a double tap can't record the payment twice.
  const [id] = useState(newId);
  const guessKind = (amount: number): PaymentKind => (got <= 0 ? (amount >= owed && owed > 0 ? "final" : "advance") : amount >= owed ? "final" : "part");
  const [f, setF] = useState(() => {
    if (payment) return { amount: payment.amount, date: payment.date, mode: payment.mode, kind: payment.kind || "part", ref: payment.ref, note: payment.note };
    if (asRefund) return { amount: 0, date: today(), mode: "UPI" as PaymentMode, kind: "refund" as PaymentKind, ref: "", note: "" };
    const amount = next ? next.amt - next.got : owed;
    return { amount, date: today(), mode: "UPI" as PaymentMode, kind: guessKind(amount), ref: "", note: next?.label || "" };
  });
  const [kindTouched, setKindTouched] = useState(isEdit);
  const [busy, setBusy] = useState(false);
  const refund = f.kind === "refund";
  async function save() {
    if (!(f.amount > 0)) return toast("Enter the amount.", true);
    if (refund && f.amount > got + (isEdit ? payment.amount : 0)) return toast(`A refund can't be more than the ${rupees(got)} received.`, true);
    setBusy(true);
    const fields = { amount: f.amount, date: f.date || today(), mode: f.mode, kind: f.kind, ref: f.ref.trim(), note: f.note.trim() };
    if (isEdit) {
      const ok = await ops.editPayment(payment, fields);
      setBusy(false);
      if (ok) onClose();
      return;
    }
    const p = await ops.recordPayment(b, fields, id);
    setBusy(false);
    if (p) {
      onClose();
      if (p.kind !== "refund")
        receiptPdf({ ...db, payments: { ...db.payments, [p.id]: p } }, p).catch(() => toast("Receipt PDF could not be made", true));
    }
  }
  async function removePayment() {
    if (!payment) return;
    if (await ops.deletePayment(payment)) onClose();
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit receipt ${payment.receiptNo}` : refund ? "Refund to the client" : "Client paid us"}
      sub={`${b.customer?.name} · received ${rupees(got)} · still to receive ${rupees(owed)}`}
      footer={<Foot money onClose={onClose} label={isEdit ? "Save changes" : refund ? "Save refund" : "Save and make receipt"} onSave={save} busy={busy} extra={isEdit && <ConfirmButton label="Delete" confirmLabel="Tap to delete" onConfirm={removePayment} size="md" />} />}
    >
      <div className="grid grid-cols-1 gap-4">
        <Field label="Amount (₹)" hint={amountWords(f.amount)}>
          <Input
            type="number"
            min={1}
            inputMode="decimal"
            autoFocus={!isEdit}
            value={f.amount || ""}
            onChange={(e) => {
              const amount = Number(e.target.value);
              setF({ ...f, amount, kind: kindTouched || f.kind === "refund" ? f.kind : guessKind(amount) });
            }}
            className="tabular !min-h-14 text-2xl font-semibold"
          />
        </Field>
        <Field group label="Payment type">
          <div className="flex flex-wrap gap-2">
            {PAYMENT_KINDS.map((k) => (
              <Chip
                key={k.value}
                active={f.kind === k.value}
                onClick={() => {
                  setKindTouched(true);
                  setF({ ...f, kind: k.value });
                }}
              >
                {k.label}
              </Chip>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </Field>
          <Field label="Mode">
            <Select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value as PaymentMode })}>
              {MODES.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="UPI / reference no. (optional)">
          <Input value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} />
        </Field>
        <Field label="Note (optional)">
          <Input value={f.note} placeholder={refund ? "Why we refunded" : "e.g. Advance for decoration"} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </Field>
        {isEdit && <p className="text-xs text-mute">Changing the amount here does not reprint the original receipt PDF.</p>}
      </div>
    </Sheet>
  );
}

/* ---------------- Vendor payment ---------------- */
const VENDOR_PAY_LABELS = ["Advance", "Second instalment", "Final", "Full payment"];

export function PayVendorSheet({ b, payment, payeeId, open, onClose }: P & { payment?: VendorPayment; payeeId?: string }) {
  const { db } = useStore();
  const ops = useOps();
  const isEdit = !!payment;
  const lines = bookingVendorLines(db, b);
  const due = (vid: string) => {
    const l = lines.find((x) => x.vid === vid);
    return l ? Math.max(0, l.cost - l.paid) : 0;
  };
  const payeeName = (l: (typeof lines)[number]) => (l.kind === "hall" ? `${db.halls[l.vid]?.name || "Hall"} (hall)` : db.vendors[l.vid]?.name || "Vendor");
  const [f, setF] = useState(() => {
    if (payment) return { vendorId: payment.hallId || payment.vendorId, amount: payment.amount, date: payment.date, mode: payment.mode, kind: payment.kind || "part", ref: payment.ref, note: payment.note };
    const first = lines.find((l) => l.vid === payeeId) || lines.find((l) => l.cost - l.paid > 0) || lines[0];
    return { vendorId: first?.vid || "", amount: first ? due(first.vid) : 0, date: today(), mode: "UPI" as PaymentMode, kind: (first && first.paid > 0 ? "final" : "advance") as PaymentKind, ref: "", note: "" };
  });
  const [id] = useState(newId);
  const [busy, setBusy] = useState(false);
  const got = received(db, b.id);
  const cost = lines.reduce((s, l) => s + l.cost, 0);
  async function save() {
    if (!(f.amount > 0) || !f.vendorId) return;
    const hall = lines.find((l) => l.vid === f.vendorId)?.kind === "hall";
    const fields = { vendorId: hall ? "" : f.vendorId, hallId: hall ? f.vendorId : undefined, amount: f.amount, date: f.date, mode: f.mode, kind: f.kind, ref: f.ref.trim(), note: f.note.trim() };
    setBusy(true);
    const ok = isEdit ? await ops.editVendorPayment(payment, fields) : await ops.payVendor(b, fields, id);
    setBusy(false);
    if (ok) onClose();
  }
  async function removePayment() {
    if (!payment) return;
    if (await ops.deleteVendorPayment(payment)) onClose();
  }
  if (!isEdit && !lines.length)
    return (
      <Sheet open={open} onClose={onClose} title="Pay a vendor">
        <p className="pb-4 text-sm text-soft">No vendor or hall is assigned on this event yet. Assign one to a service first (Services tab), then record what you pay them. For costs like transport or fuel, add an expense instead.</p>
      </Sheet>
    );
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isEdit ? "Edit vendor/hall payment" : "We paid a vendor or hall"}
      footer={<Foot money onClose={onClose} label={isEdit ? "Save changes" : "Save"} onSave={save} busy={busy} extra={isEdit && <ConfirmButton label="Delete" confirmLabel="Tap to delete" onConfirm={removePayment} size="md" />} />}
    >
      <div className="grid grid-cols-1 gap-4">
        <Field label="Paid to">
          <Select value={f.vendorId} disabled={isEdit} onChange={(e) => {
              const l = lines.find((x) => x.vid === e.target.value);
              setF({ ...f, vendorId: e.target.value, amount: due(e.target.value), kind: l && l.paid > 0 ? "final" : "advance" });
            }}>
            {lines.map((l) => (
              <option key={l.vid} value={l.vid}>
                {payeeName(l)} · due {rupees(Math.max(0, l.cost - l.paid))}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Amount (₹)" hint={amountWords(f.amount)}>
          <Input type="number" min={1} inputMode="decimal" value={f.amount || ""} onChange={(e) => setF({ ...f, amount: Number(e.target.value) })} className="tabular text-lg font-semibold" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </Field>
          <Field label="Mode">
            <Select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value as PaymentMode })}>
              {MODES.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field group label="Payment type">
          <div className="flex flex-wrap gap-2">
            {PAYMENT_KINDS.map((k) => (
              <Chip key={k.value} active={f.kind === k.value} onClick={() => setF({ ...f, kind: k.value })}>
                {k.value === "refund" ? "Vendor refunded us" : k.label}
              </Chip>
            ))}
          </div>
        </Field>
        <Field label="Note (optional)">
          <Input value={f.note} list="vpay-note" placeholder="e.g. Extra transport for blouses" onChange={(e) => setF({ ...f, note: e.target.value })} />
          <DataList id="vpay-note" options={VENDOR_PAY_LABELS} />
        </Field>
        <Field label="Reference (optional)">
          <Input value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} />
        </Field>
        {got < cost && <p className="rounded-lg bg-warn-soft px-3.5 py-2.5 text-sm text-warn">Received from the customer so far: {rupees(got)}. Try not to pay vendors more than you have received.</p>}
      </div>
    </Sheet>
  );
}

/* ---------------- Agreement ---------------- */
export function AgreementSheet({ b, open, onClose }: P) {
  const { db } = useStore();
  const ops = useOps();
  const toast = useToast();
  const T = bookingTotal(b);
  const [extra, setExtra] = useState(b.extraTerms);
  const [signed, setSigned] = useState(b.agreement?.signedAt || "");
  const link = trackingUrl(b.trackToken);
  const planSum = b.schedule.reduce((s, r) => s + r.amount, 0);
  const c = b.customer;
  const summary = [
    `Namaskaram ${c.name || ""} garu,`,
    "",
    `Thank you for choosing ${db.settings.name}. Summary of agreement ${b.code}:`,
    "",
    `${b.type} on ${fmtDate(b.date)}`,
    `Venue: ${venueName(db, b) || "To be confirmed"}`,
    "",
    "Services:",
    ...b.items.map((i) => `- ${i.name}${Number(i.qty) !== 1 ? ` x${i.qty}` : ""}: ${rupeesPlain(i.qty * i.rate)}`),
    ...(b.discount ? [`Discount: - ${rupeesPlain(b.discount)}`] : []),
    `Total: ${rupeesPlain(T)}`,
    "",
    "Payment plan:",
    ...b.schedule.map((r) => `- ${r.label}: ${rupeesPlain(r.amount)}${r.due ? ` by ${fmtDate(r.due)}` : ""}`),
    "",
    `The full agreement PDF is attached. Please reply "Agreed" to confirm.`,
    ...(link ? ["", `Follow your event here: ${link}`] : []),
  ].join("\n");
  async function save() {
    if (await ops.markAgreementSigned(b, signed, extra)) onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title="Agreement" sub={`${c.name} · ${rupees(T)}`} footer={<Foot onClose={onClose} label="Save" onSave={save} />}>
      <div className="grid grid-cols-1 gap-4">
        {!b.items.length && <p className="rounded-lg bg-warn-soft px-3.5 py-2.5 text-sm font-semibold text-warn">Add services first.</p>}
        {planSum !== T && <p className="rounded-lg bg-warn-soft px-3.5 py-2.5 text-sm font-semibold text-warn">The payment plan does not match the total. Fix it under Money › Edit plan.</p>}
        <Field label="Special terms for this customer (optional)">
          <Textarea value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="e.g. Customer arranges the priest. Decoration as per photo shared on 2 Dec." />
        </Field>
        <Button
          disabled={!T}
          onClick={async () => {
            const x = { ...ops.fresh(b), extraTerms: extra };
            await ops.save(x, true);
            agreementPdf(db, x).catch(() => toast("PDF could not be made", true));
          }}
        >
          <FileText /> Download agreement PDF
        </Button>
        <LinkButton variant="success" target="_blank" rel="noopener" href={waLink(c.phone, summary)}>
          <MessageCircle /> Send summary on WhatsApp
        </LinkButton>
        <p className="text-xs text-mute">Attach the PDF in the same WhatsApp chat. Ask the customer to reply "Agreed", or sign a printed copy.</p>
        <div className="grid grid-cols-2 items-end gap-3">
          <Button variant="line" onClick={() => ops.markAgreementSent(b, extra).then(onClose)}>
            {b.agreement?.sentAt ? "Sent again today" : "Mark as sent"}
          </Button>
          <Field label="Signed / agreed on">
            <Input type="date" value={signed} onChange={(e) => setSigned(e.target.value)} />
          </Field>
        </div>
      </div>
    </Sheet>
  );
}

/* ---------------- Checklist item ---------------- */
export function TaskSheet({ b, index = -1, open, onClose }: P & { index?: number }) {
  const { db, me } = useStore();
  const ops = useOps();
  const toast = useToast();
  const prev = index >= 0 ? b.tasks[index] : undefined;
  const [f, setF] = useState<Task>(() => (prev ? { priority: "normal", assignee: "", notes: "", ...prev } : { title: "", due: today(), done: false, customer: false, assignee: "", priority: "normal", notes: "" }));
  const people = [...new Set([me, ...Object.values(db.bookings).flatMap((x) => x.tasks.map((t) => t.assignee || "")), ...Object.values(db.vendors).map((v) => v.name)].filter(Boolean))];
  async function save() {
    if (!f.title.trim()) return toast("Write what needs to be done.", true);
    const t: Task = { ...f, title: f.title.trim(), assignee: (f.assignee || "").trim(), notes: (f.notes || "").trim() };
    const ok = await ops.update(b, (x) => {
      if (index >= 0 && x.tasks[index]) x.tasks[index] = t;
      else x.tasks.push(t);
    }, true);
    if (ok) {
      toast(index >= 0 ? "Task updated" : "Task added");
      onClose();
    }
  }
  async function remove() {
    if (await ops.update(b, (x) => void x.tasks.splice(index, 1), true)) {
      toast("Task removed");
      onClose();
    }
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={prev ? "Edit task" : "Add task"}
      footer={<Foot onClose={onClose} label={prev ? "Save" : "Add task"} onSave={save} extra={prev && <ConfirmButton label="Delete" confirmLabel="Tap to delete" onConfirm={remove} size="md" />} />}
    >
      <div className="grid grid-cols-1 gap-4">
        <Field label="What needs to be done">
          <Input value={f.title} placeholder="e.g. Book transport for groom's family" onChange={(e) => setF({ ...f, title: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Due date">
            <Input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} />
          </Field>
          <Field label="Assigned to">
            <Input value={f.assignee} list="task-people" placeholder="Name" onChange={(e) => setF({ ...f, assignee: e.target.value })} />
            <DataList id="task-people" options={people} />
          </Field>
        </div>
        <Field group label="Priority">
          <div className="flex gap-2">
            {(["high", "normal", "low"] as TaskPriority[]).map((p) => (
              <Chip key={p} active={(f.priority || "normal") === p} onClick={() => setF({ ...f, priority: p })}>
                {PRIORITY_LABEL[p]}
              </Chip>
            ))}
          </div>
        </Field>
        <Field label="Notes (optional)">
          <Textarea className="min-h-16" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
        </Field>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--ok))]" checked={f.done} onChange={(e) => setF({ ...f, done: e.target.checked, doneBy: e.target.checked ? me : undefined })} />
          Done
        </label>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--ink))]" checked={f.customer} onChange={(e) => setF({ ...f, customer: e.target.checked })} />
          Show on the customer's tracking page
        </label>
      </div>
    </Sheet>
  );
}

/* ---------------- Day plan ---------------- */
export function RunSheet({ b, open, onClose }: P) {
  const { db } = useStore();
  const ops = useOps();
  const [rows, setRows] = useState<RunRow[]>(() => (b.runsheet.length ? structuredClone(b.runsheet) : standardRunsheet(b, (id) => db.vendors[id]?.name)));
  const set = (i: number, k: keyof RunRow, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  async function save() {
    const x = ops.fresh(b);
    x.runsheet = rows.filter((r) => r.what.trim()).sort((p, q) => p.time.localeCompare(q.time));
    if (await ops.save(x)) onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} wide title="Day plan" sub={`${fmtDate(b.date)} · built from your services. Change anything.`} footer={<Foot onClose={onClose} label="Save day plan" onSave={save} />}>
      <div className="grid grid-cols-1 gap-2">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[96px_1fr_auto] gap-2 sm:grid-cols-[96px_1.6fr_1fr_auto]">
            <Input type="time" value={r.time} onChange={(e) => set(i, "time", e.target.value)} aria-label="Time" />
            <Input value={r.what} onChange={(e) => set(i, "what", e.target.value)} placeholder="What happens" aria-label="What" />
            <button type="button" aria-label="Remove" onClick={() => setRows(rows.filter((_, j) => j !== i))} className="grid grid-cols-1 h-11 w-11 place-items-center rounded-lg text-mute hover:bg-bad-soft hover:text-bad sm:order-last">
              <X className="h-4 w-4" />
            </button>
            <Input value={r.who} onChange={(e) => set(i, "who", e.target.value)} placeholder="Who" aria-label="Who" className="col-span-2 sm:col-span-1" />
          </div>
        ))}
        <Button variant="line" size="sm" className="justify-self-start" onClick={() => setRows([...rows, { time: "", what: "", who: "" }])}>
          <Plus /> Add row
        </Button>
      </div>
    </Sheet>
  );
}

/* ---------------- Finish ---------------- */
export function FinishSheet({ b, open, onClose }: P) {
  const { db } = useStore();
  const ops = useOps();
  const owe = pending(db, b);
  const vd = bookingVendorLines(db, b).reduce((s, l) => s + Math.max(0, l.cost - l.paid), 0);
  return (
    <Sheet open={open} onClose={onClose} title="Finish this event?" footer={<Foot onClose={onClose} label="Finish and close link" onSave={() => ops.finish(b).then((ok) => ok && onClose())} />}>
      <div className="grid grid-cols-1 gap-3">
        <p>
          This marks {b.customer?.name}'s event as finished and <b>closes the customer's tracking link</b>. They will see a thank-you page.
        </p>
        <p className={cx("rounded-lg px-3.5 py-2.5 text-sm font-semibold", owe > 0 ? "bg-warn-soft text-warn" : "bg-ok-soft text-ok")}>{owe > 0 ? `Customer still owes ${rupees(owe)}.` : "Customer fully paid."}</p>
        {vd > 0 && <p className="rounded-lg bg-warn-soft px-3.5 py-2.5 text-sm font-semibold text-warn">You still owe vendors {rupees(vd)}.</p>}
      </div>
    </Sheet>
  );
}
