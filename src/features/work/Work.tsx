import { AlertTriangle, CalendarDays, Check, ChevronLeft, ChevronRight, Download, MapPin, MessageCircle, Phone } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useOps } from "../../data/ops";
import { useStore } from "../../data/store";
import { VENDOR_STATUS } from "../../domain/constants";
import { addDays, fmtLong, fmtShort, today, waLink } from "../../domain/format";
import { allJobs, dayEvents, eventDates, eventName, groupJobs, isWholeEvent, jobSheetText, vendorClashes, type Clash, type Job, type JobState } from "../../domain/jobs";
import type { VendorStatus } from "../../domain/types";
import { PageHead } from "../../layout/Shell";
import { downloadCsv } from "../../lib/export";
import { Button, Chip, Empty, Input, LinkButton, Pill, Select, cx } from "../../ui/kit";
import { SearchBox, StatStrip, Tabs, useTab } from "../../ui/page";
import { ServiceSheet } from "../event/sheets";

const TABS = ["day", "jobs", "clashes"] as const;
type View = "event" | "who" | "lead";
type OpenJob = (j: Job) => void;

/** Every event's work in one place: one day across all events, every vendor job, and same-day clashes. */
export default function Work() {
  const { db } = useStore();
  const [tab, setTab] = useTab(TABS);
  const [open, setOpen] = useState<Job | null>(null);
  const on = today();
  const jobs = useMemo(() => allJobs(db), [db]);
  const clashes = useMemo(() => vendorClashes(jobs, on), [jobs, on]);
  const waiting = jobs.filter((j) => j.state !== "ready" && (!j.dates.length || j.dates[j.dates.length - 1] >= on)).length;
  // Always hand the sheet the current record, so it never saves over a newer change.
  const b = open && db.bookings[open.b.id];

  return (
    <div className="animate-in">
      <PageHead title="Work plan" sub="Every event, vendor and assignment, across all your projects." />
      <Tabs
        label="Work plan sections"
        value={tab}
        onChange={setTab}
        tabs={[
          ["day", "Day by day"],
          ["jobs", <>All vendor jobs {waiting > 0 && <Pill tone="warn">{waiting}</Pill>}</>],
          ["clashes", <>Clashes {clashes.length > 0 && <Pill tone="bad">{clashes.length}</Pill>}</>],
        ]}
      />
      <div className="px-4 pb-8 pt-4 sm:px-6">
        {tab === "day" && <Day jobs={jobs} clashes={clashes} onOpen={setOpen} onClashes={() => setTab("clashes")} />}
        {tab === "jobs" && <Jobs jobs={jobs} onOpen={setOpen} />}
        {tab === "clashes" && <Clashes clashes={clashes} onOpen={setOpen} />}
      </div>
      {open && b && <ServiceSheet b={b} index={open.index} open onClose={() => setOpen(null)} />}
    </div>
  );
}

/* ---------- Day by day ---------- */

