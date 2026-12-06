import { LayoutGrid, List, Plus, Search, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { list, venueName } from "../../data/selectors";
import { useStore } from "../../data/store";
import { EVENT_STATUS, eventStatus, type EventStatus } from "../../domain/eventStatus";
import { financeOf, PAYMENT_STATUS_LABEL, paymentStatus, type EventFinance, type PaymentStatus } from "../../domain/finance";
import { fmtShort, rupees, today } from "../../domain/format";
import type { Booking } from "../../domain/types";
import { PageHead } from "../../layout/Shell";
import { Button, Chip, Empty, Input, Pill, Progress, Select, cx } from "../../ui/kit";

type StatusFilter = "open" | EventStatus | "all";
const STATUS_FILTERS: [StatusFilter, string][] = [
  ["open", "Open"],
  ["upcoming", "Upcoming"],
  ["completed", "Completed"],
  ["draft", "Drafts"],
  ["finished", "Closed"],
  ["cancelled", "Cancelled"],
  ["all", "All"],
];
type When = "any" | "next30" | "thisMonth" | "nextMonth" | "past" | "custom";
type Sort = "date" | "dateDesc" | "value" | "balance" | "profit" | "created";
const OPEN: EventStatus[] = ["upcoming", "today", "inProgress", "completed", "undated"];

function readView(): "grid" | "list" {
  try {
    return localStorage.getItem("ne-events-view") === "list" ? "list" : "grid";
  } catch {
    return "grid";
  }
}

const monthOf = (offset: number) => {
  const d = new Date();
  const x = new Date(d.getFullYear(), d.getMonth() + offset, 1);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`;
};

export default function Events() {
  const { db, canEdit } = useStore();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = (STATUS_FILTERS.some(([k]) => k === params.get("status")) ? params.get("status") : "open") as StatusFilter;
  const setStatus = (s: StatusFilter) => setParams(s === "open" ? {} : { status: s }, { replace: true });
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [pay, setPay] = useState<PaymentStatus | "">("");
  const [when, setWhen] = useState<When>("any");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<Sort>("date");
  const [view, setViewState] = useState(readView);
  const [showFilters, setShowFilters] = useState(false);
  const setView = (v: "grid" | "list") => {
    setViewState(v);
    try {
      localStorage.setItem("ne-events-view", v);
    } catch {
      /* per-browser convenience only */
    }
  };
  const now = today();
  const all = list(db, "bookings");
  const types = [...new Set(all.map((b) => b.type).filter(Boolean))].sort();
  const rows = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const inWhen = (b: Booking) => {
      if (when === "any") return true;
      if (!b.date) return false;
      if (when === "next30") return b.date >= now && b.date <= new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
      if (when === "thisMonth") return b.date.startsWith(monthOf(0));
      if (when === "nextMonth") return b.date.startsWith(monthOf(1));
      if (when === "past") return b.date < now;
      return (!from || b.date >= from) && (!to || b.date <= to);
    };
    const out = all
      .map((b) => ({ b, f: financeOf(db, b), st: eventStatus(b, now) }))
      .filter(({ b, f, st }) => {
        if (status === "open" ? !OPEN.includes(st) : status === "upcoming" ? !["upcoming", "today", "inProgress"].includes(st) : status !== "all" && st !== status) return false;
        if (type && b.type !== type) return false;
        if (pay && paymentStatus(f) !== pay) return false;
        if (!inWhen(b)) return false;
        return !ql || [b.code, b.customer?.name, b.customer?.phone, b.type, b.title, venueName(db, b)].join(" ").toLowerCase().includes(ql);
      });
    const by: Record<Sort, (a: (typeof out)[number], c: (typeof out)[number]) => number> = {
      date: (a, c) => (a.b.date || "9").localeCompare(c.b.date || "9"),
      dateDesc: (a, c) => (c.b.date || "").localeCompare(a.b.date || ""),
      value: (a, c) => c.f.contract - a.f.contract,
      balance: (a, c) => c.f.clientBalance - a.f.clientBalance,
      profit: (a, c) => c.f.expectedProfit - a.f.expectedProfit,
      created: (a, c) => (c.b.createdAt || "").localeCompare(a.b.createdAt || ""),
    };
    return out.sort(by[sort]);
  }, [all, db, q, type, pay, when, from, to, sort, status, now]);

  const totals = rows.reduce((s, r) => ({ contract: s.contract + r.f.contract, received: s.received + r.f.received, profit: s.profit + r.f.expectedProfit }), { contract: 0, received: 0, profit: 0 });
  const filtersOn = [type, pay, when !== "any"].filter(Boolean).length;
  const clear = () => {
    setType("");
    setPay("");
    setWhen("any");
    setFrom("");
    setTo("");
    setQ("");
  };

  return (
    <div className="animate-in">
      <PageHead
        title="Events"
        sub={`${rows.length} shown · ${rupees(totals.contract)} value · ${rupees(totals.received)} received`}
        action={
          canEdit && (
            <Button onClick={() => nav("/new")}>
              <Plus /> New event
            </Button>
          )
        }
      />
      <div className="grid grid-cols-1 gap-3 px-4 pt-3 sm:px-6">
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
            <Input className="pl-9" placeholder="Search client, phone, booking no., venue" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search events" />
          </div>
          <Button variant={showFilters || filtersOn ? "dark" : "line"} onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}>
            <SlidersHorizontal /> <span className="hidden sm:inline">Filters</span>
            {filtersOn > 0 && <span className="tabular">{filtersOn}</span>}
          </Button>
          <div className="hidden rounded-lg border border-line bg-surface p-0.5 sm:flex" role="group" aria-label="View">
            <button type="button" aria-pressed={view === "grid"} title="Cards" onClick={() => setView("grid")} className={cx("grid h-9 w-9 place-items-center rounded-md", view === "grid" ? "bg-raised text-ink" : "text-mute")}>
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button type="button" aria-pressed={view === "list"} title="Table" onClick={() => setView("list")} className={cx("grid h-9 w-9 place-items-center rounded-md", view === "list" ? "bg-raised text-ink" : "text-mute")}>
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {STATUS_FILTERS.map(([k, l]) => (
            <Chip key={k} active={status === k} onClick={() => setStatus(k)}>
              {l}
              {k === "draft" && all.some((b) => b.draft && b.status === "active") ? ` · ${all.filter((b) => b.draft && b.status === "active").length}` : ""}
            </Chip>
          ))}
        </div>

        {showFilters && (
          <div className="card grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-4">
            <label className="label">
              Event type
              <Select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="">All types</option>
                {types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            </label>
            <label className="label">
              Payment
              <Select value={pay} onChange={(e) => setPay(e.target.value as PaymentStatus | "")}>
                <option value="">Any</option>
                {(["unpaid", "partial", "paid", "overpaid", "none"] as PaymentStatus[]).map((p) => (
                  <option key={p} value={p}>
                    {PAYMENT_STATUS_LABEL[p]}
                  </option>
                ))}
              </Select>
            </label>
            <label className="label">
              Date
              <Select value={when} onChange={(e) => setWhen(e.target.value as When)}>
                <option value="any">Any date</option>
                <option value="next30">Next 30 days</option>
                <option value="thisMonth">This month</option>
                <option value="nextMonth">Next month</option>
                <option value="past">Past</option>
                <option value="custom">Between dates…</option>
              </Select>
            </label>
            <label className="label">
              Sort by
              <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                <option value="date">Date (soonest first)</option>
                <option value="dateDesc">Date (latest first)</option>
                <option value="value">Contract value</option>
                <option value="balance">Balance to collect</option>
                <option value="profit">Expected profit</option>
                <option value="created">Recently created</option>
              </Select>
            </label>
            {when === "custom" && (
              <div className="grid grid-cols-2 gap-3 sm:col-span-2">
                <label className="label">
                  From
                  <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
                </label>
                <label className="label">
                  To
                  <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
                </label>
              </div>
            )}
            {(filtersOn > 0 || q) && (
              <Button variant="ghost" size="sm" className="justify-self-start sm:col-span-4" onClick={clear}>
                Clear filters
              </Button>
            )}
          </div>
        )}

        {rows.length === 0 ? (
          <Empty>
            {all.length ? "No events match these filters." : "No events yet."}{" "}
            {all.length ? (
              <button type="button" className="font-medium text-ink underline" onClick={() => (clear(), setStatus("all"))}>
                Show all
              </button>
            ) : (
              canEdit && (
                <Link to="/new" className="font-medium text-ink underline">
                  Create the first event
                </Link>
              )
            )}
          </Empty>
        ) : view === "list" ? (
          <div className="card -mx-0 overflow-x-auto">
            <table className="w-full min-w-[880px] text-sm">
              <thead className="text-left text-xs text-mute">
                <tr className="border-b border-line">
                  <th className="px-4 py-2.5 font-medium">Event</th>
                  <th className="py-2.5 font-medium">Date</th>
                  <th className="py-2.5 font-medium">Status</th>
                  <th className="py-2.5 text-right font-medium">Quotation</th>
                  <th className="py-2.5 text-right font-medium">Received</th>
                  <th className="py-2.5 text-right font-medium">Pending</th>
                  <th className="py-2.5 text-right font-medium">Est. costs</th>
                  <th className="px-4 py-2.5 text-right font-medium">Exp. profit</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {rows.map(({ b, f, st }) => (
                  <tr key={b.id} className="cursor-pointer border-b border-line last:border-0 hover:bg-raised/60" onClick={() => nav(`/event/${b.id}`)}>
                    <td className="max-w-[240px] px-4 py-2.5">
                      <Link to={`/event/${b.id}`} className="block truncate font-medium" onClick={(e) => e.stopPropagation()}>
                        {b.title || b.customer.name}
                      </Link>
                      <span className="block truncate text-xs text-mute">
                        {b.title ? `${b.customer.name} · ` : ""}
                        {b.type} · {b.code}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-2.5">{b.date ? fmtShort(b.date) : "—"}</td>
                    <td className="py-2.5">
                      <Pill tone={EVENT_STATUS[st].tone}>{EVENT_STATUS[st].label}</Pill>
                    </td>
                    <td className="py-2.5 text-right">{rupees(f.contract)}</td>
                    <td className="py-2.5 text-right text-ok">{rupees(f.received)}</td>
                    <td className={cx("py-2.5 text-right", f.clientBalance > 0 && "text-warn")}>{rupees(Math.max(0, f.clientBalance))}</td>
                    <td className="py-2.5 text-right">{rupees(f.expectedCost)}</td>
                    <td className={cx("px-4 py-2.5 text-right font-semibold", f.expectedProfit < 0 && "text-bad")}>{rupees(f.expectedProfit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {rows.map(({ b, f, st }) => (
              <EventCard key={b.id} b={b} f={f} st={st} venue={venueName(db, b)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function EventCard({ b, f, st, venue }: { b: Booking; f: EventFinance; st: EventStatus; venue: string }) {
  const ps = paymentStatus(f);
  return (
    <Link to={`/event/${b.id}`} className={cx("card grid min-w-0 grid-cols-1 gap-3 p-4 transition hover:border-mute/50", b.draft && "border-dashed")}>
      <div className="flex items-start gap-2">
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[15px] font-semibold">{b.title || b.customer?.name || "Event"}</b>
          <span className="block truncate text-[13px] text-soft">
            {b.title ? `${b.customer.name} · ` : ""}
            {b.type} · {b.date ? fmtShort(b.date) : "no date"}
            {venue && ` · ${venue}`}
          </span>
        </span>
        <Pill tone={EVENT_STATUS[st].tone}>{EVENT_STATUS[st].label}</Pill>
      </div>
      <div>
        <div className="mb-1 flex justify-between text-xs text-mute">
          <span>{f.contract > 0 ? PAYMENT_STATUS_LABEL[ps] : "No price yet"}</span>
          <span className="tabular">
            {rupees(f.received)} of {rupees(f.contract)}
          </span>
        </div>
        <Progress tone="ok" value={f.contract ? (f.received / f.contract) * 100 : 0} />
      </div>
      <dl className="tabular grid grid-cols-3 gap-2 border-t border-line pt-2.5 text-xs">
        <div>
          <dt className="text-mute">Pending</dt>
          <dd className={cx("text-sm font-semibold", f.clientBalance > 0 && "text-warn")}>{rupees(Math.max(0, f.clientBalance))}</dd>
        </div>
        <div>
          <dt className="text-mute">Est. costs</dt>
          <dd className="text-sm font-semibold">{rupees(f.expectedCost)}</dd>
        </div>
        <div>
          <dt className="text-mute">Exp. profit</dt>
          <dd className={cx("text-sm font-semibold", f.expectedProfit < 0 && "text-bad")}>{rupees(f.expectedProfit)}</dd>
        </div>
      </dl>
    </Link>
  );
}
