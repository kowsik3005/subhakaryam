import { Plus, X } from "lucide-react";
import { hallBusy, list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { SUGGEST_FUNCS } from "../../domain/constants";
import { addDays, fmtShort, rupees } from "../../domain/format";
import { vendorBusyOn } from "../../domain/jobs";
import { splitPlan } from "../../domain/money";
import { vendorFit } from "../../domain/catalogue";
import type { Booking, EventFunction, Instalment, Vendor } from "../../domain/types";
import { Button, Chip, DataList, Empty, Field, Input, Option, cx } from "../../ui/kit";

function RowX({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Remove" className="grid grid-cols-1 h-11 w-11 flex-none place-items-center rounded-lg text-mute hover:bg-bad-soft hover:text-bad">
      <X className="h-4 w-4" />
    </button>
  );
}

/** Programme rows: any function name, its own date, time and guest count. */
export function FunctionsEditor({ value, onChange, defaultDate }: { value: EventFunction[]; onChange: (v: EventFunction[]) => void; defaultDate: string }) {
  const set = (i: number, k: keyof EventFunction, v: string) => onChange(value.map((f, j) => (j === i ? { ...f, [k]: k === "guests" ? Number(v) || 0 : v } : f)));
  return (
    <div className="grid grid-cols-1 gap-3">
      {value.map((f, i) => (
        <div key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-lg border border-line p-2.5 sm:grid-cols-[1.3fr_1fr_.8fr_.7fr_auto] sm:border-0 sm:p-0">
          <Input value={f.name} onChange={(e) => set(i, "name", e.target.value)} list="fn-suggest" placeholder="Function name" aria-label="Function name" />
          <RowX onClick={() => onChange(value.filter((_, j) => j !== i))} />
          <Input type="date" value={f.date} onChange={(e) => set(i, "date", e.target.value)} aria-label="Date" className="sm:order-none" />
          <Input type="time" value={f.time} onChange={(e) => set(i, "time", e.target.value)} aria-label="Time" />
          <Input type="number" min={0} value={f.guests || ""} onChange={(e) => set(i, "guests", e.target.value)} placeholder="Guests" aria-label="Guests" className="col-span-1" />
        </div>
      ))}
      <DataList id="fn-suggest" options={SUGGEST_FUNCS} />
      <div className="flex flex-wrap gap-2">
        {SUGGEST_FUNCS.filter((n) => !value.some((f) => f.name === n)).map((n) => (
          <Chip key={n} onClick={() => onChange([...value, { name: n, time: "", date: defaultDate, guests: 0 }])}>
            + {n}
          </Chip>
        ))}
        <Button type="button" variant="line" size="sm" onClick={() => onChange([...value, { name: "", time: "", date: defaultDate, guests: 0 }])}>
          <Plus /> Other function
        </Button>
      </div>
    </div>
  );
}

const SPLITS: { label: string; pcts: number[]; names: string[] }[] = [
  { label: "One payment", pcts: [100], names: ["Full payment"] },
  { label: "50 / 50", pcts: [50, 50], names: ["Advance", "Balance"] },
  { label: "30 / 40 / 30", pcts: [30, 40, 30], names: ["Advance", "Second instalment", "Balance"] },
  { label: "4 equal parts", pcts: [25, 25, 25, 25], names: ["Advance", "Instalment 2", "Instalment 3", "Balance"] },
];

/** Payment plan with any labels, amounts and dates; shows whether it adds up to the total. */
export function PlanEditor({ total, eventDate, value, onChange }: { total: number; eventDate: string; value: Instalment[]; onChange: (v: Instalment[]) => void }) {
  const sum = value.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const set = (i: number, k: keyof Instalment, v: string) => onChange(value.map((r, j) => (j === i ? { ...r, [k]: k === "amount" ? Number(v) || 0 : v } : r)));
  return (
    <div className="grid grid-cols-1 gap-3">
      <div className={cx("rounded-lg px-3.5 py-2.5 text-sm font-semibold", sum === total ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn")}>
        {sum === total ? `Plan adds up to the total ${rupees(total)}` : `Plan ${rupees(sum)} · total ${rupees(total)} · ${sum < total ? `short by ${rupees(total - sum)}` : `over by ${rupees(sum - total)}`}`}
      </div>
      <div className="flex flex-wrap gap-2">
        {SPLITS.map((s) => (
          <Chip key={s.label} onClick={() => onChange(splitPlan(total, eventDate, s.pcts, s.names, addDays))}>
            {s.label}
          </Chip>
        ))}
      </div>
      <p className="text-xs text-mute">Or type your own: any names, amounts and dates.</p>
      {value.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1.3fr_1fr_1fr_auto]">
          <Input value={r.label} onChange={(e) => set(i, "label", e.target.value)} placeholder="e.g. Advance" aria-label="Instalment name" />
          <RowX onClick={() => onChange(value.filter((_, j) => j !== i))} />
          <Input type="number" min={0} inputMode="numeric" value={r.amount || ""} onChange={(e) => set(i, "amount", e.target.value)} placeholder="₹" aria-label="Amount" className="tabular" />
          <Input type="date" value={r.due} onChange={(e) => set(i, "due", e.target.value)} aria-label="Due date" />
        </div>
      ))}
      <Button type="button" variant="line" size="sm" className="justify-self-start" onClick={() => onChange([...value, { label: `Instalment ${value.length + 1}`, amount: Math.max(0, total - sum), due: "" }])}>
        <Plus /> Add instalment
      </Button>
    </div>
  );
}

