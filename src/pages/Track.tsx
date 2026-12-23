import { CalendarDays, Check, MapPin, MessageCircle, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Logo } from "../components/Brand";
import { Chat } from "../components/Chat";
import { Updates } from "../components/Updates";
import { daysUntil, fmtLong, rupees, waNumber } from "../domain/format";
import type { TrackingView } from "../domain/types";
import { fetchTracking, isReady, summarize } from "../lib/tracking";

const PILL: Record<string, [string, string]> = {
  paid: ["Paid", "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"],
  part: ["Part paid", "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"],
  over: ["Overdue", "bg-kumkum-50 text-kumkum dark:bg-kumkum/20 dark:text-accent"],
  due: ["Upcoming", "bg-tint text-soft"],
};

function Card({ title, aside, children }: { title: string; aside?: string; children: React.ReactNode }) {
  return (
    <section className="card animate-rise p-5 shadow-soft sm:p-6">
      <h2 className="mb-3 flex items-baseline justify-between gap-3 text-lg font-extrabold">
        {title}
        {aside && <span className="text-sm font-semibold text-soft">{aside}</span>}
      </h2>
      {children}
    </section>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex min-h-[80vh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">{children}</div>;
}

export default function Track() {
  const { token = "" } = useParams();
  const [data, setData] = useState<TrackingView | null>(null);
  const [failed, setFailed] = useState(false);
  const [barW, setBarW] = useState(0);

  useEffect(() => {
    const ctl = new AbortController();
    const load = () =>
      fetchTracking(token, ctl.signal)
        .then((d) => {
          setData(d);
          setFailed(false);
        })
        .catch((e: unknown) => {
          if ((e as Error).name !== "AbortError") setFailed(true);
        });
    load();
    const t = setInterval(() => !document.hidden && load(), 20_000);
    const onShow = () => !document.hidden && load();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      ctl.abort();
      clearInterval(t);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [token]);

  useEffect(() => {
    if (data?.type) document.title = `${data.type} · ${data.business?.name || ""}`;
  }, [data]);

  const s = data?.status === "ok" ? summarize(data) : null;
  useEffect(() => {
    if (!s) return;
    const id = setTimeout(() => setBarW(s.total ? Math.min(100, (s.paid / s.total) * 100) : 0), 120);
    return () => clearTimeout(id);
  }, [s?.paid, s?.total]); // eslint-disable-line react-hooks/exhaustive-deps

  if (failed && !data)
    return (
      <Center>
        <h1 className="font-display text-3xl">We could not load your event</h1>
        <p className="text-soft">Check your internet connection and try again.</p>
        <button className="btn-primary" onClick={() => location.reload()}>
          Try again
        </button>
      </Center>
    );
  if (!data)
    return (
      <Center>
        <div className="h-16 w-16 animate-pulse rounded-2xl bg-kumkum/80" />
        <p className="text-soft">Loading your event…</p>
      </Center>
    );

  const biz = data.business || {};
  const wa = biz.phone ? waNumber(biz.phone) : "";

  if (data.status !== "ok")
    return (
      <Center>
        <div className="grid h-20 w-20 place-items-center rounded-3xl bg-kumkum">
          <Logo className="h-14 w-14" />
        </div>
        {data.status === "expired" ? (
          <>
            <h1 className="font-display text-4xl">Thank you{data.customer ? `, ${data.customer}` : ""}</h1>
            <p className="text-soft">Your {data.type || "event"} is complete and this tracking page is now closed. It was a joy to be part of your celebration.</p>
            {wa && (
              <a className="btn-primary w-full" href={`https://wa.me/${wa}`}>
                Message {biz.name || "us"}
              </a>
            )}
          </>
        ) : (
          <>
            <h1 className="font-display text-4xl">Link not found</h1>
            <p className="text-soft">Please check the link you received, or ask us for a new one.</p>
          </>
        )}
      </Center>
    );

  const d = data;
  const sum = s!;
  const n = daysUntil(d.date);
  const items = d.items || [];
  const tasks = (d.tasks || []).slice().sort((a, b) => (a.due || "").localeCompare(b.due || ""));
  // Services grouped under each function (Haldi, Mehendi…), then anything for the whole event.
  const fnNames = new Set((d.functions || []).map((f) => f.name));
  const groups = [
    ...(d.functions || []).map((f) => {
      const its = items.filter((i) => i.fn === f.name);
      const place = its.find((i) => i.cat === "Hall" && i.vendor)?.vendor;
      return { key: f.name, fn: f, items: its, place };
    }),
    { key: "Whole event", fn: undefined, items: items.filter((i) => !fnNames.has(i.fn)), place: undefined },
  ].filter((g) => g.fn || g.items.length);

  return (
    <div className="min-h-screen pb-16">
      <header className="relative overflow-hidden bg-kumkum px-5 pb-24 pt-6 text-white">
        <Logo className="absolute -right-6 -top-6 h-48 w-48 opacity-15" />
        <div className="mx-auto max-w-2xl">
          <p className="font-display text-xl text-turmeric">{biz.name}</p>
          <h1 className="mt-5 font-display text-4xl leading-tight sm:text-5xl">Namaskaram{d.customer ? `, ${d.customer}` : ""}</h1>
          <p className="mt-2 text-white/85">Here is everything about your {d.type || "event"}, updated live.</p>
        </div>
      </header>

      <main className="mx-auto -mt-16 grid max-w-2xl gap-4 px-4">
        <section className="card grid animate-rise grid-cols-[auto_1fr] items-center gap-5 p-5 shadow-lift">
          <div className="grid h-24 w-24 place-content-center rounded-2xl bg-turmeric text-center text-maroon">
            {n != null && n >= 0 ? (
              <>
                <b className="font-display text-4xl leading-none">{n}</b>
                <span className="text-xs font-bold">{n === 1 ? "day" : "days"} to go</span>
              </>
            ) : (
              <>
                <Check className="mx-auto h-9 w-9" />
                <span className="text-xs font-bold">Done</span>
              </>
            )}
          </div>
          <div className="grid gap-1.5 text-sm">
            <b className="text-lg">{d.type}</b>
            <span className="flex items-center gap-2 text-soft">
              <CalendarDays className="h-4 w-4" /> {fmtLong(d.date)}
            </span>
            <span className="flex items-center gap-2 text-soft">
              <MapPin className="h-4 w-4" /> {d.venue?.name || "Venue to be confirmed"}
              {d.venue?.area ? `, ${d.venue.area}` : ""}
            </span>
            {!!d.guests && (
              <span className="flex items-center gap-2 text-soft">
                <Users className="h-4 w-4" /> {d.guests} guests
              </span>
            )}
          </div>
        </section>

        <Updates list={d.updates} />

        <Card title="Where things stand">
          <ol>
            {sum.steps.map((st, i) => {
              const cur = i === sum.current;
              return (
                <li key={st.label} className="relative grid grid-cols-[30px_1fr] gap-3 pb-4 last:pb-0">
                  {i < sum.steps.length - 1 && <span className={`absolute left-[14px] top-7 bottom-0 w-0.5 ${st.done ? "bg-leaf" : "bg-line"}`} />}
                  <span className={`relative z-10 grid h-[30px] w-[30px] place-items-center rounded-full ${st.done ? "bg-leaf text-white" : cur ? "border-[3px] border-kumkum bg-surface" : "bg-line"}`}>
                    {st.done && <Check className="h-4 w-4" strokeWidth={3} />}
                  </span>
                  <div className="pt-0.5">
                    <b className={cur ? "text-kumkum dark:text-accent" : ""}>{st.label}</b>
                    {cur && <span className="block text-sm text-soft">We are working on this now</span>}
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>

        <Chat token={token} business={biz.name || "us"} hint="Ask us anything about your event. Our reply comes here." />

        <Card title={d.functions?.length ? "Your functions" : "Your services and team"}>
          {groups.map((g) => (
            <div key={g.key} className={g.fn ? "mb-4 rounded-2xl border border-line p-4 last:mb-0" : "mt-2"}>
              {g.fn && (
                <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
                  <b className="text-lg">{g.fn.name}</b>
                  <span className="text-sm text-soft">
                    {fmtLong(g.fn.date || d.date)}
                    {g.fn.time && ` · ${g.fn.time}`}
                    {` · ${g.fn.guests || d.guests || "?"} guests`}
                  </span>
                  {g.place && (
                    <span className="mt-1 flex w-full items-center gap-1.5 text-sm font-semibold">
                      <MapPin className="h-4 w-4 text-kumkum dark:text-accent" /> {g.place}
                    </span>
                  )}
                </div>
              )}
              {!g.fn && d.functions?.length ? <b className="mb-1 block">For the whole event</b> : null}
              {g.items.map((i, k) => {
                const ok = isReady(i.vstatus);
                const hall = i.cat === "Hall";
                return (
                  <div key={k} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
                    <span className="flex-1">
                      <span className="block text-sm text-soft">{hall ? "Hall" : i.name}</span>
                      <b>{i.vstatus === "self" ? biz.name || "Our team" : i.vendor && (ok || hall) ? i.vendor : "Being arranged"}</b>
                      {i.desc && <span className="block text-sm text-soft">{i.desc}</span>}
                    </span>
                    <span className={`whitespace-nowrap text-sm font-bold ${ok ? "text-leaf dark:text-leaf-400" : "text-amber-700 dark:text-amber-400"}`}>{ok ? "Confirmed" : hall && i.vendor ? "Reserved" : "In progress"}</span>
                  </div>
                );
              })}
              {!g.items.length && <p className="py-2 text-sm text-soft">We are preparing this.</p>}
            </div>
          ))}
          {!items.length && !d.functions?.length && <p className="text-soft">We are preparing your plan.</p>}
        </Card>

        <Card title="Payments">
          {sum.priceChanged && (
            <div className="mb-4 rounded-xl bg-amber-50 px-3.5 py-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-200">
              <b className="block">Your total has changed since the agreement</b>
              <span>
                Agreed at {rupees(d.agreement!.sentTotal!)}, now {rupees(sum.total)}
                {sum.total > d.agreement!.sentTotal! ? " — this reflects extra services added after signing." : "."} Message us if you have any questions.
              </span>
            </div>
          )}
          <div className="my-2 h-3 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-leaf transition-[width] duration-1000 ease-out" style={{ width: `${barW}%` }} />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              ["Total", rupees(sum.total), ""],
              ["Paid", rupees(sum.paid), "text-leaf dark:text-leaf-400"],
              ["Balance", sum.balance > 0 ? rupees(sum.balance) : "Nil", sum.balance > 0 ? "text-kumkum dark:text-accent" : "text-leaf"],
            ].map(([l, v, c]) => (
              <div key={l}>
                <span className="block text-xs text-soft">{l}</span>
                <b className={`text-lg tabular-nums sm:text-xl ${c}`}>{v}</b>
              </div>
            ))}
          </div>
          {sum.schedule.length > 0 && (
            <div className="mt-4">
              {sum.schedule.map((r, i) => (
                <div key={i} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
                  <span className="flex-1">
                    <b>{r.label}</b>
                    {r.due && <span className="block text-sm text-soft">Due {fmtLong(r.due)}</span>}
                  </span>
                  <span className="text-right">
                    <b className="tabular-nums">{rupees(r.amt)}</b>
                    <span className={`mt-1 block rounded-full px-2.5 py-0.5 text-xs font-bold ${PILL[r.st][1]}`}>{PILL[r.st][0]}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
          {!!d.payments?.length && (
            <div className="mt-4">
              <b className="text-sm">Receipts</b>
              {d.payments.map((p) => (
                <div key={p.receiptNo} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
                  <span className="flex-1 text-sm">
                    {p.amount < 0 && <b>Refund · </b>}
                    {fmtLong(p.date)} · {p.mode}
                    <span className="block text-soft">{p.receiptNo}</span>
                  </span>
                  <b className="tabular-nums">{p.amount < 0 ? `− ${rupees(-p.amount)}` : rupees(p.amount)}</b>
                </div>
              ))}
            </div>
          )}
        </Card>

        {tasks.length > 0 && (
          <Card title="Preparation checklist" aside={`${sum.tasksDone} of ${tasks.length}`}>
            {tasks.map((t, i) => (
              <div key={i} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
                <span className={`grid h-[22px] w-[22px] flex-none place-items-center rounded-md border-2 ${t.done ? "border-leaf bg-leaf text-white" : "border-line"}`}>
                  {t.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                </span>
                <span className={`flex-1 ${t.done ? "text-soft line-through" : ""}`}>{t.title}</span>
                <span className="text-xs text-soft">{t.due ? fmtLong(t.due).replace(/^\w+, /, "") : ""}</span>
              </div>
            ))}
          </Card>
        )}

        {!!d.runsheet?.length && (
          <Card title="Plan for the day">
            {d.runsheet.map((r, i) => (
              <div key={i} className="flex gap-4 border-b border-line py-3 last:border-0">
                <b className="w-14 tabular-nums">{r.time}</b>
                <span className="flex-1">{r.what}</span>
              </div>
            ))}
          </Card>
        )}

        {wa && (
          <a className="btn mt-2 min-h-14 rounded-2xl bg-leaf text-white hover:bg-leaf-400" href={`https://wa.me/${wa}?text=${encodeURIComponent(`Namaskaram, question about my booking ${d.code || ""}`)}`}>
            <MessageCircle className="h-5 w-5" /> Message us on WhatsApp
          </a>
        )}
        <p className="mt-2 text-center text-xs text-soft">Booking {d.code} · This private page closes after your event is complete.</p>
      </main>
    </div>
  );
}
