import { Search } from "lucide-react";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { rupees } from "../domain/format";
import { PERIODS, periodRange, type PeriodKey, type Range } from "../domain/ledger";
import { Input, Select, cx } from "./kit";

/** Tab state kept in ?tab= so a link can open a tab and Back works. The first tab is the default. */
export function useTab<T extends string>(tabs: readonly T[]): [T, (t: T) => void] {
  const [params, setParams] = useSearchParams();
  const v = params.get("tab") as T | null;
  const tab = v && tabs.includes(v) ? v : tabs[0];
  const set = (t: T) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        if (t === tabs[0]) n.delete("tab");
        else n.set("tab", t);
        return n;
      },
      { replace: true },
    );
  return [tab, set];
}

export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: readonly (readonly [T, ReactNode])[]; value: T; onChange: (t: T) => void; label: string }) {
  return (
    <nav aria-label={label} className="mt-3 border-b border-line">
      <div className="flex gap-1 overflow-x-auto px-4 sm:px-6" role="tablist">
        {tabs.map(([t, l]) => (
          <button key={t} role="tab" aria-selected={value === t} onClick={() => onChange(t)} className={cx("relative flex items-center gap-1.5 whitespace-nowrap px-2.5 py-3 text-[13.5px] font-medium transition", value === t ? "text-ink" : "text-mute hover:text-ink")}>
            {l}
            {value === t && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-ink" />}
          </button>
        ))}
      </div>
    </nav>
  );
}

export function SearchBox({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <div className={cx("relative min-w-0", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
      <Input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="pl-9" />
    </div>
  );
}

/** Period select plus custom from/to dates. Returns nothing itself; the caller keeps the state. */
export function PeriodPicker({ value, custom, onChange, onCustom, allowed }: { value: PeriodKey; custom: Range; onChange: (k: PeriodKey) => void; onCustom: (r: Range) => void; allowed?: PeriodKey[] }) {
  const opts = PERIODS.filter((p) => !allowed || allowed.includes(p.key));
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Select value={value} onChange={(e) => onChange(e.target.value as PeriodKey)} aria-label="Period" className="w-auto min-w-[150px]">
        {opts.map((p) => (
          <option key={p.key} value={p.key}>
            {p.label}
          </option>
        ))}
      </Select>
      {value === "custom" && (
        <>
          <Input type="date" aria-label="From" value={custom.from} onChange={(e) => onCustom({ ...custom, from: e.target.value })} className="w-auto" />
          <span className="text-sm text-mute">to</span>
          <Input type="date" aria-label="To" value={custom.to} onChange={(e) => onCustom({ ...custom, to: e.target.value })} className="w-auto" />
        </>
      )}
    </div>
  );
}

export const periodLabel = (k: PeriodKey, custom: Range) => {
  if (k === "all") return "All time";
  const r = periodRange(k, custom);
  const f = (d: string) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "…");
  return `${PERIODS.find((p) => p.key === k)?.label} (${f(r.from)} – ${f(r.to)})`;
};

export interface StatItem {
  label: string;
  value: number | string;
  sub?: ReactNode;
  tone?: "ok" | "warn" | "bad";
}
/** A hairline-divided strip of key figures. */
export function StatStrip({ items, className }: { items: StatItem[]; className?: string }) {
  const tone = { ok: "text-ok", warn: "text-warn", bad: "text-bad" };
  return (
    <div className={cx("grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line", items.length >= 4 ? "sm:grid-cols-4" : "sm:grid-cols-3", className)}>
      {items.map((s, i) => (
        <div key={s.label} className={cx("min-w-0 bg-surface px-3.5 py-3", items.length % 2 === 1 && i === items.length - 1 && "col-span-2 sm:col-span-1")}>
          <span className="block truncate text-xs text-mute">{s.label}</span>
          <b className={cx("tabular block truncate text-[17px] font-semibold tracking-tight", s.tone && tone[s.tone], typeof s.value === "number" && s.value < 0 && "text-bad")}>{typeof s.value === "number" ? rupees(s.value) : s.value}</b>
          {s.sub && <span className="block truncate text-[11px] text-mute">{s.sub}</span>}
        </div>
      ))}
    </div>
  );
}

/** Table shell that scrolls sideways inside its card on small screens, never the page. */
export function Table({ head, children, right = [], className }: { head: ReactNode[]; children: ReactNode; right?: number[]; className?: string }) {
  return (
    <div className={cx("overflow-x-auto", className)}>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-mute">
            {head.map((h, i) => (
              <th key={i} className={cx("whitespace-nowrap px-3 py-2.5 font-medium", right.includes(i) && "text-right")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
