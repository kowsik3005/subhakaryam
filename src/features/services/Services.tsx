import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { DEF_CATS } from "../../domain/constants";
import { rupees } from "../../domain/format";
import { lineTotal } from "../../domain/money";
import { newId } from "../../domain/planning";
import type { CatalogueItem, Package } from "../../domain/types";
import { PageHead } from "../../layout/Shell";
import { Button, CategoryPicker, ConfirmButton, Empty, Field, Input, Sheet } from "../../ui/kit";
import { SearchBox, Tabs, useTab } from "../../ui/page";
import { useToast } from "../../ui/toast";
import { CataloguePrices } from "./CataloguePrices";

const TABS = ["prices", "services", "packages"] as const;

/** Your price list (used when adding services to an event) and ready-made packages. */
export default function Services() {
  const { db, canEdit, canMoney } = useStore();
  const [tab, setTab] = useTab(TABS);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [pk, setPk] = useState<number | null>(null);
  const catalogue = list(db, "catalogue");
  // How often each service name was actually sold, and for how much on average.
  const usage = useMemo(() => {
    const m = new Map<string, { n: number; total: number }>();
    for (const b of Object.values(db.bookings)) {
      if (b.draft || b.status === "cancelled") continue;
      for (const i of b.items) {
        const k = i.name.trim().toLowerCase();
        const x = m.get(k) || { n: 0, total: 0 };
        x.n++;
        x.total += lineTotal(i);
        m.set(k, x);
      }
    }
    return m;
  }, [db]);
  const needle = q.trim().toLowerCase();
  const shown = catalogue.filter((c) => !needle || c.name.toLowerCase().includes(needle) || c.cat.toLowerCase().includes(needle));
  const groups = [...new Set(shown.map((c) => c.cat || "Other"))].sort();
  const pkgTotal = (p: Package) => p.items.reduce((s, id) => s + (db.catalogue[id]?.rate || 0), 0);

  return (
    <div className="animate-in">
      <PageHead
        title="Services & Packages"
        sub="The prices used in quotes, your own price list, and packages."
        action={
          tab !== "prices" && (tab === "packages" ? canMoney : canEdit) && (
            <Button onClick={() => (tab === "packages" ? setPk(-1) : setCat(""))}>
              <Plus /> Add {tab === "packages" ? "package" : "service"}
            </Button>
          )
        }
      />
      <Tabs
        label="Service sections"
        value={tab}
        onChange={setTab}
        tabs={[
          ["prices", "Catalogue prices"],
          ["services", `Your price list (${catalogue.length})`],
          ["packages", `Packages (${db.settings.packages.length})`],
        ]}
      />
      {tab === "prices" ? (
        <CataloguePrices />
      ) : tab === "services" ? (
        <div className="px-4 pb-8 pt-4 sm:px-6">
          <SearchBox value={q} onChange={setQ} placeholder="Search services" />
          {!shown.length ? (
            <div className="mt-3">
              <Empty>{catalogue.length ? "No services match." : "Add the services you offer with your usual price: decoration, photography, catering…"}</Empty>
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              {groups.map((g) => (
                <section key={g} className="card min-w-0 p-4">
                  <h2 className="mb-1 text-xs font-medium uppercase tracking-wider text-mute">{g}</h2>
                  {shown
                    .filter((c) => (c.cat || "Other") === g)
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((c) => {
                      const u = usage.get(c.name.trim().toLowerCase());
                      return (
                        <button key={c.id} type="button" disabled={!canEdit} onClick={() => setCat(c.id)} className="flex w-full items-center gap-3 border-b border-line py-2.5 text-left last:border-0 hover:bg-raised/60 disabled:cursor-default">
                          <span className="min-w-0 flex-1">
                            <b className="block truncate text-sm font-medium">{c.name}</b>
                            <span className="block text-xs text-mute">{u ? `Sold ${u.n}× · avg ${rupees(Math.round(u.total / u.n))}` : "Not used yet"}</span>
                          </span>
                          <b className="tabular text-sm font-semibold">{rupees(c.rate)}</b>
                        </button>
                      );
                    })}
                </section>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 px-4 pb-8 pt-4 sm:px-6 md:grid-cols-2">
          {db.settings.packages.map((p, i) => (
            <button key={i} type="button" disabled={!canMoney} onClick={() => setPk(i)} className="card min-w-0 p-4 text-left transition hover:shadow-pop disabled:cursor-default">
              <span className="flex items-start gap-2">
                <b className="min-w-0 flex-1 truncate font-semibold">{p.name}</b>
                <b className="tabular text-sm">{rupees(pkgTotal(p))}</b>
              </span>
              <span className="mt-1 block text-sm text-soft">{p.items.map((id) => db.catalogue[id]?.name).filter(Boolean).join(", ") || "No services yet"}</span>
              <span className="mt-1 block text-xs text-mute">{p.items.length} services at list price</span>
            </button>
          ))}
          {!db.settings.packages.length && (
            <div className="md:col-span-2">
              <Empty>Bundle services you often sell together (e.g. "Haldi basic": decoration, photo, DJ) to add them to an event in one tap.</Empty>
            </div>
          )}
        </div>
      )}
      {cat !== null && <CatalogueSheet id={cat} onClose={() => setCat(null)} />}
      {pk !== null && <PackageSheet index={pk} onClose={() => setPk(null)} />}
    </div>
  );
}

function CatalogueSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { db, put, remove, canEdit } = useStore();
  const toast = useToast();
  const [c, setC] = useState<CatalogueItem>(() => db.catalogue[id] || { id: newId(), name: "", cat: "", rate: 0 });
  const [busy, setBusy] = useState(false);
  const inPkg = !!id && db.settings.packages.some((p) => p.items.includes(id));
  const dup = list(db, "catalogue").find((x) => x.id !== c.id && x.name.trim().toLowerCase() === c.name.trim().toLowerCase());
  async function save() {
    if (!c.name.trim()) return toast("Enter the service name.", true);
    if (dup) return toast(`"${dup.name}" is already in your list.`, true);
    setBusy(true);
    const ok = await put("catalogue", { ...c, name: c.name.trim(), cat: c.cat.trim() || "Other", rate: Math.max(0, Number(c.rate) || 0) });
    setBusy(false);
    if (ok) onClose();
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={id ? "Edit service" : "Add service"}
      sub="Changing a price here doesn't change events already priced."
      footer={
        <>
          {id && !inPkg && canEdit && <ConfirmButton label="Delete" confirmLabel="Tap to delete" size="md" onConfirm={() => remove("catalogue", id).then((ok) => ok && onClose())} />}
          <Button variant="line" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy || !canEdit}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4">
        <Field label="Service name">
          <Input autoFocus={!id} value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} />
        </Field>
        {dup && <p className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">"{dup.name}" is already in your list.</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Category">
            <CategoryPicker value={c.cat} options={[...DEF_CATS, ...list(db, "catalogue").map((x) => x.cat)]} onChange={(cat) => setC({ ...c, cat })} />
          </Field>
          <Field label="Usual price (₹)">
            <Input type="number" min={0} inputMode="decimal" value={c.rate || ""} onChange={(e) => setC({ ...c, rate: Number(e.target.value) })} />
          </Field>
        </div>
        {inPkg && <p className="text-xs text-mute">Part of a package. Remove it from the package before deleting.</p>}
      </div>
    </Sheet>
  );
}

function PackageSheet({ index, onClose }: { index: number; onClose: () => void }) {
  const { db, saveSettings, canMoney } = useStore();
  const toast = useToast();
  const [p, setP] = useState<Package>(() => (index >= 0 ? structuredClone(db.settings.packages[index]) : { name: "", items: [] }));
  const save = async (packages: Package[]) => (await saveSettings({ ...db.settings, packages })) && onClose();
  const total = p.items.reduce((s, id) => s + (db.catalogue[id]?.rate || 0), 0);
  return (
    <Sheet
      open
      onClose={onClose}
      title={index >= 0 ? "Edit package" : "Add package"}
      footer={
        <>
          {index >= 0 && canMoney && <ConfirmButton label="Delete" confirmLabel="Tap to delete" size="md" onConfirm={() => save(db.settings.packages.filter((_, i) => i !== index))} />}
          <Button variant="line" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!canMoney}
            onClick={() => {
              if (!p.name.trim()) return toast("Name the package.", true);
              if (!p.items.length) return toast("Pick at least one service.", true);
              const np = { name: p.name.trim(), items: p.items };
              const l = [...db.settings.packages];
              if (index >= 0) l[index] = np;
              else l.push(np);
              save(l);
            }}
          >
            Save
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3">
        <Field label="Package name">
          <Input autoFocus={index < 0} value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} />
        </Field>
        <div className="flex items-baseline justify-between">
          <b className="text-sm font-medium">Services in this package</b>
          <span className="tabular text-sm text-soft">{rupees(total)} at list price</span>
        </div>
        {list(db, "catalogue").length ? (
          list(db, "catalogue")
            .sort((a, b) => a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name))
            .map((c) => (
              <label key={c.id} className="flex items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  className="h-[18px] w-[18px] accent-[rgb(var(--ink))]"
                  checked={p.items.includes(c.id)}
                  onChange={(e) => setP({ ...p, items: e.target.checked ? [...p.items, c.id] : p.items.filter((x) => x !== c.id) })}
                />
                <span className="min-w-0 flex-1">
                  {c.name} <span className="text-xs text-mute">{c.cat}</span>
                </span>
                <span className="tabular text-soft">{rupees(c.rate)}</span>
              </label>
            ))
        ) : (
          <Empty>Add services first.</Empty>
        )}
      </div>
    </Sheet>
  );
}
