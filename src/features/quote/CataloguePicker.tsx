import { Check, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { LEVELS, SERVICE_BY_ID, SERVICE_GROUPS, SERVICES, suggestedFor, type Level, type Service } from "../../domain/catalogue";
import { rupees } from "../../domain/format";
import { lineTotal } from "../../domain/money";
import { autoQty, estimateRange, priceAt, pricesOf, toggleService, type QuoteLine } from "../../domain/quote";
import type { CatalogueItem } from "../../domain/types";
import { Button, Chip, Empty, Input, Sheet, cx } from "../../ui/kit";

const UNIT: Record<Service["unit"], string> = { event: "", plate: "plate", guest: "guest", person: "person", piece: "piece", hour: "hour", session: "session", room: "room" };
const FIRST = "first";
const OWN = "own";

/**
 * Tap a price to add that service at that level; tap it again to take it out. Made to be used
 * while sitting with the client: the approximate total moves with every tap.
 */
export function CataloguePicker<T extends QuoteLine>({ fn, eventType, guests, lines, onChange, onClose, onDone = onClose, doneLabel = "Done", busy }: { fn: string; eventType: string; guests: number; lines: T[]; onChange: (lines: (T | QuoteLine)[]) => void; onClose: () => void; onDone?: () => void; doneLabel?: string; busy?: boolean }) {
  const { db } = useStore();
  const [group, setGroup] = useState(FIRST);
  const [q, setQ] = useState("");
  const prices = useMemo(() => list(db, "catalogue"), [db]);
  const own = useMemo(() => prices.filter((c) => !SERVICES.some((s) => s.name.toLowerCase() === c.name.trim().toLowerCase())), [prices]);
  const needle = q.trim().toLowerCase();
  const ids = useMemo(() => suggestedFor(fn === "Whole event" ? "" : fn, eventType), [fn, eventType]);
  const shown = needle
    ? SERVICES.filter((s) => s.name.toLowerCase().includes(needle) || s.cat.toLowerCase().includes(needle))
    : group === FIRST
      ? ids.map((id) => SERVICE_BY_ID.get(id)!).filter(Boolean)
      : SERVICES.filter((s) => s.group === group);
  const ownShown = needle ? own.filter((c) => c.name.toLowerCase().includes(needle)) : group === OWN ? own : [];
  const here = lines.filter((i) => i.fn === fn);
  const total = here.reduce((s, i) => s + lineTotal(i), 0);
  const [lo, hi] = estimateRange(total);
  const info = SERVICE_GROUPS.find((g) => g.id === group);
  const count = (g: string) => here.filter((i) => i.svc && SERVICE_BY_ID.get(i.svc)?.group === g).length;
  const addOwn = (c: CatalogueItem) => {
    const k = lines.findIndex((i) => !i.svc && i.name === c.name && i.fn === fn);
    onChange(k >= 0 ? lines.filter((_, j) => j !== k) : [...lines, { name: c.name, cat: c.cat, desc: "", qty: /plate|person/i.test(c.name) && guests ? guests : 1, rate: c.rate, fn, vendorId: "", cost: 0 }]);
  };

  return (
    <Sheet
      open
      onClose={onClose}
      wide
      title={fn === "Whole event" ? "Choose services" : `Choose services for ${fn}`}
      sub={guests ? `Plates, chairs and staff are counted for ${guests} guests` : "Set the guest count to count plates and chairs"}
      footer={
        <div className="flex w-full items-center gap-3">
          <span className="min-w-0 flex-1" aria-live="polite">
            <b className="tabular block text-lg font-semibold leading-tight">About {rupees(total)}</b>
            <span className="tabular block truncate text-xs text-soft">{total ? `${here.length} services · between ${rupees(lo)} and ${rupees(hi)}` : "Nothing chosen yet"}</span>
          </span>
          <Button size="lg" onClick={onDone} disabled={busy}>{busy ? "Saving…" : doneLabel}</Button>
        </div>
      }
    >
      <div className="sticky -top-2 z-10 -mx-5 bg-surface px-5 pb-2 pt-1">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
          <Input className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search all services" aria-label="Search all services" />
        </div>
        {!needle && (
          <div className="-mx-5 mt-2 flex gap-1.5 overflow-x-auto px-5 pb-1">
            <Chip active={group === FIRST} onClick={() => setGroup(FIRST)}>Usually needed</Chip>
            {SERVICE_GROUPS.map((g) => (
              <Chip key={g.id} active={group === g.id} onClick={() => setGroup(g.id)}>
                {g.title}{count(g.id) > 0 && ` (${count(g.id)})`}
              </Chip>
            ))}
            {own.length > 0 && <Chip active={group === OWN} onClick={() => setGroup(OWN)}>Your other services</Chip>}
          </div>
        )}
      </div>
      {info && !needle && (
        <p className="mb-2 rounded-lg bg-raised px-3 py-2 text-[12.5px] text-soft">
          <b>Normal:</b> {info.levels[0]} · <b>Standard:</b> {info.levels[1]} · <b>Luxury:</b> {info.levels[2]}
        </p>
      )}
      <div className="divide-y divide-line">
        {shown.map((s) => {
          const p = pricesOf(s, prices);
          const line = here.find((i) => i.svc === s.id);
          const qty = line?.qty ?? autoQty(s, guests);
          const free = !p.prices[1];
          return (
            <div key={s.id} className="py-3">
              <div className="mb-1.5 flex items-baseline gap-2">
                <b className="min-w-0 flex-1 text-[14.5px] font-semibold">{s.name}</b>
                <span className="flex-none text-xs text-mute">
                  {!free && !p.own && <span className="text-warn">starting price</span>}
                  {UNIT[s.unit] && `${!p.own ? " · " : ""}× ${qty} ${UNIT[s.unit]}${qty === 1 ? "" : "s"}`}
                </span>
              </div>
              {free ? (
                <LevelButton on={!!line} label="Included" price="No charge" onClick={() => onChange(toggleService(lines, s, "standard", fn, guests, prices))} name={s.name} />
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  {LEVELS.map(({ key, label }) => {
                    const each = priceAt(p.prices, key as Level);
                    return <LevelButton key={key} on={line?.level === key} name={s.name} label={label} price={rupees(each * qty)} sub={UNIT[s.unit] && qty > 1 ? `${rupees(each)} each` : undefined} onClick={() => onChange(toggleService(lines, s, key, fn, guests, prices))} />;
                  })}
                </div>
              )}
            </div>
          );
        })}
        {ownShown.map((c) => {
          const on = here.some((i) => !i.svc && i.name === c.name);
          return (
            <div key={c.id} className="flex items-center gap-3 py-3">
              <span className="min-w-0 flex-1"><b className="block text-[14.5px] font-semibold">{c.name}</b><span className="text-xs text-mute">{c.cat}</span></span>
              <LevelButton on={on} name={c.name} label={on ? "Added" : "Add"} price={rupees(c.rate)} onClick={() => addOwn(c)} />
            </div>
          );
        })}
      </div>
      {!shown.length && !ownShown.length && <Empty>No service matches "{q}". Close this and use "Something else" to type your own.</Empty>}
    </Sheet>
  );
}

function LevelButton({ on, name, label, price, sub, onClick }: { on: boolean; name: string; label: string; price: string; sub?: string; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} aria-label={`${name}, ${label}, ${price}`} onClick={onClick} className={cx("press min-h-[52px] rounded-lg border px-2 py-1.5 text-center", on ? "border-brand bg-brand text-onbrand" : "border-line bg-surface hover:border-gold")}>
      <span className="flex items-center justify-center gap-1 text-[12px] font-medium">{on && <Check className="h-3.5 w-3.5" />}{label}</span>
      <b className="tabular block text-[14px] font-semibold leading-tight">{price}</b>
      {sub && <span className={cx("tabular block text-[11px]", on ? "opacity-85" : "text-mute")}>{sub}</span>}
    </button>
  );
}
