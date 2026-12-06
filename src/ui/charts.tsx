import { useState } from "react";
import { rupees } from "../domain/format";
import type { MonthRow } from "../domain/finance";
import { cx } from "./kit";

const MONTH = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short" });
const MONTH_LONG = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

/** Compact Indian notation for axis labels: 1.2L, 45k. */
export function short(n: number) {
  const a = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  if (a >= 1e7) return `${sign}${+(a / 1e7).toFixed(1)}Cr`;
  if (a >= 1e5) return `${sign}${+(a / 1e5).toFixed(1)}L`;
  if (a >= 1e3) return `${sign}${Math.round(a / 1e3)}k`;
  return `${sign}${Math.round(a)}`;
}

function niceMax(v: number) {
  if (v <= 0) return 1000;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v)!;
}

/**
 * Revenue vs costs per month: two thin bars per month on one axis, profit in the tooltip and
 * the table view. Revenue and cost follow the event's month (see finance.monthly).
 */
export function MonthlyChart({ rows }: { rows: MonthRow[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const max = niceMax(Math.max(...rows.map((r) => Math.max(r.revenue, r.cost))));
  const ticks = [max, max / 2, 0];
  const h = (v: number) => `${Math.max(0, (v / max) * 100)}%`;
  const empty = rows.every((r) => !r.revenue && !r.cost);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-soft">
        <span className="flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-sm bg-s1" /> Revenue
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-sm bg-s2" /> Costs
        </span>
        <button type="button" className="ml-auto text-[13px] font-medium text-soft underline-offset-2 hover:text-ink hover:underline" onClick={() => setTable((t) => !t)}>
          {table ? "Show chart" : "Show table"}
        </button>
      </div>
      {table ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <thead className="text-left text-xs text-mute">
              <tr>
                <th className="py-1.5 font-medium">Month</th>
                <th className="py-1.5 text-right font-medium">Revenue</th>
                <th className="py-1.5 text-right font-medium">Costs</th>
                <th className="py-1.5 text-right font-medium">Profit</th>
              </tr>
            </thead>
            <tbody className="tabular">
              {rows.map((r) => (
                <tr key={r.month} className="border-t border-line">
                  <td className="py-2">{MONTH_LONG(r.month)}</td>
                  <td className="py-2 text-right">{rupees(r.revenue)}</td>
                  <td className="py-2 text-right">{rupees(r.cost)}</td>
                  <td className={cx("py-2 text-right font-semibold", r.profit < 0 && "text-bad")}>{rupees(r.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <div className="relative ml-9 h-44">
            {ticks.map((t, i) => (
              <div key={i} className="absolute inset-x-0 border-t border-line/70" style={{ top: `${(i / (ticks.length - 1)) * 100}%` }}>
                <span className="tabular absolute -left-9 -top-2 w-8 text-right text-[11px] text-mute">{short(t)}</span>
              </div>
            ))}
            <div className="absolute inset-0 flex">
              {rows.map((r, i) => (
                <button
                  key={r.month}
                  type="button"
                  aria-label={`${MONTH_LONG(r.month)}: revenue ${rupees(r.revenue)}, costs ${rupees(r.cost)}, profit ${rupees(r.profit)}`}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                  onClick={() => setHover(hover === i ? null : i)}
                  className={cx("relative flex h-full flex-1 items-end justify-center gap-[2px] rounded-sm transition-colors", hover === i && "bg-raised/80")}
                >
                  <span className="w-[min(14px,30%)] rounded-t-[4px] bg-s1" style={{ height: h(r.revenue) }} />
                  <span className="w-[min(14px,30%)] rounded-t-[4px] bg-s2" style={{ height: h(r.cost) }} />
                </button>
              ))}
            </div>
            {hover != null && (
              <div
                className="pointer-events-none absolute top-1 z-10 w-44 rounded-lg border border-line bg-surface p-2.5 text-xs shadow-pop"
                style={{ left: `clamp(0px, calc(${((hover + 0.5) / rows.length) * 100}% - 88px), calc(100% - 176px))` }}
              >
                <b className="mb-1 block text-[13px] font-semibold">{MONTH_LONG(rows[hover].month)}</b>
                <Row label="Revenue" value={rows[hover].revenue} dot="bg-s1" />
                <Row label="Costs" value={rows[hover].cost} dot="bg-s2" />
                <div className="mt-1 border-t border-line pt-1">
                  <Row label="Profit" value={rows[hover].profit} bold />
                </div>
              </div>
            )}
          </div>
          <div className="ml-9 mt-1.5 flex">
            {rows.map((r) => (
              <span key={r.month} className="flex-1 text-center text-[11px] text-mute">
                {MONTH(r.month)}
              </span>
            ))}
          </div>
          {empty && <p className="absolute inset-x-0 top-16 ml-9 text-center text-sm text-mute">No events in these months yet.</p>}
        </div>
      )}
    </div>
  );
}

function Row({ label, value, dot, bold }: { label: string; value: number; dot?: string; bold?: boolean }) {
  return (
    <div className="flex items-center gap-1.5 py-0.5">
      {dot && <i className={cx("h-2 w-2 rounded-sm", dot)} />}
      <span className="flex-1 text-soft">{label}</span>
      <span className={cx("tabular", bold && "font-semibold", value < 0 && "text-bad")}>{rupees(value)}</span>
    </div>
  );
}
