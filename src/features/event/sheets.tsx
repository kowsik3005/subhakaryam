import { FileText, MessageCircle, Plus, X } from "lucide-react";
import { useState } from "react";
import { useOps } from "../../data/ops";
import { bookingVendorLines, hallBusy, holdOf, list, pending, received, venueName } from "../../data/selectors";
import { useStore } from "../../data/store";
import { DEF_CATS, MODES, SUGGEST_EVENTS, VENDOR_STATUS } from "../../domain/constants";
import { fmtDate, fmtShort, rupees, rupeesPlain, today, waLink } from "../../domain/format";
import { bookingTotal, scheduleStatus, subtotal } from "../../domain/money";
import { standardRunsheet } from "../../domain/planning";
import type { Booking, HoldState, LineItem, PaymentMode, RunRow, VendorStatus } from "../../domain/types";
import { trackingUrl } from "../../lib/env";
import { agreementPdf, receiptPdf } from "../../pdf/pdf";
import { Button, Chip, ConfirmButton, DataList, Field, Input, LinkButton, Option, Select, Sheet, Textarea, cx } from "../../ui/kit";
import { useToast } from "../../ui/toast";
import { FunctionsEditor, HallPicker, PlanEditor, VendorPicker } from "./editors";

type P = { b: Booking; open: boolean; onClose: () => void };

const Foot = ({ onClose, label, onSave, busy, extra }: { onClose: () => void; label: string; onSave: () => void; busy?: boolean; extra?: React.ReactNode }) => (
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

/* ---------------- Details ---------------- */
export function DetailsSheet({ b, open, onClose }: P) {
  const { db } = useStore();
  const ops = useOps();
  const toast = useToast();
  const [f, setF] = useState(() => ({ ...b.customer, type: b.type, guests: b.guests, date: b.date, functions: b.functions }));
  async function save() {
    const x = ops.fresh(b);
    x.customer = { name: f.name.trim(), phone: f.phone.trim(), address: (f.address || "").trim() };
    x.type = f.type.trim();
    x.guests = Number(f.guests) || 0;
    x.functions = f.functions.filter((fn) => fn.name.trim());
    if (f.date !== x.date && x.hallId) {
      if (f.date && hallBusy(db, x.hallId, f.date, x.id)) return toast("That hall is taken on the new date. Choose another venue first.", true);
      await ops.moveHold(x, x.hallId, x.date, f.date);
    }
    x.date = f.date;
    if (await ops.save(x)) onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title="Event details" wide footer={<Foot onClose={onClose} label="Save" onSave={save} />}>
      <div className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Customer name">
            <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Phone (WhatsApp)">
            <Input inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </Field>
        </div>
        <Field label="Address">
          <Input value={f.address || ""} onChange={(e) => setF({ ...f, address: e.target.value })} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Function (any name)">
            <Input list="ev-suggest" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} />
          </Field>
          <Field label="Guests">
            <Input type="number" min={0} value={f.guests || ""} onChange={(e) => setF({ ...f, guests: Number(e.target.value) })} />
          </Field>
          <Field label="Main date">
            <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </Field>
        </div>
        <DataList id="ev-suggest" options={SUGGEST_EVENTS} />
        <div>
          <b className="text-sm">Programme</b>
          <p className="mb-2 text-xs text-mute">Each part of the event with its own time: Haldi, Muhurtham, Reception…</p>
          <FunctionsEditor value={f.functions} onChange={(functions) => setF({ ...f, functions })} defaultDate={f.date} />
        </div>
      </div>
    </Sheet>
  );
}

