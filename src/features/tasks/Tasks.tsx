import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useOps } from "../../data/ops";
import { activeBookings, list, venueName } from "../../data/selectors";
import { useStore } from "../../data/store";
import { PRIORITY_LABEL } from "../../domain/constants";
import { addDays, fmtShort, today } from "../../domain/format";
import type { Booking, Task, TaskPriority } from "../../domain/types";
import { PageHead } from "../../layout/Shell";
import { Button, Chip, Empty, Option, Pill, Select, Sheet, cx } from "../../ui/kit";
import { SearchBox, Tabs, useTab } from "../../ui/page";
import { TaskSheet } from "../event/sheets";

const TABS = ["tasks", "operations"] as const;
type Show = "open" | "overdue" | "today" | "week" | "done" | "all";
const SHOW: [Show, string][] = [
  ["open", "Open"],
  ["overdue", "Overdue"],
  ["today", "Due today"],
  ["week", "Next 7 days"],
  ["done", "Done"],
  ["all", "All"],
];
const RANK: Record<TaskPriority, number> = { high: 0, normal: 1, low: 2 };

interface Row {
  b: Booking;
  t: Task;
  i: number;
}

/** Every task across every event in one list, plus a readiness board for the coming week. */
export default function Tasks() {
  const { db, me, canEdit } = useStore();
  const [tab, setTab] = useTab(TABS);
  const [show, setShow] = useState<Show>("open");
  const [who, setWho] = useState("");
  const [prio, setPrio] = useState<"" | TaskPriority>("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<{ b: Booking; i: number } | null>(null);
  const [pick, setPick] = useState(false);
  const ops = useOps();
  const now = today();
  const week = addDays(now, 7);

  const all = useMemo<Row[]>(() => list(db, "bookings").filter((b) => b.status !== "cancelled").flatMap((b) => b.tasks.map((t, i) => ({ b, t, i }))), [db]);
  const people = [...new Set(all.map((r) => r.t.assignee || "").filter(Boolean))].sort();
  const needle = q.trim().toLowerCase();
  const late = (t: Task) => !t.done && !!t.due && t.due < now;
  const rows = all
    .filter(({ t }) => (show === "done" ? t.done : show === "all" ? true : !t.done))
    .filter(({ t }) => (show === "overdue" ? late(t) : show === "today" ? t.due === now : show === "week" ? !!t.due && t.due >= now && t.due <= week : true))
    .filter(({ t }) => !who || (who === "__me" ? (t.assignee || "").toLowerCase() === me.toLowerCase() : who === "__none" ? !t.assignee : t.assignee === who))
    .filter(({ t }) => !prio || (t.priority || "normal") === prio)
    .filter(({ b, t }) => !needle || [t.title, t.assignee, t.notes, b.customer.name, b.type, b.code].some((x) => (x || "").toLowerCase().includes(needle)))
    .sort((x, y) => Number(x.t.done) - Number(y.t.done) || (x.t.due || "9").localeCompare(y.t.due || "9") || RANK[x.t.priority || "normal"] - RANK[y.t.priority || "normal"]);
  const counts = { overdue: all.filter((r) => late(r.t)).length, open: all.filter((r) => !r.t.done).length };

  const bucket = (t: Task) => (t.done ? "Done" : !t.due ? "No date" : t.due < now ? "Overdue" : t.due === now ? "Today" : t.due <= week ? "This week" : "Later");
  const groups = [...new Set(rows.map((r) => bucket(r.t)))];

  return (
    <div className="animate-in">
      <PageHead
        title="Tasks & Operations"
        sub={`${counts.open} open${counts.overdue ? ` · ${counts.overdue} overdue` : ""}`}
        action={
          canEdit && (
            <Button onClick={() => setPick(true)}>
              <Plus /> Add task
            </Button>
          )
        }
      />
      <Tabs
        label="Task sections"
        value={tab}
        onChange={setTab}
        tabs={[
          ["tasks", "All tasks"],
          ["operations", "This week"],
        ]}
      />
      {tab === "tasks" ? (
        <div className="px-4 pb-8 pt-4 sm:px-6">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {SHOW.map(([k, l]) => (
              <Chip key={k} active={show === k} onClick={() => setShow(k)}>
                {l}
                {k === "overdue" && counts.overdue > 0 && <span className="ml-1 text-bad">{counts.overdue}</span>}
              </Chip>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <SearchBox className="min-w-[200px] flex-1" value={q} onChange={setQ} placeholder="Search tasks, clients" />
            <Select value={who} onChange={(e) => setWho(e.target.value)} aria-label="Assignee" className="w-auto">
              <option value="">Everyone</option>
              {me && <option value="__me">Assigned to me</option>}
              <option value="__none">Unassigned</option>
              {people.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </Select>
            <Select value={prio} onChange={(e) => setPrio(e.target.value as "" | TaskPriority)} aria-label="Priority" className="w-auto">
              <option value="">Any priority</option>
              {(["high", "normal", "low"] as const).map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABEL[p]}
                </option>
              ))}
            </Select>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-4">
            {!rows.length && <Empty>{all.length ? "No tasks match." : "No tasks yet. Each event's Tasks tab can add a standard checklist in one tap."}</Empty>}
            {groups.map((g) => (
              <section key={g} className="card overflow-hidden">
                <h2 className={cx("border-b border-line px-4 py-2.5 text-xs font-medium uppercase tracking-wider", g === "Overdue" ? "text-bad" : "text-mute")}>
                  {g} · {rows.filter((r) => bucket(r.t) === g).length}
                </h2>
                <ul className="divide-y divide-line">
                  {rows
                    .filter((r) => bucket(r.t) === g)
                    .map(({ b, t, i }) => (
                      <li key={`${b.id}-${i}`} className="flex items-start gap-3 px-4 py-2.5">
                        <input type="checkbox" disabled={!canEdit} checked={t.done} onChange={(e) => ops.toggleTask(b, i, e.target.checked)} className="mt-0.5 h-[18px] w-[18px] flex-none accent-[rgb(var(--ok))]" aria-label={`Done: ${t.title}`} />
                        <button type="button" disabled={!canEdit} onClick={() => setOpen({ b, i })} className="min-w-0 flex-1 text-left disabled:cursor-default">
                          <span className={cx("block text-sm", t.done && "text-mute line-through")}>{t.title}</span>
                          <span className="mt-0.5 flex flex-wrap gap-x-1.5 text-xs text-mute">
                            <span>
                              {b.customer.name} · {b.type}
                            </span>
                            {t.due && <span className={cx(late(t) && "text-bad")}>· due {fmtShort(t.due)}</span>}
                            {t.assignee && <span>· {t.assignee}</span>}
                            {t.done && t.doneBy && <span>· done by {t.doneBy}</span>}
                          </span>
                        </button>
                        {t.priority === "high" && !t.done && <Pill tone="bad">High</Pill>}
                        {t.customer && <Pill>Client sees</Pill>}
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      ) : (
        <Operations />
      )}
      {open && <TaskSheet key={`${open.b.id}-${open.i}`} b={db.bookings[open.b.id] || open.b} index={open.i} open onClose={() => setOpen(null)} />}
      {pick && <PickForTask onPick={(b) => (setPick(false), setOpen({ b, i: -1 }))} onClose={() => setPick(false)} />}
    </div>
  );
}

/** Events in the next 7 days and how ready each one is. */
function Operations() {
  const { db } = useStore();
  const now = today();
  const week = addDays(now, 7);
  const evs = activeBookings(db).filter((b) => !b.draft && !!b.date && b.date >= now && b.date <= week);
  if (!evs.length)
    return (
      <div className="px-4 pt-4 sm:px-6">
        <Empty>No events in the next 7 days.</Empty>
      </div>
    );
  return (
    <div className="grid grid-cols-1 gap-3 px-4 pb-8 pt-4 sm:px-6 lg:grid-cols-2">
      {evs.map((b) => {
        const open = b.tasks.filter((t) => !t.done);
        const unassigned = b.items.filter((i) => i.cat !== "Hall" && (!i.vendorId || i.vstatus === "unassigned"));
        const unconfirmed = b.items.filter((i) => i.cat !== "Hall" && i.vendorId && i.vendorId !== "self" && i.vstatus === "asked");
        const checks: [boolean, string, string][] = [
          [unassigned.length === 0, unassigned.length ? `${unassigned.length} service${unassigned.length > 1 ? "s" : ""} without a vendor` : "Every service has a vendor", `/event/${b.id}?tab=services`],
          [unconfirmed.length === 0, unconfirmed.length ? `${unconfirmed.length} vendor${unconfirmed.length > 1 ? "s" : ""} not confirmed` : "Vendors confirmed", `/event/${b.id}?tab=vendors`],
          [open.length === 0, open.length ? `${open.length} task${open.length > 1 ? "s" : ""} open` : "All tasks done", `/event/${b.id}?tab=tasks`],
          [b.runsheet.length > 0, b.runsheet.length ? `Day plan: ${b.runsheet.length} steps` : "No day plan yet", `/event/${b.id}?do=dayplan`],
        ];
        const ready = checks.filter((c) => c[0]).length;
        return (
          <article key={b.id} className="card min-w-0 p-4">
            <Link to={`/event/${b.id}`} className="flex items-start gap-2">
              <span className="min-w-0 flex-1">
                <b className="block truncate font-semibold hover:underline">{b.title || `${b.customer.name} · ${b.type}`}</b>
                <span className="block truncate text-sm text-soft">
                  {fmtShort(b.date)}
                  {b.startTime ? ` · ${b.startTime}` : ""} · {venueName(db, b) || "Venue not set"}
                </span>
              </span>
              <Pill tone={ready === checks.length ? "ok" : ready >= 2 ? "warn" : "bad"}>
                {ready}/{checks.length} ready
              </Pill>
            </Link>
            <ul className="mt-3 grid grid-cols-1 gap-1.5 text-sm">
              {checks.map(([ok, label, to]) => (
                <li key={label}>
                  <Link to={to} className="flex items-center gap-2 hover:underline">
                    <span className={cx("h-2 w-2 flex-none rounded-full", ok ? "bg-ok" : "bg-warn")} />
                    <span className={cx(!ok && "font-medium")}>{label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </article>
        );
      })}
    </div>
  );
}

function PickForTask({ onPick, onClose }: { onPick: (b: Booking) => void; onClose: () => void }) {
  const { db } = useStore();
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const rows = activeBookings(db).filter((b) => !needle || [b.customer.name, b.customer.phone, b.code, b.type].some((x) => (x || "").toLowerCase().includes(needle)));
  return (
    <Sheet open onClose={onClose} title="Add task" sub="Which event is it for?">
      <div className="grid grid-cols-1 gap-3">
        <SearchBox value={q} onChange={setQ} placeholder="Search client or booking no." />
        {rows.length ? (
          <div className="grid grid-cols-1 gap-1.5">
            {rows.map((b) => (
              <Option key={b.id} selected={false} onClick={() => onPick(b)} title={b.customer.name} sub={`${b.type} · ${b.code}${b.date ? ` · ${fmtShort(b.date)}` : ""}${b.draft ? " · draft" : ""}`} />
            ))}
          </div>
        ) : (
          <Empty>No active events match.</Empty>
        )}
      </div>
    </Sheet>
  );
}
