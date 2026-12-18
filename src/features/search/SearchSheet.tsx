import { CalendarDays, MessageSquare, Search, Store, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../../data/store";
import { fmtShort } from "../../domain/format";
import type { DB } from "../../domain/types";
import { Empty, Input, Sheet } from "../../ui/kit";

interface Hit {
  group: "Events" | "Clients" | "Vendors" | "Enquiries";
  title: string;
  sub: string;
  to: string;
}
const ICON = { Events: CalendarDays, Clients: Users, Vendors: Store, Enquiries: MessageSquare } as const;

const has = (needle: string, ...xs: (string | number | undefined | null)[]) => xs.some((x) => String(x ?? "").toLowerCase().includes(needle));
const digits = (s: string) => s.replace(/\D/g, "");

/** Looks through events, clients, vendors and enquiries by name, phone, booking number or place. Read only. */
export function searchAll(db: DB, q: string): Hit[] {
  const n = q.trim().toLowerCase();
  if (n.length < 2) return [];
  const d = digits(n);
  const phone = (p?: string) => d.length >= 4 && digits(p || "").includes(d);
  const out: Hit[] = [];
  for (const b of Object.values(db.bookings || {})) {
    if (!b) continue;
    if (has(n, b.title, b.customer?.name, b.code, b.type, b.venue, b.address) || phone(b.customer?.phone))
      out.push({ group: "Events", title: b.title || b.customer?.name || "Event", sub: [b.type, b.code, b.date ? fmtShort(b.date) : "", b.status === "cancelled" ? "cancelled" : b.draft ? "draft" : ""].filter(Boolean).join(" · "), to: `/event/${b.id}` });
  }
  for (const c of Object.values(db.clients || {})) {
    if (c && (has(n, c.name, c.email, c.address) || phone(c.phone))) out.push({ group: "Clients", title: c.name, sub: c.phone, to: `/client/${c.id}` });
  }
  for (const v of Object.values(db.vendors || {})) {
    if (v && (has(n, v.name, v.cat, v.area, v.contact) || phone(v.phone))) out.push({ group: "Vendors", title: v.name, sub: [v.cat, v.area].filter(Boolean).join(" · "), to: `/vendor/${v.id}` });
  }
  for (const e of Object.values(db.enquiries || {})) {
    if (e && (has(n, e.name, e.eventType, e.area) || phone(e.phone))) out.push({ group: "Enquiries", title: e.name, sub: [e.eventType, e.eventDate ? fmtShort(e.eventDate) : ""].filter(Boolean).join(" · "), to: "/clients?tab=enquiries" });
  }
  return out;
}

export function SearchSheet({ onClose }: { onClose: () => void }) {
  const { db } = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const hits = useMemo(() => searchAll(db, q), [db, q]);
  const groups = (["Events", "Clients", "Vendors", "Enquiries"] as const).map((g) => [g, hits.filter((h) => h.group === g).slice(0, 8)] as const).filter(([, h]) => h.length);
  const go = (to: string) => {
    onClose();
    nav(to);
  };
  return (
    <Sheet open onClose={onClose} title="Search" sub="Events, clients, vendors and enquiries">
      <div className="grid grid-cols-1 gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" />
          <Input
            autoFocus
            className="pl-9"
            placeholder="Name, phone, booking no. or place"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && hits[0] && go(hits[0].to)}
            aria-label="Search everything"
          />
        </div>
        {q.trim().length < 2 ? (
          <p className="text-sm text-soft">Type at least two letters or four digits of a phone number.</p>
        ) : groups.length ? (
          groups.map(([g, rows]) => {
            const Icon = ICON[g];
            return (
              <section key={g}>
                <h3 className="mb-1 text-[12px] font-medium uppercase tracking-wide text-mute">{g}</h3>
                <div className="grid grid-cols-1 gap-1">
                  {rows.map((h, i) => (
                    <button key={i} type="button" onClick={() => go(h.to)} className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-raised">
                      <Icon className="h-4 w-4 flex-none text-mute" />
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-[14px] font-medium">{h.title}</b>
                        {h.sub && <span className="block truncate text-xs text-soft">{h.sub}</span>}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            );
          })
        ) : (
          <Empty>Nothing matches “{q.trim()}”.</Empty>
        )}
      </div>
    </Sheet>
  );
}
