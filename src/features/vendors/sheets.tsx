import { useState } from "react";
import { list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { DEF_CATS, UNITS, VENDOR_CATEGORIES } from "../../domain/constants";
import { SERVICE_GROUPS, SERVICES, vendorFit } from "../../domain/catalogue";
import { newId } from "../../domain/planning";
import type { Hall, Vendor } from "../../domain/types";
import { Button, CategoryPicker, Chip, ConfirmButton, DataList, Field, Input, Select, Sheet, Textarea } from "../../ui/kit";
import { useToast } from "../../ui/toast";

const blankVendor = (): Vendor => ({ id: newId(), name: "", cat: "", phone: "", area: "", rate: 0, unit: "event", score: 0, backup: false, notes: "", contact: "", address: "", payDetails: "" });

/** Add or edit a vendor. A vendor used on any event or payment can't be deleted (history stays intact). */
export function VendorSheet({ id, onClose, onSaved }: { id: string; onClose: () => void; onSaved?: (v: Vendor) => void }) {
  const { db, repo, put, remove, canEdit } = useStore();
  const toast = useToast();
  const [v, setV] = useState<Vendor>(() => ({ ...blankVendor(), ...(db.vendors[id] || {}) }));
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Vendor>) => setV((x) => ({ ...x, ...p }));
  const cats = [...new Set([...VENDOR_CATEGORIES, ...DEF_CATS.filter((c) => c !== "Hall"), ...list(db, "vendors").map((x) => x.cat)].filter(Boolean))];
  const inUse = !!id && (list(db, "bookings").some((b) => b.items.some((i) => i.vendorId === id)) || list(db, "vpayments").some((p) => p.vendorId === id));
  const digits = v.phone.replace(/\D/g, "").slice(-10);
  const dup = list(db, "vendors").find((x) => x.id !== v.id && ((digits.length >= 6 && x.phone.replace(/\D/g, "").slice(-10) === digits) || x.name.trim().toLowerCase() === v.name.trim().toLowerCase()));

  async function save() {
    if (!v.name.trim()) return toast("Enter the vendor's name.", true);
    setBusy(true);
    const rec = { ...v, name: v.name.trim(), cat: v.cat.trim() || "Other", phone: v.phone.trim(), score: Math.max(0, Math.min(100, Number(v.score) || 0)), rate: Math.max(0, Number(v.rate) || 0) };
    const ok = await put("vendors", rec);
    setBusy(false);
    if (ok) {
      onSaved?.(rec);
      onClose();
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={id ? "Edit vendor" : "Add vendor"}
      footer={
        <>
          {id && !inUse && canEdit && <ConfirmButton label="Delete" confirmLabel="Tap to delete" size="md" onConfirm={() => remove("vendors", id).then((ok) => ok && onClose())} />}
          <Button variant="line" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy || !canEdit}>
            {busy ? "Saving…" : "Save vendor"}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Business or person name">
            <Input autoFocus={!id} value={v.name} onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="Category">
            <CategoryPicker value={v.cat} options={cats} onChange={(cat) => set({ cat })} />
          </Field>
          <Field label="Contact person">
            <Input value={v.contact} onChange={(e) => set({ contact: e.target.value })} />
          </Field>
          <Field label="Phone (WhatsApp)">
            <Input inputMode="tel" value={v.phone} onChange={(e) => set({ phone: e.target.value })} />
          </Field>
        </div>
        {dup && (
          <p className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">
            <b>{dup.name}</b> ({dup.cat}{dup.phone ? `, ${dup.phone}` : ""}) already has this {digits.length >= 6 && dup.phone.replace(/\D/g, "").slice(-10) === digits ? "phone number" : "name"}. Check it isn't the same vendor.
          </p>
        )}
        {repo.features.vendorServices && <VendorServices v={v} onChange={(services) => set({ services })} />}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Area">
            <Input value={v.area} onChange={(e) => set({ area: e.target.value })} />
          </Field>
          <Field label="Address">
            <Input value={v.address} onChange={(e) => set({ address: e.target.value })} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label="Usual rate (₹)">
            <Input type="number" min={0} inputMode="decimal" value={v.rate || ""} onChange={(e) => set({ rate: Number(e.target.value) })} />
          </Field>
          <Field label="Per">
            <Input value={v.unit} list="vendor-units" onChange={(e) => set({ unit: e.target.value })} />
          </Field>
          <Field label="Rating (0–100)" className="col-span-2 sm:col-span-1">
            <Input type="number" min={0} max={100} value={v.score || ""} onChange={(e) => set({ score: Number(e.target.value) })} />
          </Field>
        </div>
        <Field label="Payment details" hint="UPI id or bank account, used when paying them.">
          <Input value={v.payDetails} placeholder="name@upi or A/c no, IFSC" onChange={(e) => set({ payDetails: e.target.value })} />
        </Field>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" className="h-[18px] w-[18px] accent-[rgb(var(--ink))]" checked={v.backup} onChange={(e) => set({ backup: e.target.checked })} />
          Mostly a backup option
        </label>
        <Field label="Notes">
          <Textarea className="min-h-16" value={v.notes} onChange={(e) => set({ notes: e.target.value })} />
        </Field>
        {inUse && <p className="text-xs text-mute">Used on events or payments, so it can't be deleted.</p>}
        <DataList id="vendor-units" options={UNITS} />
      </div>
    </Sheet>
  );
}

/** Which catalogue services this vendor does. Their own trade is open; the rest are one tap away. */
function VendorServices({ v, onChange }: { v: Vendor; onChange: (ids: string[]) => void }) {
  const have = v.services || [];
  const [all, setAll] = useState(false);
  const mine = (g: string) => SERVICES.some((s) => s.group === g && (have.includes(s.id) || (!!v.cat && vendorFit({ cat: v.cat }, undefined, s.cat) > 0)));
  const groups = SERVICE_GROUPS.filter((g) => g.id !== "hall" && (all || mine(g.id)));
  return (
    <div role="group" aria-label="Services they give" className="rounded-lg border border-line p-3">
      <p className="text-sm font-semibold">Services they give {have.length > 0 && <span className="font-normal text-mute">({have.length})</span>}</p>
      {groups.map((g) => (
        <div key={g.id} className="mt-2">
          <p className="mb-1 text-xs text-mute">{g.title}</p>
          <div className="flex flex-wrap gap-1.5">
            {SERVICES.filter((s) => s.group === g.id).map((s) => (
              <Chip key={s.id} active={have.includes(s.id)} onClick={() => onChange(have.includes(s.id) ? have.filter((x) => x !== s.id) : [...have, s.id])}>{s.name}</Chip>
            ))}
          </div>
        </div>
      ))}
      {!all && <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setAll(true)}>{groups.length ? "Show every service" : "Choose from all services"}</Button>}
    </div>
  );
}

export function HallSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { db, put, remove, canEdit } = useStore();
  const toast = useToast();
  const [h, setH] = useState<Hall>(() => db.halls[id] || { id: newId(), name: "", area: "", capacity: 0, ac: "AC", rent: "", contact: "", phone: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Hall>) => setH((x) => ({ ...x, ...p }));
  const areas = [...new Set(list(db, "halls").map((x) => x.area).filter(Boolean))];
  const inUse = !!id && (list(db, "bookings").some((b) => b.hallId === id || b.items.some((i) => i.hallId === id)) || list(db, "holds").some((x) => x.hallId === id) || list(db, "vpayments").some((p) => p.hallId === id));
  async function save() {
    if (!h.name.trim()) return toast("Enter the hall's name.", true);
    setBusy(true);
    const ok = await put("halls", { ...h, name: h.name.trim() });
    setBusy(false);
    if (ok) onClose();
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={id ? "Edit hall" : "Add hall"}
      footer={
        <>
          {id && !inUse && canEdit && <ConfirmButton label="Delete" confirmLabel="Tap to delete" size="md" onConfirm={() => remove("halls", id).then((ok) => ok && onClose())} />}
          <Button variant="line" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy || !canEdit}>
            {busy ? "Saving…" : "Save hall"}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4">
        <Field label="Hall name">
          <Input autoFocus={!id} value={h.name} onChange={(e) => set({ name: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Area">
            <Input value={h.area} list="hall-areas" onChange={(e) => set({ area: e.target.value })} />
          </Field>
          <Field label="Capacity">
            <Input type="number" min={0} value={h.capacity || ""} onChange={(e) => set({ capacity: Number(e.target.value) })} />
          </Field>
          <Field label="Type">
            <Select value={h.ac} onChange={(e) => set({ ac: e.target.value })}>
              {["AC", "Non-AC", "Open air"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </Field>
          <Field label="Rent (₹)" hint="Default price when booked">
            <Input value={h.rent} onChange={(e) => set({ rent: e.target.value })} />
          </Field>
          <Field label="Manager">
            <Input value={h.contact} onChange={(e) => set({ contact: e.target.value })} />
          </Field>
          <Field label="Manager phone">
            <Input inputMode="tel" value={h.phone} onChange={(e) => set({ phone: e.target.value })} />
          </Field>
        </div>
        <Field label="Facilities and notes">
          <Textarea className="min-h-16" value={h.notes} onChange={(e) => set({ notes: e.target.value })} />
        </Field>
        {inUse && <p className="text-xs text-mute">Used on events, holds or payments, so it can't be deleted.</p>}
        <DataList id="hall-areas" options={areas} />
      </div>
    </Sheet>
  );
}
