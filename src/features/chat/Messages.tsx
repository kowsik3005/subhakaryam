import { ArrowLeft, CalendarDays, Phone } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useStore } from "../../data/store";
import { eventThreads, inbox, linkOf, linkState, LINK_STATE, type Thread } from "../../domain/chat";
import { fmtShort, today } from "../../domain/format";
import { eventName } from "../../domain/jobs";
import { PageHead } from "../../layout/Shell";
import { Chip, Empty, LinkButton, Pill, cx } from "../../ui/kit";
import { SearchBox } from "../../ui/page";
import { ChatBox } from "./ChatBox";
import { JobLinkButton } from "./JobLinkButton";

const when = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString("en-CA") === today() ? d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : fmtShort(d.toLocaleDateString("en-CA"));
};

/** Every chat with clients and vendors in one list. */
export default function Messages() {
  const { db, repo } = useStore();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [who, setWho] = useState<"all" | "clients" | "vendors">("all");
  const all = useMemo(() => inbox(db), [db]);
  const n = q.trim().toLowerCase();
  // Searching also finds events nobody has written on yet, so a new chat can be started here.
  const found = useMemo(() => {
    if (!n) return all;
    const started = new Set(all.map((t) => t.key));
    const rest = Object.values(db.bookings).filter((b) => !b.draft && b.status === "active").flatMap((b) => eventThreads(db, b)).filter((t) => !started.has(t.key));
    return [...all, ...rest].filter((t) => `${t.name} ${eventName(t.b)} ${t.b.code}`.toLowerCase().includes(n)).slice(0, 40);
  }, [all, db, n]);
  const shown = found.filter((t) => who === "all" || (who === "vendors") === !!t.vendorId);
  const eb = db.bookings[params.get("e") || ""];
  const t = eb && eventThreads(db, eb).find((x) => x.vendorId === (params.get("v") || ""));
  const go = (x: Thread) => setParams(x.vendorId ? { e: x.b.id, v: x.vendorId } : { e: x.b.id });

  if (!repo.features.chat) return <div className="p-6"><Empty>Messages will appear here once the database is updated for chat.</Empty></div>;
  return (
    <div className="animate-in">
      <div className={cx(t && "max-lg:hidden")}><PageHead title="Messages" sub="Clients write from their tracking link, vendors from their job link." /></div>
      <div className="grid gap-4 px-4 pt-2 sm:px-6 lg:grid-cols-[340px_1fr]">
        <section className={cx("min-w-0", t && "max-lg:hidden")} aria-label="Chats">
          <SearchBox value={q} onChange={setQ} placeholder="Find a client, vendor or event" />
          <div className="my-2.5 flex gap-1.5">
            {(["all", "clients", "vendors"] as const).map((k) => <Chip key={k} active={who === k} onClick={() => setWho(k)}>{k === "all" ? "All" : k === "clients" ? "Clients" : "Vendors"}</Chip>)}
          </div>
          {!shown.length && <Empty>{n ? "Nothing found." : "No messages yet. Search for a client or vendor to start a chat."}</Empty>}
          <div className={cx("grid gap-1 lg:max-h-[68vh] lg:overflow-y-auto", shown.length > 0 && "card p-1.5")}>
            {shown.map((x) => (
              <button key={x.key} type="button" onClick={() => go(x)} aria-current={t?.key === x.key || undefined} className={cx("w-full rounded-lg px-3 py-2.5 text-left hover:bg-raised", t?.key === x.key && "bg-raised")}>
                <span className="flex items-baseline gap-2">
                  <b className={cx("min-w-0 flex-1 truncate text-[14.5px]", x.unread ? "font-bold" : "font-semibold")}>{x.name}</b>
                  {x.last && <span className="flex-none text-xs text-mute">{when(x.last.at)}</span>}
                </span>
                <span className="block truncate text-xs text-mute">{x.vendorId ? `Vendor · ${eventName(x.b)}` : "Client"}{x.b.date && ` · ${fmtShort(x.b.date)}`}</span>
                <span className="mt-0.5 flex items-center gap-2">
                  <span className={cx("min-w-0 flex-1 truncate text-[13.5px]", x.unread ? "font-medium text-ink" : "text-soft")}>{x.last ? `${x.last.side === "team" ? "You: " : ""}${x.last.text}` : "No messages yet"}</span>
                  {x.unread > 0 && <span className="flex-none rounded-full bg-brand px-2 text-[11px] font-bold leading-5 text-onbrand">{x.unread}</span>}
                </span>
              </button>
            ))}
          </div>
        </section>
        <section className={cx("min-w-0", !t && "max-lg:hidden")} aria-label="Chat">
          {t ? (
            <div className="card flex h-[calc(100dvh-150px)] min-h-[420px] flex-col p-4 max-lg:mt-3 lg:h-[76vh]">
              <header className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                <button type="button" aria-label="All chats" onClick={() => setParams({})} className="-ml-1 grid h-10 w-10 place-items-center rounded-lg hover:bg-raised lg:hidden"><ArrowLeft className="h-5 w-5" /></button>
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-base font-semibold">{t.name}</b>
                  <Link to={`/event/${t.b.id}`} className="flex items-center gap-1 truncate text-[13px] text-soft hover:text-ink"><CalendarDays className="h-3.5 w-3.5 flex-none" />{eventName(t.b)}{t.b.date && `, ${fmtShort(t.b.date)}`}</Link>
                </span>
                {t.phone && <LinkButton size="sm" variant="line" href={`tel:${t.phone}`} aria-label={`Call ${t.name}`}><Phone /> <span className="max-sm:hidden">Call</span></LinkButton>}
                {t.vendorId && <span className="flex w-full flex-wrap items-center gap-2"><VendorState t={t} /><span className="flex-1" /><JobLinkButton key={t.key} b={t.b} vendorId={t.vendorId} /></span>}
              </header>
              <ChatBox key={t.key} t={t} className="flex-1" />
            </div>
          ) : (
            <Empty>Choose a chat to read it.</Empty>
          )}
        </section>
      </div>
    </div>
  );
}

function VendorState({ t }: { t: Thread }) {
  const { db } = useStore();
  const st = LINK_STATE[linkState(t.b, t.vendorId, linkOf(db, t.b.id, t.vendorId))];
  return <Pill tone={st.tone}>{st.label}</Pill>;
}
