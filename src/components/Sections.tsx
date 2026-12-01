import { Check, ChevronDown } from "lucide-react";
import { useState } from "react";
import { FAQ, FUNCTIONS, PACKAGES, STEPS, VENUE_POINTS, WHY } from "../content/site";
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
            <a href="#packages" className="btn-ghost text-maroon">
              See packages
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

export function VenueHelp() {
  return (
    <section id="venue" className="band bg-tint">
      <div className="wrap">
        <SectionHead kicker="Kalyana mandapams and function halls" title="We find and book the hall for you" lead="No hunting from hall to hall. We check which halls are free on your dates and book the right one for your guest count and budget." />
        <ol className="mt-12 grid gap-5 md:grid-cols-3">
          {VENUE_POINTS.map((v, i) => (
            <Reveal key={v.title} delay={i * 80} className="h-full">
              <li className="card flex h-full flex-col gap-3 p-7">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-kumkum font-display text-xl text-white">{i + 1}</span>
                <h3 className="text-xl font-bold">{v.title}</h3>
                <p className="text-[15px] leading-relaxed text-soft">{v.text}</p>
              </li>
            </Reveal>
          ))}
        </ol>
        <Reveal delay={240}>
          <a href="#contact" className="btn-primary mt-10">
            Tell us your dates
          </a>
        </Reveal>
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
