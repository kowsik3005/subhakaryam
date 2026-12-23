import { Building2, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { LEVELS, SERVICE_BY_ID } from "../../domain/catalogue";
import { rupees } from "../../domain/format";
import { lineTotal } from "../../domain/money";
import { withExtra, type QuoteLine } from "../../domain/quote";
import { Input, cx } from "../../ui/kit";

/** One service in the quote: level, quantity, price, and what exactly the client wants. */
export function LineEditor({ line, hallName, onChange, onLevel, onRemove }: { line: QuoteLine; hallName?: string; onChange: (p: Partial<QuoteLine>) => void; onLevel: (l: "normal" | "standard" | "luxury") => void; onRemove: () => void }) {
  const [wish, setWish] = useState(!!line.desc || !!line.extra);
  const svc = line.svc ? SERVICE_BY_ID.get(line.svc) : undefined;
  return (
    <div className="rounded-lg border border-line p-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {line.hallId ? (
            <span className="flex items-center gap-2 text-[14.5px] font-semibold text-info"><Building2 className="h-4 w-4 flex-none" />{hallName}</span>
          ) : svc ? (
            <b className="block text-[14.5px] font-semibold">{line.name}</b>
          ) : (
            <Input value={line.name} placeholder="What is it?" aria-label="Service" list="svc-list" onChange={(e) => onChange({ name: e.target.value })} />
          )}
        </div>
        <b className="tabular flex-none pt-0.5 text-[15px] font-semibold">{lineTotal(line) || !svc ? rupees(lineTotal(line)) : "Included"}</b>
        <button type="button" aria-label={`Remove ${line.name || "service"}`} onClick={onRemove} className="-mr-1 -mt-1.5 grid h-9 w-9 flex-none place-items-center rounded-lg text-mute hover:bg-bad-soft hover:text-bad"><X className="h-4 w-4" /></button>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {svc && svc.prices[1] > 0 && (
          <span className="inline-flex overflow-hidden rounded-lg border border-line" role="group" aria-label={`Level of ${line.name}`}>
            {LEVELS.map((l) => (
              <button key={l.key} type="button" aria-pressed={line.level === l.key} onClick={() => onLevel(l.key)} className={cx("min-h-10 px-2.5 text-[13px] font-medium", line.level === l.key ? "bg-brand text-onbrand" : "bg-surface text-soft hover:bg-raised")}>{l.label}</button>
            ))}
          </span>
        )}
        <span className="flex items-center gap-1.5 text-sm text-mute">
          <Input type="number" min={0} step="any" value={line.qty} aria-label={`Quantity of ${line.name}`} className="tabular w-[72px]" onChange={(e) => onChange({ qty: Number(e.target.value), autoQty: false })} />
          ×
          <Input type="number" min={0} value={line.rate || ""} placeholder="₹" aria-label={`Price each for ${line.name}`} className="tabular w-[104px]" onChange={(e) => onChange({ rate: Number(e.target.value) })} />
        </span>
      </div>
      {wish ? (
        <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_150px]">
        <Input autoFocus={!line.desc} value={line.desc} placeholder="What exactly they want: colours, size, flowers, hours…" aria-label={`Wishes for ${line.name}`} onChange={(e) => onChange({ desc: e.target.value })} />
          {(svc?.unit === "event" || !!line.extra) && <Input type="number" min={0} inputMode="numeric" className="tabular" value={line.extra || ""} placeholder="Extra ₹ for this" aria-label={`Extra charge for ${line.name}`} onChange={(e) => onChange(withExtra(line, Math.max(0, Number(e.target.value))))} />}
        </div>
      ) : (
        <button type="button" onClick={() => setWish(true)} className="mt-1 flex min-h-9 items-center gap-1.5 text-[13px] font-medium text-soft hover:text-ink"><Sparkles className="h-3.5 w-3.5" /> Customise</button>
      )}
    </div>
  );
}
