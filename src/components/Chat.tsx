import { MessageCircle, Send } from "lucide-react";
import { Fragment, useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { dayLabel, fetchChat, sendChat, timeLabel, type ChatMessage } from "../lib/chat";

/** The chat behind a private link, for clients and vendors. Hidden until the database supports it. */
export function Chat({ token, business, hint, button = true }: { token: string; business: string; hint: string; button?: boolean }) {
  const [msgs, setMsgs] = useState<ChatMessage[] | null>(null);
  const [off, setOff] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [inView, setInView] = useState(false);
  const box = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);

  // Messages count as seen only while the chat is really on the screen.
  const ready = msgs !== null;
  useEffect(() => {
    if (!box.current) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 });
    io.observe(box.current);
    return () => io.disconnect();
  }, [ready]);

  const load = useCallback(
    (signal?: AbortSignal) =>
      fetchChat(token, inView && !document.hidden, signal)
        .then((v) => (v.status === "ok" ? setMsgs(v.messages || []) : setOff(true)))
        .catch(() => undefined),
    [token, inView],
  );
  useEffect(() => {
    if (off) return;
    const ctl = new AbortController();
    load(ctl.signal);
    const t = setInterval(() => !document.hidden && load(ctl.signal), inView ? 8_000 : 30_000);
    const back = () => !document.hidden && load(ctl.signal);
    document.addEventListener("visibilitychange", back);
    return () => {
      ctl.abort();
      clearInterval(t);
      document.removeEventListener("visibilitychange", back);
    };
  }, [load, inView, off]);

  // Keep the newest message in sight without moving the page.
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [msgs?.length]);

  if (off || !msgs) return null;
  const unread = msgs.filter((m) => !m.mine && !m.seen).length;

  async function send(e: FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    setErr("");
    try {
      const v = await sendChat(token, t);
      if (v.status === "ok") {
        setMsgs(v.messages || []);
        setText("");
      } else setErr(v.status === "slow_down" ? "That is a lot of messages at once. Please wait a few minutes." : "This chat is closed.");
    } catch (x) {
      setErr((x as Error).message === "slow_down" ? "Please wait a minute and try again." : "Not sent. Check your internet and try again.");
    }
    setBusy(false);
  }

  return (
    <>
      <section ref={box} id="chat" aria-label={`Chat with ${business}`} className="card scroll-mt-4 overflow-hidden shadow-soft">
        <h2 className="px-5 pt-5 text-lg font-extrabold sm:px-6">Chat with {business}</h2>
        <div ref={list} role="log" aria-live="polite" className="mt-3 max-h-[340px] overflow-y-auto border-y border-line bg-bg px-4 py-3">
          {!msgs.length && <p className="py-6 text-center text-sm text-soft">{hint}</p>}
          {msgs.map((m, i) => (
            <Fragment key={m.id}>
              {(!i || dayLabel(m.at) !== dayLabel(msgs[i - 1].at)) && <p className="my-2 text-center text-xs text-soft">{dayLabel(m.at)}</p>}
              <div className={`mb-2 flex ${m.mine ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-[15px] ${m.mine ? "rounded-br-md bg-kumkum text-white" : "rounded-bl-md border border-line bg-surface"}`}>
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                  <span className={`mt-0.5 block text-right text-[11px] ${m.mine ? "text-white/80" : "text-soft"}`}>
                    {timeLabel(m.at)}
                    {m.mine && (m.seen ? " · Seen" : " · Sent")}
                  </span>
                </div>
              </div>
            </Fragment>
          ))}
        </div>
        <form onSubmit={send} className="flex items-end gap-2 p-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            rows={Math.min(4, text.split("\n").length)}
            placeholder="Write a message"
            aria-label="Write a message"
            className="input min-h-12 flex-1 resize-none py-3"
          />
          <button type="submit" disabled={busy || !text.trim()} aria-label="Send" className="grid h-12 w-12 flex-none place-items-center rounded-full bg-kumkum text-white disabled:opacity-40">
            <Send className="h-5 w-5" />
          </button>
        </form>
        {err && <p role="alert" className="px-4 pb-3 text-sm font-semibold text-kumkum dark:text-accent">{err}</p>}
      </section>
      {button && !inView && (
        <a href="#chat" className="fixed bottom-5 right-4 z-30 flex min-h-12 items-center gap-2 rounded-full bg-kumkum px-5 text-[15px] font-bold text-white shadow-lift">
          <MessageCircle className="h-5 w-5" /> Chat
          {unread > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-turmeric px-1.5 text-xs text-maroon">{unread}</span>}
        </a>
      )}
    </>
  );
}