function Day({ jobs, clashes, onOpen, onClashes }: { jobs: Job[]; clashes: Clash[]; onOpen: OpenJob; onClashes: () => void }) {
  const { db } = useStore();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<View>("event");
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.get("date") || "") ? params.get("date")! : today();
  const go = (d: string) => d && setParams((p) => { const n = new URLSearchParams(p); n.set("date", d); return n; }, { replace: true });
  const events = useMemo(() => dayEvents(db, jobs, date), [db, jobs, date]);
  const perDay = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of Object.values(db.bookings)) if (!b.draft && b.status === "active") for (const d of eventDates(b)) m.set(d, (m.get(d) || 0) + 1);
    return m;
  }, [db.bookings]);
  const dayJobs = events.flatMap((e) => e.jobs);
  const open = dayJobs.filter((j) => j.state === "open").length;
  const wait = dayJobs.filter((j) => j.state === "waiting").length;
  const vendors = new Set(dayJobs.map((j) => j.payeeId).filter(Boolean)).size;
  const dayClashes = clashes.filter((c) => c.date === date);
  const next = [...perDay.keys()].filter((d) => d > date).sort()[0];
  const strip = Array.from({ length: 14 }, (_, k) => addDays(date, k - 3));

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="line" aria-label="Previous day" onClick={() => go(addDays(date, -1))}><ChevronLeft /></Button>
        <Input type="date" value={date} onChange={(e) => go(e.target.value)} className="w-auto" aria-label="Day" />
        <Button variant="line" aria-label="Next day" onClick={() => go(addDays(date, 1))}><ChevronRight /></Button>
        {date !== today() && <Button variant="line" onClick={() => go(today())}>Today</Button>}
        {next && <Button variant="line" onClick={() => go(next)}><CalendarDays /> Next event day</Button>}
      </div>
      <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
        {strip.map((d) => {
          const n = perDay.get(d) || 0;
          const x = new Date(`${d}T00:00:00`);
          return (
            <button key={d} type="button" onClick={() => go(d)} aria-pressed={d === date} aria-label={`${fmtLong(d)}, ${n} event${n === 1 ? "" : "s"}`} className={cx("grid min-w-[52px] flex-1 justify-items-center rounded-lg border px-1 py-1.5 text-center", d === date ? "border-brand bg-brand text-onbrand" : n ? "border-gold/60 bg-gold-soft" : "border-line bg-surface text-mute")}>
              <span className="text-[11px]">{x.toLocaleDateString("en-IN", { weekday: "short" })}</span>
              <b className="text-[15px] leading-tight">{x.getDate()}</b>
              <span className="whitespace-nowrap text-[11px] font-semibold">{n || "–"}{n > 0 && <span className="max-sm:hidden"> event{n > 1 ? "s" : ""}</span>}</span>
            </button>
          );
        })}
      </div>

      <h2 className="mt-5 font-display text-[19px] font-semibold">{fmtLong(date)}</h2>
      {!events.length ? (
        <div className="mt-3"><Empty>No event on this day.{next && ` The next one is on ${fmtShort(next)}.`}</Empty></div>
      ) : (
        <>
          <StatStrip
            className="mt-3"
            items={[
              { label: "Events", value: `${events.length}`, sub: `${events.reduce((s, e) => s + e.functions.length, 0)} functions` },
              { label: "Vendors and halls", value: `${vendors}`, sub: `${dayJobs.length} jobs` },
              { label: "Nobody assigned", value: `${open}`, tone: open ? "bad" : "ok" },
              { label: "Not confirmed", value: `${wait}`, tone: wait ? "warn" : "ok" },
            ]}
          />
          {dayClashes.length > 0 && (
            <button type="button" onClick={onClashes} className="mt-3 flex w-full items-center gap-2 rounded-lg bg-bad-soft px-3.5 py-2.5 text-left text-sm font-semibold text-bad">
              <AlertTriangle className="h-4 w-4 flex-none" /> {dayClashes.map((c) => c.name).join(", ")} on more than one event this day. Check
            </button>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {([["event", "By event"], ["who", "By vendor"], ["lead", "By our person"]] as const).map(([k, l]) => (
              <Chip key={k} active={view === k} onClick={() => setView(k)}>{l}</Chip>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            {view === "event"
              ? events.map((e) => (
                  <Block
                    key={e.b.id}
                    title={<Link to={`/event/${e.b.id}`} className="hover:underline">{eventName(e.b)}</Link>}
                    sub={[e.b.type, e.b.code].filter(Boolean).join(" · ")}
                    action={<Contact phone={e.b.customer.phone} name={eventName(e.b)} text={`Namaskaram ${e.b.customer.name} garu, this is ${db.settings.name}.`} />}
                  >
                    {e.functions.length > 0 && (
                      <ul className="grid grid-cols-1 gap-1 border-b border-line bg-raised/50 px-4 py-2.5 text-[13px]">
                        {e.functions.map((f, k) => (
                          <li key={k} className="flex gap-2">
                            <b className="tabular w-11 flex-none">{f.time || "–"}</b>
                            <span className="min-w-0"><b>{f.name}</b><span className="text-soft">{[f.guests ? ` · ${f.guests} guests` : "", f.place ? ` · ${f.place}` : ""].join("")}</span></span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {e.jobs.length ? e.jobs.map((j) => <JobRow key={j.key} j={j} onOpen={onOpen} show="who" />) : <p className="px-4 py-3 text-sm text-mute">No services for this day yet.</p>}
                  </Block>
                ))
              : groupJobs(dayJobs, view).map((g) => (
                  <Block
                    key={g.key || "none"}
                    title={view === "who" && g.key && g.key !== "self" ? <Link to={`/vendor/${g.key}`} className="hover:underline">{g.name}</Link> : g.name}
                    sub={`${g.jobs.length} job${g.jobs.length === 1 ? "" : "s"} at ${g.events} event${g.events === 1 ? "" : "s"}`}
                    warn={!g.key}
                    action={view === "who" && g.phone ? <Contact phone={g.phone} name={g.name} label="Send jobs" text={jobSheetText(g.name, fmtLong(date), g.jobs, db.settings.name)} /> : undefined}
                  >
                    {g.jobs.map((j) => <JobRow key={j.key} j={j} onOpen={onOpen} show={view === "who" ? "event" : "both"} />)}
                  </Block>
                ))}
          </div>
        </>
      )}
    </>
  );
}

function Block({ title, sub, action, warn, children }: { title: ReactNode; sub: string; action?: ReactNode; warn?: boolean; children: ReactNode }) {
  return (
    <section className={cx("card overflow-hidden", warn && "border-warn/60")}>
      <header className="flex items-center gap-2 border-b border-line px-4 py-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[15.5px] font-semibold">{title}</h3>
          <p className="truncate text-[12.5px] text-mute">{sub}</p>
        </div>
        {action}
      </header>
      <div className="divide-y divide-line/70">{children}</div>
    </section>
  );
}

function Contact({ phone, name, text, label }: { phone: string; name: string; text: string; label?: string }) {
  if (!phone) return null;
  return (
    <span className="flex flex-none gap-1.5">
      <LinkButton size="sm" variant="line" href={`tel:${phone}`} aria-label={`Call ${name}`}><Phone /></LinkButton>
      <LinkButton size="sm" variant="success" target="_blank" rel="noopener" href={waLink(phone, text)} aria-label={`${label || "WhatsApp"}: ${name}`}><MessageCircle /> {label}</LinkButton>
    </span>
  );
}

function JobRow({ j, onOpen, show, date }: { j: Job; onOpen: OpenJob; show: "who" | "event" | "both"; date?: boolean }) {
  const forEvent = `${eventName(j.b)}${isWholeEvent(j.b, j.i) ? "" : ` · ${j.i.fn}`}`;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
      <b className={cx("tabular flex-none text-[13px]", date ? "w-[74px]" : "w-11")}>
        {date && <span className="block">{j.dates[0] ? fmtShort(j.dates[0]) : "No date"}</span>}
        <span className={cx(date && "font-normal text-mute")}>{j.time || (date ? "" : "–")}</span>
      </b>
      <button type="button" onClick={() => onOpen(j)} className="min-w-[140px] flex-1 text-left hover:underline">
        <span className="block truncate text-[14.5px] font-semibold">{j.i.name}</span>
        <span className="block truncate text-[12.5px] text-soft">
          {show !== "event" && <span className={cx(!j.who && "font-semibold text-bad")}>{j.who || "Nobody assigned"}</span>}
          {show === "both" && " · "}
          {show !== "who" && forEvent}
          {j.i.lead ? ` · with ${j.i.lead}` : ""}
        </span>
        {show !== "who" && j.place && <span className="flex items-center gap-1 text-[12px] text-mute"><MapPin className="h-3 w-3 flex-none" /><span className="truncate">{j.place}</span></span>}
      </button>
      <StatusPick j={j} onOpen={onOpen} />
    </div>
  );
}

/** Change a job's status in one tap, or assign someone when nobody is on it. */
function StatusPick({ j, onOpen }: { j: Job; onOpen: OpenJob }) {
  const { canEdit } = useStore();
  const ops = useOps();
  if (j.state === "open") return canEdit ? <Button size="sm" onClick={() => onOpen(j)}>Assign</Button> : <Pill tone="bad">Not assigned</Pill>;
  if (!canEdit || !j.payeeId) return <Pill tone={j.state === "ready" ? "ok" : "warn"}>{j.payeeId ? VENDOR_STATUS[j.i.vstatus].label : "We do it"}</Pill>;
  return (
    <Select
      aria-label={`Status of ${j.i.name}, ${j.who}`}
      value={j.i.vstatus}
      onChange={(e) => ops.setJobStatus(j.b, j.index, j.i, e.target.value as VendorStatus)}
      className={cx("min-h-8 w-auto py-0 text-[13px] font-semibold", j.state === "ready" ? "text-ok" : "text-warn")}
    >
      {j.i.vstatus === "unassigned" && <option value="unassigned">Not asked yet</option>}
      {(["asked", "confirmed", "advance", "done"] as const).map((k) => <option key={k} value={k}>{VENDOR_STATUS[k].label}</option>)}
    </Select>
  );
}

/* ---------- All vendor jobs ---------- */

const STATES: [JobState | "", string][] = [["", "All"], ["open", "Nobody assigned"], ["waiting", "Not confirmed"], ["ready", "Ready"]];
const SPANS: [string, string][] = [["7", "Next 7 days"], ["30", "Next 30 days"], ["90", "Next 90 days"], ["", "All upcoming"], ["past", "Past, still open"]];
const PAGE = 100;

function Jobs({ jobs, onOpen }: { jobs: Job[]; onOpen: OpenJob }) {
  const [state, setState] = useState<JobState | "">("");
  const [span, setSpan] = useState("");
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const on = today();
  const cats = [...new Set(jobs.map((j) => j.i.cat || "Other"))].sort();
  const needle = q.trim().toLowerCase();
  const inSpan = (j: Job) => {
    if (!j.dates.length) return span === "";
    const last = j.dates[j.dates.length - 1];
    if (span === "past") return last < on;
    return last >= on && (!span || j.dates[0] <= addDays(on, Number(span)));
  };
  const base = jobs.filter((j) => inSpan(j) && (!cat || (j.i.cat || "Other") === cat) && (!needle || [j.i.name, j.who, eventName(j.b), j.b.customer.name, j.b.code, j.i.lead, j.place].some((x) => (x || "").toLowerCase().includes(needle))));
  const rows = base.filter((j) => !state || j.state === state);
  const csv = () =>
    downloadCsv(`vendor-jobs-${on}`, [
      ["Date", "Time", "Service", "Category", "Who", "Phone", "Status", "Event", "Booking", "Function", "Place", "Our person"],
      ...rows.map((j) => [j.dates.join(" / "), j.time, j.i.name, j.i.cat, j.who, j.phone, VENDOR_STATUS[j.i.vstatus].label, eventName(j.b), j.b.code, j.i.fn, j.place, j.i.lead || ""]),
    ]);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <SearchBox className="min-w-[200px] flex-1" value={q} onChange={setQ} placeholder="Search vendor, event, service" />
        <Select value={span} onChange={(e) => setSpan(e.target.value)} aria-label="Period" className="w-auto">
          {SPANS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </Select>
        <Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category" className="w-auto">
          <option value="">Any category</option>
          {cats.map((c) => <option key={c}>{c}</option>)}
        </Select>
      </div>
      <div className="mb-3 mt-3 flex flex-wrap items-center gap-1.5">
        {STATES.map(([k, l]) => (
          <Chip key={k} active={state === k} onClick={() => setState(k)}>{l} ({k ? base.filter((j) => j.state === k).length : base.length})</Chip>
        ))}
        <Button size="sm" variant="line" className="ml-auto" onClick={csv} disabled={!rows.length}><Download /> CSV</Button>
      </div>
      {rows.length ? (
        <div className="card divide-y divide-line/70 overflow-hidden">
          {rows.slice(0, limit).map((j) => <JobRow key={j.key} j={j} onOpen={onOpen} show="both" date />)}
        </div>
      ) : (
        <Empty>No jobs match.</Empty>
      )}
      {rows.length > limit && <Button variant="line" wide className="mt-3" onClick={() => setLimit(limit + PAGE)}>Show more ({rows.length - limit} left)</Button>}
    </>
  );
}

/* ---------- Clashes ---------- */

function Clashes({ clashes, onOpen }: { clashes: Clash[]; onOpen: OpenJob }) {
  const { canEdit } = useStore();
  const ops = useOps();
  const [busy, setBusy] = useState("");
  if (!clashes.length) return <Empty>No clashes. Nobody is booked on two events the same day, or you have checked them all.</Empty>;
  return (
    <>
      <p className="mb-3 text-sm text-soft">The same vendor is on more than one event that day. Change one of them, or mark it fine if they have enough people.</p>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        {clashes.map((c) => (
          <Block
            key={c.key}
            title={c.name}
            sub={fmtLong(c.date)}
            warn
            action={canEdit && (
              <Button size="sm" variant="line" disabled={!!busy} onClick={async () => { setBusy(c.key); await ops.acceptClash(c); setBusy(""); }}>
                <Check /> They can do all
              </Button>
            )}
          >
            {c.jobs.map((j) => <JobRow key={j.key} j={j} onOpen={onOpen} show="event" />)}
          </Block>
        ))}
      </div>
    </>
  );
}
