import { CalendarDays, Check, Clock, MapPin, MessageCircle, UserRound, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Logo } from "../components/Brand";
import { Chat } from "../components/Chat";
import { fmtLong, rupees, waNumber } from "../domain/format";
import { fetchJob, replyJob, type JobView } from "../lib/chat";

/** A vendor's private page for one event: their work, their answer, their money, and a chat with us. */
export default function Job() {
  const { token = "" } = useParams();
  const [d, setD] = useState<JobView | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const ctl = new AbortController();
    const load = () =>
      fetchJob(token, ctl.signal).then(
        (v) => (setD(v), setFailed(false)),
        (e: Error) => e.name !== "AbortError" && setFailed(true),
      );
    load();
    const t = setInterval(() => !document.hidden && load(), 60_000);
    return () => {
      ctl.abort();
      clearInterval(t);
    };
  }, [token]);
  useEffect(() => {
    document.title = `Your work · ${d?.business?.name || "Nandan Events"}`;
  }, [d?.business?.name]);

  if (!d || d.status !== "ok")
    return (
      <div className="mx-auto flex min-h-[80vh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        {!d && !failed ? (
          <p className="text-soft">Loading your work…</p>
        ) : !d ? (
          <>
            <h1 className="font-display text-3xl">We could not load this page</h1>
            <p className="text-soft">Check your internet connection and try again.</p>
            <button className="btn-primary" onClick={() => location.reload()}>Try again</button>
          </>
        ) : (
          <>
            <h1 className="font-display text-4xl">This link is closed</h1>
            <p className="text-soft">The event is over, or the work has changed. Please call us if you were expecting to see it.</p>
          </>
        )}
      </div>
    );

  const biz = d.business!;
  const jobs = d.jobs || [];
  const agreed = Number(d.agreed) || 0;
  const paid = Number(d.paid) || 0;
  const answered = d.reply && !d.changed;
  async function answer(reply: "yes" | "no") {
    setBusy(true);
    setErr("");
    try {
      setD(await replyJob(token, reply));
      setAsking(false);
    } catch {
      setErr("Not saved. Check your internet and try again.");
    }
    setBusy(false);
  }

  return (
    <div className="min-h-screen pb-24">
      <header className="relative overflow-hidden bg-kumkum px-5 pb-20 pt-6 text-white">
        <Logo className="absolute -right-6 -top-6 h-48 w-48 opacity-15" />
        <div className="mx-auto max-w-2xl">
          <p className="font-display text-xl text-turmeric">{biz.name}</p>
          <h1 className="mt-4 font-display text-4xl leading-tight">Namaskaram, {d.vendor}</h1>
          <p className="mt-2 text-white/85">
            Your work for {d.event?.client ? `${d.event.client}, ` : ""}{d.event?.type || "the event"}
          </p>
        </div>
      </header>
      <main className="relative z-10 mx-auto -mt-12 grid max-w-2xl gap-4 px-4">
        <section className="card p-5 shadow-lift sm:p-6">
          {jobs.map((j, i) => (
            <div key={i} className="mb-4 grid gap-1.5 border-b border-line pb-4 last:mb-0 last:border-0 last:pb-0">
              <b className="text-lg leading-snug">
                {j.name}
                {j.qty > 1 && <span className="font-semibold text-soft"> × {j.qty}</span>}
              </b>
              {j.details && <span className="text-soft">{j.details}</span>}
              <Line icon={CalendarDays}>
                {j.fn && `${j.fn}, `}
                {j.days.length ? j.days.map(fmtLong).join("; ") : "Date to be confirmed"}
              </Line>
              {j.time && <Line icon={Clock}>{j.arrive ? "Please reach by" : "Starts at"} {j.time}</Line>}
              <Line icon={MapPin}>{j.place || "Place to be confirmed"}</Line>
              {!!(j.guests || d.event?.guests) && <Line icon={Users}>About {j.guests || d.event?.guests} guests</Line>}
              {j.lead && <Line icon={UserRound}>Our person there: {j.lead}</Line>}
            </div>
          ))}
        </section>

        {(agreed > 0 || paid > 0) && (
          <section className="card grid grid-cols-3 gap-2 p-5 shadow-soft sm:p-6">
            {[["Your amount", rupees(agreed)], ["Paid to you", rupees(paid)], ["Balance", agreed > paid ? rupees(agreed - paid) : "Nil"]].map(([l, v]) => (
              <div key={l}><span className="block text-xs text-soft">{l}</span><b className="text-lg tabular-nums sm:text-xl">{v}</b></div>
            ))}
          </section>
        )}

        <section className="card p-5 shadow-soft sm:p-6" aria-live="polite">
          {d.changed && <p className="mb-3 rounded-xl bg-amber-50 px-3.5 py-3 text-sm font-semibold text-amber-900 dark:bg-amber-900/20 dark:text-amber-200">The date has changed since you answered. Please check it and answer again.</p>}
          {answered && d.reply === "yes" ? (
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 flex-none place-items-center rounded-full bg-leaf text-white"><Check className="h-6 w-6" strokeWidth={3} /></span>
              <span className="flex-1"><b className="block text-lg">You confirmed this work</b><span className="text-sm text-soft">Thank you. Message us below if anything changes.</span></span>
            </div>
          ) : answered ? (
            <>
              <b className="block text-lg">You said you can't come</b>
              <p className="text-sm text-soft">We have been told. If that changed, you can still confirm.</p>
              <button type="button" disabled={busy} onClick={() => answer("yes")} className="btn mt-3 w-full bg-leaf text-white">I can come now</button>
            </>
          ) : (
            <>
              <b className="block text-lg">Can you do this work?</b>
              <div className="mt-3 grid gap-2">
                <button type="button" disabled={busy} onClick={() => answer("yes")} className="btn min-h-14 bg-leaf text-lg text-white">
                  <Check className="h-5 w-5" /> {busy ? "Saving…" : "Yes, I confirm"}
                </button>
                {asking ? (
                  <button type="button" disabled={busy} onClick={() => answer("no")} className="btn border border-kumkum text-kumkum dark:text-accent">Tap again: I can't come</button>
                ) : (
                  <button type="button" disabled={busy} onClick={() => setAsking(true)} className="btn border border-line">I can't come</button>
                )}
              </div>
            </>
          )}
          {err && <p role="alert" className="mt-3 text-sm font-semibold text-kumkum dark:text-accent">{err}</p>}
        </section>

        <Chat token={token} business={biz.name} hint="Ask us anything about this work." button={false} />
        {biz.phone && (
          <a className="btn border border-line bg-surface" href={`https://wa.me/${waNumber(biz.phone)}`}><MessageCircle className="h-5 w-5 text-leaf" /> WhatsApp or call us</a>
        )}
        <p className="text-center text-xs text-soft">This page is private to you. Please don't share the link.</p>
      </main>
    </div>
  );
}

function Line({ icon: Icon, children }: { icon: typeof Clock; children: React.ReactNode }) {
  return <span className="flex items-start gap-2 text-[15px]"><Icon className="mt-0.5 h-4 w-4 flex-none text-kumkum dark:text-accent" /><span>{children}</span></span>;
}