/** Hall list with live availability for the date. "" means the customer's own venue. */
export function HallPicker({ date, guests, selected, exceptBooking, onPick }: { date: string; guests: number; selected: string; exceptBooking: string; onPick: (id: string) => void }) {
  const { db } = useStore();
  const halls = list(db, "halls").sort((a, b) => a.area.localeCompare(b.area) || a.name.localeCompare(b.name));
  if (!halls.length) return <Empty>No halls saved yet. Add them in People › Halls.</Empty>;
  return (
    <div className="grid grid-cols-1 gap-2">
      {halls.map((h) => {
        const busy = date ? hallBusy(db, h.id, date, exceptBooking) : undefined;
        const small = h.capacity > 0 && guests > h.capacity;
        const who = busy && db.bookings[busy.bookingId]?.customer?.name;
        return (
          <Option
            key={h.id}
            selected={selected === h.id}
            disabled={!!busy}
            onClick={() => onPick(h.id)}
            title={h.name}
            sub={`${h.area} · up to ${h.capacity || "?"} guests · ${h.ac}`}
            status={busy ? `Taken${who ? ` · ${who}` : ""}` : !date ? "Set a date to check" : small ? "Free, but smaller than the guest count" : `Free on ${fmtShort(date)}`}
            statusTone={busy ? "bad" : !date || small ? "warn" : "ok"}
          />
        );
      })}
    </div>
  );
}

/** Vendors in the service's category first, with whether each is free on the date. */
export function VendorPicker({ b, date, dates, cat, svc, selected, index, onPick }: { b: Booking; date: string; dates: string[]; cat: string; svc?: string; selected: string; index: number; onPick: (id: string) => void }) {
  const { db } = useStore();
  const fit = (v: Vendor) => vendorFit(v, svc, cat);
  const vs = list(db, "vendors").sort((x, y) => fit(y) - fit(x) || Number(x.backup) - Number(y.backup) || y.score - x.score);
  const same = vs.filter((v) => fit(v) > 0);
  const other = vs.filter((v) => !fit(v));
  const one = (v: (typeof vs)[number]) => {
    const busy = vendorBusyOn(db, v.id, dates, b.id);
    // Other lines in this same booking already using this vendor (fine, but worth knowing — not a blank "Free").
    const here = b.items.filter((it, idx) => idx !== index && it.vendorId === v.id);
    return (
      <Option
        key={v.id}
        selected={selected === v.id}
        onClick={() => onPick(v.id)}
        title={
          <>
            {v.name} {v.backup && <span className="ml-1 rounded-full bg-raised px-2 py-0.5 text-[11px] text-soft">Backup</span>}
          </>
        }
        sub={[fit(v) === 2 ? "Gives this service" : v.cat, v.score ? `score ${v.score}` : "", v.rate ? `usually ${rupees(v.rate)}/${v.unit || "event"}` : ""].filter(Boolean).join(" · ")}
        status={
          busy.length
            ? `Busy: ${busy.map((o) => o.customer?.name).join(", ")}`
            : here.length
              ? `Already doing ${[...new Set(here.map((it) => (it.fn === "Whole event" ? it.name : it.fn)))].join(", ")} for this event`
              : !date
                ? undefined
                : `Free on ${fmtShort(date)}`
        }
        statusTone={busy.length ? "bad" : here.length ? "warn" : "ok"}
      />
    );
  };
  if (!vs.length) return <Empty>No vendors saved yet. Add them in People.</Empty>;
  return (
    <div className="grid grid-cols-1 gap-2">
      {same.map(one)}
      {other.length > 0 && (
        <details className="group" open={!same.length}>
          <summary className="cursor-pointer py-1.5 text-sm font-semibold text-soft">Other vendors ({other.length})</summary>
          <div className="mt-2 grid grid-cols-1 gap-2">{other.map(one)}</div>
        </details>
      )}
    </div>
  );
}

export { Field };
