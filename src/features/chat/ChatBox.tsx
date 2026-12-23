import { MessageCircle, Send } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useOps } from "../../data/ops";
import { useStore } from "../../data/store";
import { chatOpen, isUnread, linkOf, messagesOf, type Thread } from "../../domain/chat";
import { fmtShort, today, waLink } from "../../domain/format";
import { jobUrl, trackingUrl } from "../../lib/env";
import { Button, LinkButton, Textarea, cx } from "../../ui/kit";

const localDay = (iso: string) => new Date(iso).toLocaleDateString("en-CA");
const dayName = (d: string) => (d === today() ? "Today" : fmtShort(d));
const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

/** One chat. Opening it marks their messages as read for the whole team. */
export function ChatBox({ t, className }: { t: Thread; className?: string }) {
  const { db, canEdit } = useStore();
  const ops = useOps();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const msgs = useMemo(() => messagesOf(db, t.b.id, t.vendorId), [db, t.b.id, t.vendorId]);
  const link = t.vendorId ? linkOf(db, t.b.id, t.vendorId) : undefined;
  const url = t.vendorId ? (link ? jobUrl(link.token) : "") : trackingUrl(t.b.trackToken);
  const open = chatOpen(t.b, t.vendorId) && (!t.vendorId || !!link);
  const waiting = msgs.length > 0 && msgs[msgs.length - 1].side === "team" && !msgs[msgs.length - 1].readAt;

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.3 });
    if (root.current) io.observe(root.current);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [msgs.length, t.key]);
  useEffect(() => {
    // Only once the chat is really on screen, so a message is never marked read unseen.
    const mark = () => canEdit && inView && !document.hidden && ops.markRead(msgs.filter(isUnread));
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [msgs, inView, canEdit]);

  async function send() {
    if (!text.trim() || busy) return;
    setBusy(true);
    if (await ops.sendMessage(t.b, t.vendorId, text)) setText("");
    setBusy(false);
  }
  const onKey = (e: KeyboardEvent) => {
    // Enter sends on a computer; phones use the button, and Shift+Enter starts a new line.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia("(pointer: fine)").matches) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div ref={root} className={cx("flex min-h-0 flex-col", className)}>
      <div ref={list} role="log" aria-label={`Chat with ${t.name}`} className="min-h-[180px] flex-1 overflow-y-auto rounded-lg bg-raised/70 px-3 py-2.5">
        {!msgs.length && <p className="px-4 py-10 text-center text-sm text-soft">{t.vendorId ? "No messages with this vendor yet." : "No messages with this client yet. They can write from their tracking link."}</p>}
        {msgs.map((m, i) => {
          const mine = m.side === "team";
          return (
            <Fragment key={m.id}>
              {(!i || localDay(m.at) !== localDay(msgs[i - 1].at)) && <p className="my-2 text-center text-xs text-mute">{dayName(localDay(m.at))}</p>}
              <div className={cx("mb-1.5 flex", mine && "justify-end")}>
                <div className={cx("max-w-[82%] rounded-2xl px-3 py-1.5 text-[14.5px]", mine ? "rounded-br-md bg-brand text-onbrand" : "rounded-bl-md border border-line bg-surface")}>
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                  <span className={cx("block text-right text-[11px]", mine ? "opacity-85" : "text-mute")}>
                    {mine && m.by ? `${m.by} · ` : ""}{clock(m.at)}{mine && (m.readAt ? " · Seen" : " · Not seen yet")}
                  </span>
                </div>
              </div>
            </Fragment>
          );
        })}
      </div>
      {!open ? (
        <p className="pt-3 text-sm text-soft">{t.vendorId && chatOpen(t.b, t.vendorId) ? "Send this vendor their job link first. The chat opens on that page." : "This chat is closed. The messages stay here."}</p>
      ) : (
        canEdit && (
          <>
            <div className="flex items-end gap-2 pt-3">
              <Textarea value={text} maxLength={1000} rows={1} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} placeholder={`Write to ${t.name}`} aria-label={`Write to ${t.name}`} className="!min-h-11 flex-1 resize-none" />
              <Button onClick={send} disabled={busy || !text.trim()} aria-label="Send message"><Send /> <span className="max-sm:hidden">Send</span></Button>
            </div>
            {waiting && t.phone && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px] text-soft">
                <span className="flex-1">They see this when they open their page.</span>
                <LinkButton size="sm" variant="line" target="_blank" rel="noopener" href={waLink(t.phone, `Namaskaram ${t.name} garu, ${db.settings.name} has sent you a message. Please open: ${url}`)}><MessageCircle /> Tell them on WhatsApp</LinkButton>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}
