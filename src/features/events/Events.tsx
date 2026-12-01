import { Search } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { list, venueName } from "../../data/selectors";
import { useStore } from "../../data/store";
import { isActive, STEPS } from "../../domain/journey";
import { fmtDate, rupees } from "../../domain/format";
import { PageHead } from "../../layout/Shell";
import { Chip, Empty, Input, Pill, Progress } from "../../ui/kit";
import { bookingInfo } from "../shared";

const FILTERS = [["active", "Active"], ["finished", "Finished"], ["cancelled", "Cancelled"], ["all", "All"]] as const;

export default function Events() {
  const { db } = useStore();
  const [f, setF] = useState<(typeof FILTERS)[number][0]>("active");
  const [q, setQ] = useState("");
  const ql = q.toLowerCase();
  const all = list(db, "bookings");
  const rows = all
    .filter((b) => (f === "all" || (f === "active" ? isActive(b) : b.status === f)) && (!ql || [b.code, b.customer?.name, b.customer?.phone, b.type].join(" ").toLowerCase().includes(ql)))
    .sort((a, b) => (f === "active" ? (a.date || "9").localeCompare(b.date || "9") : (b.date || "").localeCompare(a.date || "")));

  return (
    <div className="animate-in">
      <PageHead title="Events" sub={`${all.filter(isActive).length} active · ${all.length} in total`} />
      <div className="grid gap-3 px-4 pt-3 sm:px-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
          <Input className="pl-10" placeholder="Search name, phone or booking number" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search events" />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {FILTERS.map(([k, l]) => (
            <Chip key={k} active={f === k} onClick={() => setF(k)}>
              {l}
            </Chip>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {rows.map((b) => {
            const { journey: j, total, got } = bookingInfo(db, b);
            return (
              <Link key={b.id} to={`/event/${b.id}`} className="card grid gap-2 p-4 transition hover:-translate-y-0.5 hover:shadow-pop">
                <div className="flex items-center gap-2">
                  <b className="flex-1 truncate text-[17px]">{b.customer?.name || "New booking"}</b>
                  {b.status === "finished" ? <Pill tone="ok">Finished</Pill> : b.status === "cancelled" ? <Pill>Cancelled</Pill> : <Pill tone="warn">{STEPS[Math.min(7, j.current)]}</Pill>}
                </div>
                <span className="text-sm text-soft">
                  {b.type} · {fmtDate(b.date)} · {venueName(db, b) || "Venue not set"}
                </span>
                <Progress value={(j.current / 8) * 100} />
                <span className="tabular text-sm text-soft">
                  {rupees(total)} total · {total - got > 0 ? <b className="text-bad">{rupees(total - got)} pending</b> : <b className="text-ok">fully paid</b>}
                  <span className="float-right text-mute">{b.code}</span>
                </span>
              </Link>
            );
          })}
        </div>
        {!rows.length && <Empty>No events here.</Empty>}
      </div>
    </div>
  );
}
