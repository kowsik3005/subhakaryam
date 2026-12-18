import { AlertTriangle, MessageCircle, Phone, Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { daysUntil, fmtDate, today, waLink } from "../../domain/format";
import type { Enquiry } from "../../domain/types";
import { enquiryClashes } from "../../domain/agenda";
import { Button, Chip, Empty, LinkButton, Pill, cx, type PillTone } from "../../ui/kit";
import { EnquirySheet } from "./EnquirySheet";

const STATUS: Record<Enquiry["status"], [string, PillTone]> = {
  new: ["New", "brand"],
  contacted: ["Contacted", "info"],
  converted: ["Booked", "ok"],
  closed: ["Closed", "mute"],
};

/** "website" (or none, for older records) reads as "Website"; anything else as the team typed it. */
const sourceLabel = (e: Enquiry) => (!e.source || e.source === "website" ? "Website" : e.source);

/** How long ago it arrived, in plain words. */
function waited(e: Enquiry) {
  const d = -(daysUntil(e.createdAt.slice(0, 10), today()) ?? 0);
  return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
}

type Stage = "open" | Enquiry["status"] | "all";
const STAGES: { id: Stage; label: string }[] = [
  { id: "new", label: "New" },
  { id: "contacted", label: "Contacted" },
  { id: "converted", label: "Booked" },
  { id: "closed", label: "Closed" },
];

/**
 * The enquiry pipeline: New → Contacted → Booked (or Closed). Requests come from the website's
 * form and from ones the team adds by hand. Only a button press changes an enquiry's status.
 */
export function EnquiryList() {
  const { db, put, canEdit } = useStore();
  const nav = useNavigate();
  const [f, setF] = useState<Stage>("open");
  const [adding, setAdding] = useState(false);
  const all = list(db, "enquiries");
  const count = (s: Enquiry["status"]) => all.filter((e) => e.status === s).length;
  const booked = count("converted");
  const rate = all.length ? Math.round((booked / all.length) * 100) : 0;
  const rows = all
    .filter((e) => f === "all" || (f === "open" ? e.status === "new" || e.status === "contacted" : e.status === f))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="animate-in">
      <div className="grid grid-cols-2 gap-2 px-4 pt-4 sm:grid-cols-4 sm:px-6" role="group" aria-label="Pipeline">
        {STAGES.map((s, i) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={f === s.id}
            onClick={() => setF(f === s.id ? "open" : s.id)}
            className={cx("card relative flex flex-col items-start px-3.5 py-2.5 text-left transition hover:bg-raised/60", f === s.id && "ring-2 ring-brand")}
          >
            <span className="text-[12px] font-medium text-soft">
              {i + 1}. {s.label}
            </span>
            <b className="tabular text-xl font-semibold">{count(s.id as Enquiry["status"])}</b>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 px-4 pt-3 sm:px-6">
        <Chip active={f === "open"} onClick={() => setF("open")}>
          Open
        </Chip>
        <Chip active={f === "all"} onClick={() => setF("all")}>
          All
        </Chip>
        <span className="text-[13px] text-mute">
          {all.length ? `${rate}% of enquiries became bookings` : ""}
        </span>
        {canEdit && (
          <Button size="sm" className="ml-auto" onClick={() => setAdding(true)}>
            <Plus /> Add enquiry
          </Button>
        )}
      </div>
      {adding && <EnquirySheet onClose={() => setAdding(false)} />}
      <div className="grid grid-cols-1 gap-3 px-4 pb-8 pt-4 sm:px-6 md:grid-cols-2">
        {rows.map((e) => {
          const clash = e.status === "new" || e.status === "contacted" ? enquiryClashes(db, e) : [];
          return (
            <article key={e.id} className="card grid grid-cols-1 gap-3 p-4">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <b className="block text-[17px]">{e.name}</b>
                  <span className="text-sm text-soft">
                    {[e.eventType, e.eventDate ? fmtDate(e.eventDate) : "Date not given", e.guests ? `${e.guests} guests` : ""].filter(Boolean).join(" · ")}
                  </span>
                </div>
                <Pill tone={STATUS[e.status][1]}>{STATUS[e.status][0]}</Pill>
              </div>
              {clash.length > 0 && (
                <p className="flex items-start gap-2 rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">
                  <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />
                  <span>
                    You already have {clash.length === 1 ? "an event" : `${clash.length} events`} on this date:{" "}
                    {clash.map((b, i) => (
                      <Link key={b.id} to={`/event/${b.id}`} className="font-semibold underline">
                        {i ? ", " : ""}
                        {b.title || b.customer?.name}
                      </Link>
                    ))}
                    . Check the team and vendors can cover both.
                  </span>
                </p>
              )}
              {(e.area || e.needs) && (
                <p className="whitespace-pre-line rounded-lg bg-raised px-3 py-2 text-sm">
                  {e.area && <span className="block text-xs font-semibold text-soft">{e.area}</span>}
                  {e.needs}
                </p>
              )}
              <span className="text-xs text-mute">
                From {sourceLabel(e)} · received {waited(e)}, {new Date(e.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
              </span>
              <div className="flex flex-wrap gap-2">
                <LinkButton
                  size="sm"
                  variant="success"
                  target="_blank"
                  rel="noopener"
                  href={waLink(e.phone, `Namaskaram ${e.name} garu, thank you for contacting ${db.settings.name} about your ${(e.eventType || "function").toLowerCase()}${e.eventDate ? ` on ${fmtDate(e.eventDate)}` : ""}.`)}
                  onClick={() => e.status === "new" && put("enquiries", { ...e, status: "contacted" }, { quiet: true })}
                >
                  <MessageCircle /> WhatsApp
                </LinkButton>
                <LinkButton size="sm" variant="line" href={`tel:${e.phone}`}>
                  <Phone /> Call
                </LinkButton>
                {canEdit && e.status === "new" && (
                  <Button size="sm" variant="line" onClick={() => put("enquiries", { ...e, status: "contacted" })}>
                    Mark contacted
                  </Button>
                )}
                {canEdit && e.status !== "converted" && (
                  <Button size="sm" onClick={() => nav(`/new?from=${e.id}`)}>
                    Make booking
                  </Button>
                )}
                {canEdit && (e.status === "new" || e.status === "contacted") && (
                  <Button size="sm" variant="ghost" onClick={() => put("enquiries", { ...e, status: "closed" })}>
                    Close
                  </Button>
                )}
              </div>
            </article>
          );
        })}
      </div>
      {!rows.length && (
        <div className="px-4 sm:px-6">
          <Empty>No enquiries here. New ones from the website appear instantly. Add ones from calls, WhatsApp or Instagram with Add enquiry.</Empty>
        </div>
      )}
    </div>
  );
}
