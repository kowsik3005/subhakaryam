import { Check, ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { FAQ, FUNCTIONS, HALLS, PACKAGES, STEPS, WHY } from "../content/site";
import { FunctionIcon } from "./FunctionIcon";
import { MandapamScene } from "./MandapamScene";
import { Reveal } from "./Reveal";

export function Hero() {
  return (
    <section id="top" className="relative overflow-hidden bg-turmeric text-maroon">
      <div aria-hidden className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-white/25 blur-3xl" />
      <div className="wrap grid items-center gap-8 pt-10 sm:pt-16 lg:grid-cols-[1.05fr_1fr]">
        <div className="pb-8 lg:pb-20">
          <p className="kicker animate-rise !text-kumkum">
            <span className="h-px w-8 bg-kumkum" /> Function planning in Kavali
          </p>
          <h1 className="animate-rise font-display text-[42px] leading-[1.02] tracking-tight [animation-delay:80ms] sm:text-6xl lg:text-[68px]">
            Every family function, <em className="text-kumkum">handled</em> by one trusted team
          </h1>
          <p className="mt-6 max-w-xl animate-rise text-lg leading-relaxed text-[#5a3a1c] [animation-delay:160ms] sm:text-xl">
            From the kalyana mandapam to decoration, photography, food and sound, we arrange it all. One written quote, one payment plan, and one of us with you from setup to the last guest.
          </p>
          <div className="mt-8 flex animate-rise flex-wrap gap-3 [animation-delay:240ms]">
            <a href="#contact" className="btn-primary">
              Check your date
            </a>
            <a href="#halls" className="btn-ghost text-maroon">
              Find a hall
            </a>
          </div>
          <ul className="mt-8 flex animate-rise flex-wrap gap-x-6 gap-y-2 text-[15px] font-semibold [animation-delay:320ms]">
            {["Written quote first", "Receipt for every rupee", "Backup for every vendor"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-kumkum text-white">
                  <Check className="h-3 w-3" strokeWidth={4} />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <MandapamScene className="block h-[300px] w-full self-end sm:h-[420px] lg:h-[520px]" />
      </div>
    </section>
  );
}

function SectionHead({ kicker, title, lead }: { kicker: string; title: string; lead?: string }) {
  return (
    <Reveal className="grid items-end gap-6 md:grid-cols-2">
      <div>
        <p className="kicker">{kicker}</p>
        <h2 className="h2">{title}</h2>
      </div>
      {lead && <p className="lead">{lead}</p>}
    </Reveal>
  );
}

export function Functions() {
  return (
    <section id="functions" className="band">
      <div className="wrap">
        <SectionHead kicker="What we plan" title="Functions, big and small" lead="Each function gets a written plan with the hall, vendors, timings and every rupee listed before you pay an advance." />
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FUNCTIONS.map((f, i) => (
            <Reveal key={f.title} delay={i * 60}>
              <article className="card group h-full p-6 transition duration-300 hover:-translate-y-1 hover:border-transparent hover:shadow-lift">
                <div className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-tint transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                  <FunctionIcon name={f.icon} />
                </div>
                <h3 className="text-xl font-bold">{f.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-soft">{f.text}</p>
              </article>
            </Reveal>
          ))}
          <Reveal delay={FUNCTIONS.length * 60}>
            <a href="#contact" className="flex h-full flex-col justify-between rounded-3xl bg-kumkum p-6 text-white transition hover:-translate-y-1 hover:shadow-lift">
              <span className="font-display text-2xl leading-tight">Something else? Upanayanam, half-saree, corporate…</span>
              <span className="mt-6 font-bold">Tell us about it →</span>
            </a>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function HowItWorks() {
  return (
    <section id="how" className="band bg-tint">
      <div className="wrap">
        <SectionHead kicker="How we work" title="Four simple steps" />
        <ol className="relative mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          <span aria-hidden className="absolute left-[12%] right-[12%] top-7 hidden h-0.5 bg-[repeating-linear-gradient(90deg,#b3122e_0_8px,transparent_8px_16px)] opacity-40 lg:block" />
          {STEPS.map((s, i) => (
            <Reveal key={s.title} delay={i * 100}>
              <li className="relative text-center">
                <span className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-full bg-kumkum font-display text-2xl text-white ring-8 ring-tint">{i + 1}</span>
                <h3 className="text-xl font-bold">{s.title}</h3>
                <p className="mx-auto mt-2 max-w-xs text-[15px] leading-relaxed text-soft">{s.text}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function Packages() {
  return (
    <section id="packages" className="band">
      <div className="wrap">
        <SectionHead kicker="Packages" title="Choose how much we handle" lead="Every package is priced in a written quote after we confirm vendor rates for your date and guest count." />
        <div className="mt-12 grid items-stretch gap-5 lg:grid-cols-3">
          {PACKAGES.map((p, i) => (
            <Reveal key={p.name} delay={i * 80} className="h-full">
              <article
                className={`relative flex h-full flex-col rounded-3xl p-8 transition duration-300 hover:-translate-y-1 hover:shadow-lift ${
                  p.featured ? "bg-kumkum text-white shadow-soft lg:-my-4 lg:py-12" : "card"
                }`}
              >
                {p.featured && <span className="mb-4 self-start rounded-full bg-turmeric px-3 py-1 text-xs font-bold uppercase tracking-wider text-maroon">Most chosen</span>}
                <h3 className="font-display text-3xl">{p.name}</h3>
                <p className={`mt-1 text-sm font-semibold ${p.featured ? "text-white/80" : "text-soft"}`}>{p.for}</p>
                <ul className="my-7 grid flex-1 content-start gap-3">
                  {p.items.map((it) => (
                    <li key={it} className="flex gap-3 text-[15px]">
                      <Check className={`mt-0.5 h-5 w-5 flex-none ${p.featured ? "text-turmeric" : "text-leaf dark:text-leaf-400"}`} />
                      {it}
                    </li>
                  ))}
                </ul>
                <a href="#contact" className={p.featured ? "btn bg-white text-kumkum hover:bg-turmeric-100" : "btn-ghost"}>
                  Ask for a quote
                </a>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function HallArt({ c, i }: { c: string[]; i: number }) {
  return (
    <svg className="block h-36 w-full" viewBox="0 0 300 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="300" height="130" fill={c[1]} />
      <path d={`M60 130V70Q150 ${10 + i * 4} 240 70V130`} fill={c[0]} />
      <path d={`M95 130V86Q150 ${50 + i * 3} 205 86V130`} fill={c[1]} opacity=".9" />
      {[0, 1, 2, 3, 4, 5, 6].map((k) => (
        <circle key={k} cx={70 + k * 27} cy={62 - Math.sin((k / 6) * Math.PI) * 30 + i} r="6" fill="#fff" opacity=".85" />
      ))}
    </svg>
  );
}

export function Halls({ onPick }: { onPick: (hall: string) => void }) {
  const areas = useMemo(() => ["All", ...new Set(HALLS.map((h) => h.area))], []);
  const caps: [string, number][] = [["Any size", 0], ["100+", 100], ["300+", 300], ["600+", 600], ["1000+", 1000]];
  const [area, setArea] = useState("All");
  const [cap, setCap] = useState(0);
  const list = HALLS.filter((h) => (area === "All" || h.area === area) && h.cap >= cap);
  const seg = "min-h-10 rounded-full border-[1.5px] px-4 text-sm font-semibold transition";
  return (
    <section id="halls" className="band bg-tint">
      <div className="wrap">
        <SectionHead kicker="Kalyana mandapams and function halls" title="Find a hall by area" lead="Choose your area and guest count. We check the date with the hall and book it for you." />
        <div className="mt-10 flex flex-wrap gap-x-6 gap-y-3">
          <div role="group" aria-label="Area" className="flex flex-wrap gap-2">
            {areas.map((a) => (
              <button key={a} aria-pressed={area === a} onClick={() => setArea(a)} className={`${seg} ${area === a ? "border-ink bg-ink text-bg" : "border-line bg-surface hover:border-soft"}`}>
                {a === "All" ? "All areas" : `Sample area ${a}`}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Guests" className="flex flex-wrap gap-2">
            {caps.map(([l, v]) => (
              <button key={v} aria-pressed={cap === v} onClick={() => setCap(v)} className={`${seg} ${cap === v ? "border-ink bg-ink text-bg" : "border-line bg-surface hover:border-soft"}`}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((h, i) => (
            <article key={h.name} className="card flex animate-rise flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-lift" style={{ animationDelay: `${i * 60}ms` }}>
              <HallArt c={h.c} i={i} />
              <div className="flex flex-1 flex-col gap-3 p-6">
                <h3 className="text-lg font-bold">{h.name}</h3>
                <div className="flex flex-wrap gap-1.5">
                  {[`Sample area ${h.area}`, `Up to ${h.cap} guests`, h.type].map((c) => (
                    <span key={c} className="rounded-full bg-tint px-2.5 py-0.5 text-xs font-semibold">
                      {c}
                    </span>
                  ))}
                </div>
                <p className="flex-1 text-sm text-soft">{h.fac.join(" · ")}</p>
                <a href="#contact" onClick={() => onPick(h.name)} className="btn-ghost btn-sm self-start">
                  Check this hall
                </a>
              </div>
            </article>
          ))}
          {!list.length && <p className="text-soft">No hall matches. Tell us your needs and we will find one.</p>}
        </div>
        <p className="mt-6 text-sm text-soft">Sample listings shown. Real halls appear here after we visit them and they agree to be listed.</p>
      </div>
    </section>
  );
}

export function WhyUs() {
  return (
    <section id="why" className="band bg-kumkum text-white">
      <div className="wrap">
        <Reveal>
          <p className="kicker !text-turmeric">Why families choose us</p>
          <h2 className="h2 max-w-2xl">We solve what usually goes wrong</h2>
        </Reveal>
        <div className="mt-12 grid gap-px overflow-hidden rounded-3xl bg-white/15 sm:grid-cols-2 lg:grid-cols-3">
          {WHY.map((w, i) => (
            <Reveal key={w.title} delay={i * 60} className="h-full">
              <div className="h-full bg-kumkum p-7 transition-colors hover:bg-kumkum-600">
                <span className="font-display text-5xl leading-none text-turmeric">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-4 text-xl font-bold">{w.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-white/85">{w.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section id="faq" className="band bg-tint">
      <div className="wrap grid gap-10 lg:grid-cols-[.8fr_1.2fr]">
        <Reveal>
          <p className="kicker">Questions</p>
          <h2 className="h2">Families often ask</h2>
        </Reveal>
        <div>
          {FAQ.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q} className="border-b border-line">
                <h3>
                  <button className="flex w-full items-center justify-between gap-4 py-5 text-left text-lg font-bold" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? -1 : i)}>
                    {f.q}
                    <ChevronDown className={`h-5 w-5 flex-none text-accent transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                </h3>
                <div className={`grid transition-[grid-template-rows] duration-300 ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                  <p className="overflow-hidden text-soft">
                    <span className="block pb-5">{f.a}</span>
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
