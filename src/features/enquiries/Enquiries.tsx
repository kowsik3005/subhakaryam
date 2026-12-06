import { MessageCircle, Phone } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { fmtDate, waLink } from "../../domain/format";
import type { Enquiry } from "../../domain/types";
import { PageHead } from "../../layout/Shell";
import { Button, Chip, Empty, LinkButton, Pill, type PillTone } from "../../ui/kit";

const STATUS: Record<Enquiry["status"], [string, PillTone]> = {
  new: ["New", "brand"],
  contacted: ["Contacted", "info"],
  converted: ["Booked", "ok"],
  closed: ["Closed", "mute"],
};

/** Requests sent from the customer website's "Check a date" form. */
export default function Enquiries() {
  const { db, put } = useStore();
  const nav = useNavigate();
  const [f, setF] = useState<"open" | "all">("open");
  const rows = list(db, "enquiries")
    .filter((e) => f === "all" || e.status === "new" || e.status === "contacted")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="animate-in">
      <PageHead title="Enquiries" sub="Requests from the website. Reply, then turn them into bookings." />
      <div className="flex gap-2 px-4 pt-3 sm:px-6">
        <Chip active={f === "open"} onClick={() => setF("open")}>
          Open
        </Chip>
        <Chip active={f === "all"} onClick={() => setF("all")}>
          All
        </Chip>
      </div>
      <div className="grid grid-cols-1 gap-3 px-4 pt-4 sm:px-6 md:grid-cols-2">
        {rows.map((e) => (
          <article key={e.id} className="card grid grid-cols-1 gap-3 p-4">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <b className="block text-[17px]">{e.name}</b>
                <span className="text-sm text-soft">
                  {e.eventType} · {fmtDate(e.eventDate)} · {e.guests} guests
                </span>
              </div>
              <Pill tone={STATUS[e.status][1]}>{STATUS[e.status][0]}</Pill>
            </div>
            {(e.area || e.needs) && (
              <p className="rounded-lg bg-raised px-3 py-2 text-sm">
                {e.area && <span className="block text-xs font-semibold text-soft">{e.area}</span>}
                {e.needs}
              </p>
            )}
            <span className="text-xs text-mute">Received {new Date(e.createdAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
            <div className="flex flex-wrap gap-2">
              <LinkButton
                size="sm"
                variant="success"
                target="_blank"
                rel="noopener"
                href={waLink(e.phone, `Namaskaram ${e.name} garu, thank you for contacting ${db.settings.name} about your ${e.eventType.toLowerCase()} on ${fmtDate(e.eventDate)}.`)}
                onClick={() => e.status === "new" && put("enquiries", { ...e, status: "contacted" }, { quiet: true })}
              >
                <MessageCircle /> WhatsApp
              </LinkButton>
              <LinkButton size="sm" variant="line" href={`tel:${e.phone}`}>
                <Phone /> Call
              </LinkButton>
              {e.status !== "converted" && (
                <Button size="sm" onClick={() => nav(`/new?from=${e.id}`)}>
                  Make booking
                </Button>
              )}
              {(e.status === "new" || e.status === "contacted") && (
                <Button size="sm" variant="ghost" onClick={() => put("enquiries", { ...e, status: "closed" })}>
                  Close
                </Button>
              )}
            </div>
          </article>
        ))}
      </div>
      {!rows.length && (
        <div className="px-4 sm:px-6">
          <Empty>No open enquiries. New ones from the website appear here instantly.</Empty>
        </div>
      )}
    </div>
  );
}