/* ---------------- Venue ---------------- */
export function VenueSheet({ b, open, onClose }: P) {
  const { db } = useStore();
  const ops = useOps();
  const toast = useToast();
  const [sel, setSel] = useState(b.hallId);
  const [own, setOwn] = useState(b.hallId ? "" : b.venue);
  const [state, setState] = useState<HoldState>((b.hallId && b.date && holdOf(db, b.hallId, b.date)?.state) || "held");
  async function save() {
    const x = ops.fresh(b);
    if (!sel && !own.trim()) return toast("Choose a hall or type the place.", true);
    const oldHall = x.hallId;
    if (oldHall && oldHall !== sel) await ops.moveHold(x, oldHall, x.date, "");
    x.hallId = sel;
    x.venue = sel ? "" : own.trim();
    if (sel && x.date) await ops.moveHold(x, sel, x.date, x.date, sel === oldHall ? state : "held");
    if (await ops.save(x)) {
      onClose();
      if (sel && sel !== oldHall) ops.note(b.id, `Hall held: ${db.halls[sel]?.name}`);
    }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Venue" sub={`${b.date ? fmtShort(b.date) : "Set the date first to check availability"} · ${b.guests || "?"} guests`} footer={<Foot onClose={onClose} label="Save venue" onSave={save} />}>
      <div className="grid gap-3">
        <HallPicker date={b.date} guests={b.guests} selected={sel} exceptBooking={b.id} onPick={setSel} />
        <Option selected={!sel && !!own} onClick={() => setSel("")} title="Customer's own venue / other place" sub="Home, temple, garden…" />
        <Input
          placeholder="Address or place name"
          value={own}
          onChange={(e) => {
            setOwn(e.target.value);
            setSel("");
          }}
        />
        {sel && sel === b.hallId && (
          <Field label="Hall status">
            <Select value={state} onChange={(e) => setState(e.target.value as HoldState)}>
              <option value="held">Held: waiting for hall manager</option>
              <option value="booked">Booked: confirmed by hall manager</option>
            </Select>
          </Field>
        )}
      </div>
    </Sheet>
  );
}

/* ---------------- Service line ---------------- */
const BLANK: LineItem = { cat: "", name: "", desc: "", qty: 1, rate: 0, fn: "Whole event", vendorId: "", cost: 0, vstatus: "unassigned" };

