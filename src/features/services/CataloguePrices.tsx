import { useMemo, useState } from "react";
import { list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { LEVELS, SERVICE_GROUPS, SERVICES, type Prices, type Service } from "../../domain/catalogue";
import { rupees } from "../../domain/format";
import { newId } from "../../domain/planning";
import { PRICEABLE, pricedCount, pricesOf } from "../../domain/quote";
import { Button, Chip, Field, Input, Pill, Sheet } from "../../ui/kit";
import { SearchBox } from "../../ui/page";
import { useToast } from "../../ui/toast";

/** The price behind every catalogue service in the quote builder. */
export function CataloguePrices() {
  const { db, canEdit } = useStore();
  const [q, setQ] = useState("");
  const [todo, setTodo] = useState(false);
  const [edit, setEdit] = useState<Service | null>(null);
  const prices = useMemo(() => list(db, "catalogue"), [db]);
  const done = pricedCount(prices);
  const needle = q.trim().toLowerCase();
  const shown = SERVICES.filter((s) => s.prices[1] > 0 && (!needle || s.name.toLowerCase().includes(needle)) && (!todo || !pricesOf(s, prices).own));
  return (
    <div className="px-4 pb-8 pt-4 sm:px-6">
      {done < PRICEABLE && (
        <p className="mb-3 rounded-lg bg-warn-soft px-3.5 py-2.5 text-sm text-warn">
          <b>{PRICEABLE - done} of {PRICEABLE} services still use a starting price.</b> These are rough guesses, not your rates. Tap a service and save your own price before quoting it.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <SearchBox className="min-w-[200px] flex-1" value={q} onChange={setQ} placeholder="Search the catalogue" />
        <Chip active={todo} onClick={() => setTodo(!todo)}>Only starting prices</Chip>
      </div>
      <div className="mt-3 grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        {SERVICE_GROUPS.map((g) => {
          const rows = shown.filter((s) => s.group === g.id);
          if (!rows.length) return null;
          return (
            <section key={g.id} className="card min-w-0 overflow-hidden">
              <header className="grid grid-cols-[1fr_68px_70px_72px] sm:grid-cols-[1fr_84px_84px_84px] gap-2 border-b border-line bg-raised/60 px-4 py-2 text-xs text-mute">
                <h2 className="truncate text-[13px] font-semibold text-ink">{g.title}</h2>
                {LEVELS.map((l) => <span key={l.key} className="text-right">{l.label}</span>)}
              </header>
              {rows.map((s) => {
                const p = pricesOf(s, prices);
                return (
                  <button key={s.id} type="button" disabled={!canEdit} onClick={() => setEdit(s)} className="grid w-full grid-cols-[1fr_68px_70px_72px] sm:grid-cols-[1fr_84px_84px_84px] items-center gap-2 border-b border-line px-4 py-2.5 text-left text-[13px] sm:text-sm last:border-0 hover:bg-raised/60 disabled:cursor-default">
                    <span className="min-w-0">
                      <span className="block font-medium leading-snug">{s.name}</span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-xs text-mute">{s.unit === "event" ? "whole job" : `per ${s.unit}`}{!p.own && <Pill tone="warn">starting</Pill>}</span>
                    </span>
                    {p.prices.map((x, k) => <span key={k} className="tabular text-right">{rupees(x)}</span>)}
                  </button>
                );
              })}
            </section>
          );
        })}
      </div>
      {edit && <PriceSheet svc={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

function PriceSheet({ svc, onClose }: { svc: Service; onClose: () => void }) {
  const { db, repo, put, canEdit } = useStore();
  const toast = useToast();
  const start = pricesOf(svc, list(db, "catalogue"));
  const [p, setP] = useState<Prices>(start.prices);
  const [busy, setBusy] = useState(false);
  const three = repo.features.levelPrices;
  const set = (k: number, v: number) => setP((x) => x.map((y, j) => (j === k ? v : y)) as Prices);
  const preview = pricesOf(svc, [{ id: "", name: svc.name, cat: svc.cat, rate: p[1] }]).prices;
  async function save() {
    if (!(p[1] > 0) || (three && !p.every((x) => x > 0))) return toast("Enter a price above zero.", true);
    if (three && (p[0] > p[1] || p[1] > p[2])) return toast("Normal should be the lowest and Luxury the highest.", true);
    setBusy(true);
    const ok = await put("catalogue", { ...(start.item || { id: newId(), name: svc.name, cat: svc.cat }), rate: p[1], prices: three ? p : undefined });
    setBusy(false);
    if (ok) onClose();
  }
  return (
    <Sheet open onClose={onClose} title={svc.name} sub={svc.unit === "event" ? "Price for the whole job, charged to the client" : `Price per ${svc.unit}, charged to the client`} footer={<><Button variant="line" onClick={onClose}>Cancel</Button><Button className="flex-1" onClick={save} disabled={busy || !canEdit}>{busy ? "Saving…" : "Save my price"}</Button></>}>
      <div className="grid gap-4">
        {!start.own && <p className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">These are starting guesses. Change them to what you really charge.</p>}
        {three ? (
          <div className="grid grid-cols-3 gap-3">
            {LEVELS.map((l, k) => <Field key={l.key} label={`${l.label} (₹)`}><Input type="number" min={1} inputMode="decimal" className="tabular" value={p[k] || ""} onChange={(e) => set(k, Number(e.target.value))} /></Field>)}
          </div>
        ) : (
          <>
            <Field label="Standard price (₹)"><Input type="number" min={1} inputMode="decimal" className="tabular" value={p[1] || ""} onChange={(e) => set(1, Number(e.target.value))} /></Field>
            <p className="tabular text-sm text-soft">Normal becomes {rupees(preview[0])} and Luxury {rupees(preview[2])}. You can change any amount inside a quote.</p>
          </>
        )}
        <p className="text-xs text-mute">Quotes and events already made keep their amounts.</p>
      </div>
    </Sheet>
  );
}
