import { Building2, CalendarSearch, Phone, Plus } from "lucide-react";
import { useState } from "react";
import { bookingVendorLines, holdOf, list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { DEF_CATS, UNITS } from "../../domain/constants";
import { fmtShort, rupees, today } from "../../domain/format";
import { isActive } from "../../domain/journey";
import { newId } from "../../domain/planning";
import type { Hall, Vendor } from "../../domain/types";
import { PageHead } from "../../layout/Shell";
import { Button, Chip, ConfirmButton, DataList, Empty, Field, Input, Pill, Select, Sheet, Textarea } from "../../ui/kit";
import { useToast } from "../../ui/toast";

export default function People() {
  const { db } = useStore();
  const [tab, setTab] = useState<"vendors" | "halls">("vendors");
  const [edit, setEdit] = useState<{ kind: "vendor" | "hall"; id: string } | null>(null);
  const [on, setOn] = useState(today());
  const holds = list(db, "holds");
  const vs = list(db, "vendors").sort((a, b) => a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name));
  const hs = list(db, "halls").sort((a, b) => a.area.localeCompare(b.area));
  const cats = [...new Set(vs.map((v) => v.cat))];
  const bookings = list(db, "bookings");

  return (
    <div className="animate-in">
      <PageHead
        title="People and places"
        sub={`${vs.length} vendors · ${hs.length} halls`}
        action={
          <Button onClick={() => setEdit({ kind: tab === "vendors" ? "vendor" : "hall", id: "" })}>
            <Plus /> Add {tab === "vendors" ? "vendor" : "hall"}
          </Button>
        }
      />
      <div className="flex gap-2 px-4 pt-3 sm:px-6">
        <Chip active={tab === "vendors"} onClick={() => setTab("vendors")}>
          Vendors
        </Chip>
        <Chip active={tab === "halls"} onClick={() => setTab("halls")}>
          Halls
        </Chip>
      </div>
      <div className="grid grid-cols-1 gap-4 px-4 pt-4 sm:px-6 md:grid-cols-2">
        {tab === "vendors" ? (
          cats.length ? (
            cats.map((c) => (
              <section key={c} className="card p-4">
                <h2 className="mb-1 text-xs font-semibold uppercase tracking-wider text-soft">{c}</h2>
                {vs
                  .filter((v) => v.cat === c)
                  .map((v) => {
                    const upcoming = bookings.filter((b) => isActive(b) && b.date >= today() && b.items.some((i) => i.vendorId === v.id)).length;
                    const owe = bookings.reduce((s, b) => s + bookingVendorLines(db, b).filter((x) => x.kind === "vendor" && x.vid === v.id).reduce((t, x) => t + Math.max(0, x.cost - x.paid), 0), 0);
                    return (
                      <button key={v.id} onClick={() => setEdit({ kind: "vendor", id: v.id })} className="flex w-full items-center gap-3 border-b border-line py-3 text-left last:border-0 hover:bg-raised/60">
                        <span className="min-w-0 flex-1">
                          <b>{v.name}</b> {v.backup && <Pill className="ml-1">Backup</Pill>}
                          <span className="block text-xs text-soft">
                            {v.phone || "No phone"}
                            {v.score ? ` · score ${v.score}` : ""} · {upcoming ? `${upcoming} upcoming` : "free"}
                          </span>
                        </span>
                        {owe > 0 && <Pill tone="bad">owe {rupees(owe)}</Pill>}
                      </button>
                    );
                  })}
              </section>
            ))
          ) : (
            <Empty>Add the vendors you trust: decorators, photographers, beauticians, caterers…</Empty>
          )
        ) : hs.length ? (
          <>
            <div className="card flex flex-wrap items-center gap-3 p-4 md:col-span-2">
              <CalendarSearch className="h-5 w-5 text-brand" />
              <b className="text-sm">Which halls are free on</b>
              <Input type="date" value={on} onChange={(e) => setOn(e.target.value)} className="max-w-[180px]" aria-label="Date to check" />
              <span className="text-sm text-soft">
                {hs.filter((h) => !holdOf(db, h.id, on)).length} of {hs.length} free
              </span>
            </div>
            {hs.map((h) => {
              const hold = on ? holdOf(db, h.id, on) : undefined;
              const who = hold ? db.bookings[hold.bookingId] : undefined;
              const upcoming = holds.filter((x) => x.hallId === h.id && x.date >= today()).sort((a, b) => a.date.localeCompare(b.date));
              return (
                <button key={h.id} onClick={() => setEdit({ kind: "hall", id: h.id })} className="card flex items-start gap-4 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-pop">
                  <span className="grid grid-cols-1 h-11 w-11 flex-none place-items-center rounded-lg bg-brand-soft text-brand">
                    <Building2 className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start gap-2">
                      <b className="flex-1">{h.name}</b>
                      {on && <Pill tone={hold ? (hold.state === "booked" ? "bad" : "warn") : "ok"}>{hold ? (hold.state === "booked" ? "Booked" : "Held") : "Free"}</Pill>}
                    </span>
                    <span className="block text-sm text-soft">
                      {h.area} · up to {h.capacity} guests · {h.ac}
                      {h.rent && ` · ${/^\d+$/.test(h.rent.trim()) ? `${rupees(Number(h.rent))} rent` : h.rent}`}
                    </span>
                    {who && <span className="mt-1 block text-xs font-semibold text-soft">On {fmtShort(on)}: {who.customer?.name} ({who.code})</span>}
                    {h.phone && (
                      <span className="mt-1 flex items-center gap-1 text-xs text-soft">
                        <Phone className="h-3 w-3" /> {h.contact} {h.phone}
                      </span>
                    )}
                    {upcoming.length > 0 && (
                      <span className="mt-2 flex flex-wrap gap-1">
                        {upcoming.slice(0, 6).map((x) => (
                          <span key={x.id} className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${x.state === "booked" ? "bg-bad-soft text-bad" : "bg-warn-soft text-warn"}`}>
                            {fmtShort(x.date)}
                          </span>
                        ))}
                        {upcoming.length > 6 && <span className="text-[11px] text-mute">+{upcoming.length - 6} more</span>}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </>
        ) : (
          <Empty>Add the halls you work with.</Empty>
        )}
      </div>
      {edit?.kind === "vendor" && <VendorSheet id={edit.id} onClose={() => setEdit(null)} />}
      {edit?.kind === "hall" && <HallSheet id={edit.id} onClose={() => setEdit(null)} />}
    </div>
  );
}

function VendorSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { db, put, remove } = useStore();
  const toast = useToast();
  const [v, setV] = useState<Vendor>(() => db.vendors[id] || { id: newId(), name: "", cat: "", phone: "", area: "", rate: 0, unit: "event", score: 0, backup: false, notes: "" });
  const cats = [...new Set([...DEF_CATS, ...list(db, "vendors").map((x) => x.cat)])];
  const inUse = list(db, "bookings").some((b) => b.items.some((i) => i.vendorId === id)) || list(db, "vpayments").some((p) => p.vendorId === id);
  async function save() {
    if (!v.name.trim()) return toast("Name needed.", true);
    if (await put("vendors", { ...v, name: v.name.trim(), cat: v.cat.trim() || "Other", score: Math.max(0, Math.min(100, v.score || 0)) })) onClose();
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={id ? "Edit vendor" : "Add vendor"}
      footer={
        <>
          {id && !inUse && <ConfirmButton label="Delete" confirmLabel="Tap to delete" size="md" onConfirm={() => remove("vendors", id).then((ok) => ok && onClose())} />}
          <Button variant="line" onClick={onClose}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4">
        <Field label="Name">
          <Input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </Field>
        <Field label="What they do (type any)">
          <Input value={v.cat} list="vcat" onChange={(e) => setV({ ...v, cat: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone (WhatsApp)">
            <Input inputMode="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
          </Field>
          <Field label="Area">
            <Input value={v.area} onChange={(e) => setV({ ...v, area: e.target.value })} />
          </Field>
          <Field label="Usual rate (₹)">
            <Input type="number" min={0} value={v.rate || ""} onChange={(e) => setV({ ...v, rate: Number(e.target.value) })} />
          </Field>
          <Field label="Per">
            <Input value={v.unit} list="units" onChange={(e) => setV({ ...v, unit: e.target.value })} />
          </Field>
        </div>
        <Field label="Score out of 100" hint="Your own rating from past work. Higher scores are suggested first.">
          <Input type="number" min={0} max={100} value={v.score || ""} onChange={(e) => setV({ ...v, score: Number(e.target.value) })} />
        </Field>
        <label className="flex items-center gap-3 text-sm font-semibold">
          <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--brand))]" checked={v.backup} onChange={(e) => setV({ ...v, backup: e.target.checked })} />
          Mostly a backup
        </label>
        <Field label="Notes">
          <Textarea value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} />
        </Field>
        {id && inUse && <p className="text-xs text-mute">This vendor is used in bookings, so it cannot be deleted.</p>}
        <DataList id="vcat" options={cats} />
        <DataList id="units" options={UNITS} />
      </div>
    </Sheet>
  );
}

function HallSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { db, put, remove } = useStore();
  const toast = useToast();
  const [h, setH] = useState<Hall>(() => db.halls[id] || { id: newId(), name: "", area: "", capacity: 0, ac: "AC", rent: "", contact: "", phone: "", notes: "" });
  const areas = [...new Set(list(db, "halls").map((x) => x.area).filter(Boolean))];
  const inUse = list(db, "bookings").some((b) => b.items.some((i) => i.hallId === id)) || list(db, "holds").some((x) => x.hallId === id);
  async function save() {
    if (!h.name.trim()) return toast("Name needed.", true);
    if (await put("halls", { ...h, name: h.name.trim() })) onClose();
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={id ? "Edit hall" : "Add hall"}
      footer={
        <>
          {id && !inUse && <ConfirmButton label="Delete" confirmLabel="Tap to delete" size="md" onConfirm={() => remove("halls", id).then((ok) => ok && onClose())} />}
          <Button variant="line" onClick={onClose}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={save}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4">
        <Field label="Hall name">
          <Input value={h.name} onChange={(e) => setH({ ...h, name: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Area">
            <Input value={h.area} list="areas" onChange={(e) => setH({ ...h, area: e.target.value })} />
          </Field>
          <Field label="Capacity">
            <Input type="number" min={0} value={h.capacity || ""} onChange={(e) => setH({ ...h, capacity: Number(e.target.value) })} />
          </Field>
          <Field label="Type">
            <Select value={h.ac} onChange={(e) => setH({ ...h, ac: e.target.value })}>
              {["AC", "Non-AC", "Open air"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </Field>
          <Field label="Rent (₹, as quoted)" hint="Used as the default price when you book this hall">
            <Input value={h.rent} onChange={(e) => setH({ ...h, rent: e.target.value })} />
          </Field>
          <Field label="Manager">
            <Input value={h.contact} onChange={(e) => setH({ ...h, contact: e.target.value })} />
          </Field>
          <Field label="Manager phone">
            <Input inputMode="tel" value={h.phone} onChange={(e) => setH({ ...h, phone: e.target.value })} />
          </Field>
        </div>
        <Field label="Facilities and notes">
          <Textarea value={h.notes} onChange={(e) => setH({ ...h, notes: e.target.value })} />
        </Field>
        {id && inUse && <p className="text-xs text-mute">This hall is used in bookings, so it cannot be deleted.</p>}
        <DataList id="areas" options={areas} />
      </div>
    </Sheet>
  );
}