export function ServiceSheet({ b, index, open, onClose }: P & { index: number }) {
  const { db } = useStore();
  const ops = useOps();
  const toast = useToast();
  const isNew = index < 0 || !b.items[index];
  const [i, setI] = useState<LineItem>(() => (isNew ? { ...BLANK } : structuredClone(b.items[index])));
  const [warned, setWarned] = useState("");
  const cats = [...new Set([...DEF_CATS, ...list(db, "vendors").map((v) => v.cat), ...list(db, "catalogue").map((c) => c.cat)])].filter(Boolean);
  const vendor = i.vendorId && i.vendorId !== "self" ? db.vendors[i.vendorId] : undefined;
  const lineT = (i.qty || 0) * (i.rate || 0);

  function pick(id: string) {
    const v = db.vendors[id];
    if (b.date && id !== i.vendorId && warned !== id && list(db, "bookings").some((o) => o.id !== b.id && o.status !== "cancelled" && o.date === b.date && o.items.some((x) => x.vendorId === id))) {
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

  function commit(): Booking | null {
    if (!i.name.trim()) {
      toast("Type the service name.", true);
      return null;
    }
    const x = ops.fresh(b);
    const it: LineItem = { ...i, name: i.name.trim(), cat: i.cat.trim() || "Other", desc: i.desc.trim(), qty: Number(i.qty) || 0, rate: Number(i.rate) || 0, cost: i.vendorId === "self" ? 0 : Number(i.cost) || 0 };
    if (it.vendorId === "self") it.vstatus = "self";
    else if (!it.vendorId) it.vstatus = "unassigned";
    if (isNew) x.items.push(it);
    else x.items[index] = it;
    return x;
  }
  async function save() {
    const x = commit();
    if (!x) return;
    if (await ops.save(x)) {
      onClose();
      const prevVid = isNew ? "" : b.items[index].vendorId;
      if (i.vendorId && i.vendorId !== "self" && i.vendorId !== prevVid) ops.note(b.id, `${i.name}: assigned to ${vendor?.name}`);
    }
  }
  async function removeLine() {
    const x = ops.fresh(b);
    x.items.splice(index, 1);
    if (await ops.save(x)) onClose();
  }

  const fnTime = b.functions.find((f) => f.name === i.fn)?.time;
  const waText = vendor
    ? `Namaskaram ${vendor.name} garu. Booking from ${db.settings.name}:\n${i.name} for ${b.type || "event"}\nDate: ${fmtDate(b.date)}${fnTime ? ` at ${fnTime}` : ""}\nVenue: ${venueName(db, b)}\nAmount: ${rupees(i.cost)}\nPlease confirm.`
    : "";

  return (
    <Sheet
      open={open}
      onClose={onClose}
      wide
      title={isNew ? "Add a service" : i.name || "Service"}
      sub={`${b.customer?.name || ""} · ${b.date ? fmtShort(b.date) : ""}`}
      footer={<Foot onClose={onClose} label={isNew ? "Add service" : "Save"} onSave={save} extra={!isNew && <ConfirmButton label="Remove" confirmLabel="Tap to remove" onConfirm={removeLine} size="md" />} />}
    >
      <div className="grid gap-4">
        {isNew && list(db, "catalogue").length > 0 && (
          <div className="flex flex-wrap gap-2">
            {list(db, "catalogue").map((c) => (
              <Chip key={c.id} onClick={() => setI((p) => ({ ...p, name: c.name, cat: c.cat, rate: c.rate }))}>
                {c.name}
              </Chip>
            ))}
          </div>
        )}
        <Field label="Service name (type anything)">
          <Input value={i.name} list="svc-suggest" onChange={(e) => setI({ ...i, name: e.target.value })} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Category">
            <Input value={i.cat} list="cat-suggest" onChange={(e) => setI({ ...i, cat: e.target.value })} />
          </Field>
          <Field label="For">
            <Select value={i.fn} onChange={(e) => setI({ ...i, fn: e.target.value })}>
              {["Whole event", ...b.functions.map((f) => f.name)].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Details for the customer">
          <Input value={i.desc} placeholder="Size, hours, items, colours…" onChange={(e) => setI({ ...i, desc: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Quantity">
            <Input type="number" min={0} step="any" value={i.qty} onChange={(e) => setI({ ...i, qty: Number(e.target.value) })} />
          </Field>
          <Field label="Customer price per unit (₹)">
            <Input type="number" min={0} value={i.rate || ""} onChange={(e) => setI({ ...i, rate: Number(e.target.value) })} />
          </Field>
        </div>
        <div className="rounded-xl bg-ok-soft px-3.5 py-2.5 text-sm font-semibold text-ok">
          Customer pays {rupees(lineT)}
          {i.cost > 0 && ` · you pay ${rupees(i.cost)} · margin ${rupees(lineT - i.cost)}`}
        </div>

        <h3 className="mt-2 text-base font-extrabold">Who will do it?</h3>
        <VendorPicker b={b} cat={i.cat} selected={i.vendorId} onPick={pick} />
        <Option selected={i.vendorId === "self"} onClick={() => setI({ ...i, vendorId: "self", vstatus: "self", cost: 0 })} title="We do it ourselves" sub="No outside vendor" />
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
        {vendor?.phone && (
          <LinkButton
            variant="success"
            wide
            target="_blank"
            rel="noopener"
            href={waLink(vendor.phone, waText)}
            onClick={async () => {
              const x = commit();
              if (x) await ops.save(x, true);
            }}
          >
            <MessageCircle /> Save and send details to {vendor.name}
          </LinkButton>
        )}
        <DataList id="svc-suggest" options={list(db, "catalogue").map((c) => c.name)} />
        <DataList id="cat-suggest" options={cats} />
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
      <div className="grid gap-4">
        <Field label="Discount (₹)">
          <Input type="number" min={0} value={discount || ""} onChange={(e) => setDiscount(Number(e.target.value))} />
        </Field>
        <PlanEditor total={total} eventDate={b.date} value={rows} onChange={setRows} />
      </div>
    </Sheet>
  );
}

/* ---------------- Customer payment ---------------- */
export function PaySheet({ b, open, onClose }: P) {
  const { db } = useStore();
  const ops = useOps();
  const toast = useToast();
  const got = received(db, b.id);
  const next = scheduleStatus(b.schedule, got).find((r) => r.st !== "paid");
  const [f, setF] = useState({ amount: next ? next.amt - next.got : pending(db, b), date: today(), mode: "UPI" as PaymentMode, ref: "", note: next?.label || "Payment" });
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!(f.amount > 0)) return toast("Enter the amount.", true);
    setBusy(true);
    const p = await ops.recordPayment(b, { amount: f.amount, date: f.date || today(), mode: f.mode, ref: f.ref.trim(), note: f.note.trim() });
    setBusy(false);
    if (p) {
      onClose();
      receiptPdf({ ...db, payments: { ...db.payments, [p.id]: p } }, p).catch(() => toast("Receipt PDF could not be made", true));
    }
  }
  return (
    <Sheet open={open} onClose={onClose} title="Customer paid us" sub={`${b.customer?.name} · pending ${rupees(pending(db, b))}`} footer={<Foot onClose={onClose} label="Save and make receipt" onSave={save} busy={busy} />}>
      <div className="grid gap-4">
        <Field label="Amount (₹)">
          <Input type="number" min={1} value={f.amount || ""} onChange={(e) => setF({ ...f, amount: Number(e.target.value) })} className="tabular !min-h-14 text-2xl font-extrabold" />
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
        <Field label="Towards">
          <Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </Field>
      </div>
    </Sheet>
  );
}

/* ---------------- Vendor payment ---------------- */
export function PayVendorSheet({ b, open, onClose }: P) {
  const { db } = useStore();
  const ops = useOps();
  const lines = bookingVendorLines(db, b);
  const due = (vid: string) => {
    const l = lines.find((x) => x.vid === vid);
    return l ? Math.max(0, l.cost - l.paid) : 0;
  };
  const [f, setF] = useState({ vendorId: lines[0]?.vid || "", amount: lines[0] ? due(lines[0].vid) : 0, date: today(), mode: "UPI" as PaymentMode, ref: "" });
  const got = received(db, b.id);
  const cost = lines.reduce((s, l) => s + l.cost, 0);
  async function save() {
    if (!(f.amount > 0) || !f.vendorId) return;
    if (await ops.payVendor(b, { vendorId: f.vendorId, amount: f.amount, date: f.date, mode: f.mode, ref: f.ref.trim() })) onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title="We paid a vendor" footer={<Foot onClose={onClose} label="Save" onSave={save} />}>
      <div className="grid gap-4">
        <Field label="Vendor">
          <Select value={f.vendorId} onChange={(e) => setF({ ...f, vendorId: e.target.value, amount: due(e.target.value) })}>
            {lines.map((l) => (
              <option key={l.vid} value={l.vid}>
                {db.vendors[l.vid]?.name} · due {rupees(Math.max(0, l.cost - l.paid))}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Amount (₹)">
          <Input type="number" min={1} value={f.amount || ""} onChange={(e) => setF({ ...f, amount: Number(e.target.value) })} />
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
        <Field label="Reference">
          <Input value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} />
        </Field>
        {got < cost && <p className="rounded-xl bg-warn-soft px-3.5 py-2.5 text-sm text-warn">Received from the customer so far: {rupees(got)}. Try not to pay vendors more than you have received.</p>}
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
      <div className="grid gap-4">
        {!b.items.length && <p className="rounded-xl bg-warn-soft px-3.5 py-2.5 text-sm font-semibold text-warn">Add services first.</p>}
        {planSum !== T && <p className="rounded-xl bg-warn-soft px-3.5 py-2.5 text-sm font-semibold text-warn">The payment plan does not match the total. Fix it under Money › Edit plan.</p>}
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
export function TaskSheet({ b, open, onClose }: P) {
  const ops = useOps();
  const [f, setF] = useState({ title: "", due: today(), customer: true });
  async function save() {
    if (!f.title.trim()) return;
    if (await ops.update(b, (x) => x.tasks.push({ title: f.title.trim(), due: f.due, done: false, customer: f.customer }))) onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title="Add to checklist" footer={<Foot onClose={onClose} label="Add" onSave={save} />}>
      <div className="grid gap-4">
        <Field label="What needs to be done">
          <Input value={f.title} placeholder="e.g. Book transport for groom's family" onChange={(e) => setF({ ...f, title: e.target.value })} />
        </Field>
        <Field label="By when">
          <Input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} />
        </Field>
        <label className="flex items-center gap-3 text-sm font-semibold">
          <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--brand))]" checked={f.customer} onChange={(e) => setF({ ...f, customer: e.target.checked })} />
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
      <div className="grid gap-2">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[96px_1fr_auto] gap-2 sm:grid-cols-[96px_1.6fr_1fr_auto]">
            <Input type="time" value={r.time} onChange={(e) => set(i, "time", e.target.value)} aria-label="Time" />
            <Input value={r.what} onChange={(e) => set(i, "what", e.target.value)} placeholder="What happens" aria-label="What" />
            <button type="button" aria-label="Remove" onClick={() => setRows(rows.filter((_, j) => j !== i))} className="grid h-11 w-11 place-items-center rounded-xl text-mute hover:bg-bad-soft hover:text-bad sm:order-last">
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
      <div className="grid gap-3">
        <p>
          This marks {b.customer?.name}'s event as finished and <b>closes the customer's tracking link</b>. They will see a thank-you page.
        </p>
        <p className={cx("rounded-xl px-3.5 py-2.5 text-sm font-semibold", owe > 0 ? "bg-warn-soft text-warn" : "bg-ok-soft text-ok")}>{owe > 0 ? `Customer still owes ${rupees(owe)}.` : "Customer fully paid."}</p>
        {vd > 0 && <p className="rounded-xl bg-warn-soft px-3.5 py-2.5 text-sm font-semibold text-warn">You still owe vendors {rupees(vd)}.</p>}
      </div>
    </Sheet>
  );
}
