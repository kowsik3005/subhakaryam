import { ArrowRight, Check, ChevronDown, FileDown, MessageCircle, Phone, Quote, Star } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ABOUT, BUSINESS, CATALOGUE_PDF, FAQ, FUNCTIONS, HERO_WORDS, PACKAGES, PROMISES, RIBBON, SERVICE_GROUPS, STEPS, STORIES, VENUE_POINTS, WHY, telUrl, whatsappUrl } from "../content/site";
import { prefersReducedMotion, spotlight, useScrollProgress, useTilt } from "../lib/motion";
import { Diamond, Divider, FUNCTION_ICONS, FullLogo, Monogram, SERVICE_ICONS } from "./Brand";
import { Reveal, Words } from "./Reveal";
import { Sparkles } from "./Sparkles";

/* ------------------------------------------------------------------ Hero */

/** Animation delay that waits for the opening curtain (if it is showing). */
const after = (ms: number) => ({ animationDelay: `calc(var(--intro, 0s) + ${ms}ms)` });

/** The word in the headline that changes every few seconds. */
function RotatingWord() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const t = setInterval(() => setI((n) => (n + 1) % HERO_WORDS.length), 2400);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="relative inline-grid h-[1.15em] overflow-hidden align-bottom" aria-live="off">
      {HERO_WORDS.map((w, n) => (
        <span
          key={w}
          aria-hidden={n !== i}
          className={`col-start-1 row-start-1 text-foil transition-all duration-700 ease-silk ${n === i ? "translate-y-0 opacity-100" : n === (i - 1 + HERO_WORDS.length) % HERO_WORDS.length ? "-translate-y-full opacity-0" : "translate-y-full opacity-0"}`}
        >
          {w}
        </span>
      ))}
    </span>
  );
}

export function Hero() {
  const art = useRef<HTMLDivElement>(null);
  // Monogram drifts with the pointer and the scroll, for depth.
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let raf = 0;
    let px = 0;
    let py = 0;
    const apply = () => {
      raf = 0;
      const el = art.current;
      if (!el) return;
      const y = Math.min(window.scrollY, 900);
      el.style.transform = `translate3d(${px * 18}px, ${py * 14 + y * 0.18}px, 0)`;
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      px = e.clientX / window.innerWidth - 0.5;
      py = e.clientY / window.innerHeight - 0.5;
      queue();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", queue, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", queue);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <section id="top" className="grain relative isolate flex min-h-[100svh] items-center overflow-hidden bg-night text-cream">
      {/* Warm glows and drifting sparks. */}
      <div aria-hidden className="absolute -left-40 top-1/4 -z-10 h-[34rem] w-[34rem] rounded-full bg-gold/25 blur-[120px]" />
      <div aria-hidden className="absolute -right-32 -top-24 -z-10 h-[30rem] w-[30rem] rounded-full bg-bronze/60 blur-[110px]" />
      <div aria-hidden className="absolute bottom-0 left-1/2 -z-10 h-64 w-[60rem] -translate-x-1/2 rounded-full bg-gold-deep/30 blur-[120px]" />
      <Sparkles className="-z-10" />

      <div className="wrap grid items-center gap-10 pb-24 pt-28 lg:grid-cols-[1.15fr_.85fr] lg:pt-24">
        <div className="relative z-10 text-center lg:text-left">
          <p className="kicker animate-rise justify-center !text-gold-light lg:justify-start" style={after(100)}><span className="hidden sm:inline">Event planners ·&nbsp;</span>Kavali &amp; Nellore</p>
          <h1 className="font-display text-[46px] font-semibold leading-[0.98] tracking-tight sm:text-7xl lg:text-[88px]">
            <Words text="Your celebration," start={180} />
            <br />
            <span className="italic text-gold-light">
              <Words text="our responsibility." start={380} />
            </span>
          </h1>
          <p className="mx-auto mt-7 max-w-xl animate-rise text-lg leading-relaxed text-cream/75 sm:text-xl lg:mx-0" style={after(700)}>
            <span className="font-display text-2xl italic text-cream sm:text-[28px]">
              <RotatingWord />
            </span>
            <span className="mt-2 block">
              Hall, decoration, food, photography, makeup, purohit, mangala vadyam and wedding cars, planned and run by one trusted team, with one written quote and one of us beside you all day.
            </span>
          </p>
          <div className="mt-9 flex animate-rise flex-wrap justify-center gap-3 lg:justify-start" style={after(850)}>
            <a href="#contact" className="btn-gold">
              Check your date <ArrowRight className="h-4 w-4" />
            </a>
            <a href={whatsappUrl(`Namaskaram, I would like to plan a function with ${BUSINESS.name}.`)} target="_blank" rel="noopener" className="btn-line text-cream hover:text-gold-light">
              <MessageCircle className="h-4 w-4" /> WhatsApp
            </a>
            <a href={telUrl()} className="btn-line text-cream hover:text-gold-light">
              <Phone className="h-4 w-4" /> Call
            </a>
          </div>
          <p className="mt-5 animate-rise text-sm font-semibold text-gold-light/90" style={after(920)}>
            {BUSINESS.reply}
          </p>
          <ul className="mt-8 flex animate-rise flex-wrap justify-center gap-x-7 gap-y-3 text-sm font-semibold text-cream/80 lg:justify-start" style={after(1000)}>
            {PROMISES.map((p) => p.title).map((t) => (
              <li key={t} className="flex items-center gap-2">
                <Diamond className="h-3 w-3 text-gold" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        {/* The monogram, framed by slowly turning gold rings. */}
        <div className="relative mx-auto aspect-square w-[min(78vw,460px)] lg:w-full lg:max-w-[520px]" style={{ animation: "pop 1.6s cubic-bezier(.16,1,.3,1) both", ...after(0) }} aria-hidden="true">
          <div ref={art} className="absolute inset-0 will-change-transform">
            <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full animate-spin-slow text-gold/50">
              <circle cx="200" cy="200" r="196" fill="none" stroke="currentColor" strokeWidth=".8" strokeDasharray="2 6" />
              {Array.from({ length: 24 }, (_, i) => (
                <path key={i} d="M200 10l3 8-3 4-3-4z" fill="currentColor" transform={`rotate(${i * 15} 200 200)`} />
              ))}
            </svg>
            <svg viewBox="0 0 400 400" className="absolute inset-[9%] h-[82%] w-[82%] animate-spin-slower text-gold-light/40">
              <circle cx="200" cy="200" r="196" fill="none" stroke="currentColor" strokeWidth="1" />
              {Array.from({ length: 12 }, (_, i) => (
                <ellipse key={i} cx="200" cy="40" rx="10" ry="28" fill="none" stroke="currentColor" strokeWidth="1" transform={`rotate(${i * 30} 200 200)`} />
              ))}
            </svg>
            <div className="absolute inset-[22%] rounded-full bg-[radial-gradient(circle,rgba(236,200,120,.28),transparent_70%)]" />
            <div className="absolute inset-[16%] grid place-items-center">
              <Monogram eager className="w-full animate-float drop-shadow-[0_10px_40px_rgba(236,200,120,.35)]" />
            </div>
          </div>
        </div>
      </div>

      <a href="#functions" aria-label="Scroll down" style={{ animation: "fadein 1s ease both", ...after(1500) }} className="absolute bottom-7 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[10px] font-semibold tracking-[0.35em] text-cream/60 sm:flex">
        <span className="flex h-10 w-6 justify-center rounded-full border border-cream/40 pt-2">
          <span className="h-2 w-1 animate-scrolldot rounded-full bg-gold-light" />
        </span>
        SCROLL
      </a>
    </section>
  );
}

/* ------------------------------------------------------------------ Ribbon */

export function Ribbon() {
  const row = [...RIBBON, ...RIBBON];
  return (
    <div className="relative overflow-hidden border-y border-gold/30 bg-gradient-to-r from-gold-deep via-gold to-gold-deep py-4 text-night" aria-label="Our services">
      <div className="flex w-max animate-marquee gap-10 hover:[animation-play-state:paused]">
        {row.map((t, i) => (
          <span key={i} className="flex items-center gap-10 whitespace-nowrap font-caps text-sm font-semibold tracking-[0.25em]" aria-hidden={i >= RIBBON.length}>
            {t.toUpperCase()}
            <Diamond className="h-3 w-3 text-cream" />
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Section head */

function SectionHead({ kicker, title, lead, light = false, center = false }: { kicker: string; title: string; lead?: string; light?: boolean; center?: boolean }) {
  return (
    <Reveal className={center ? "mx-auto max-w-3xl text-center" : "grid items-end gap-6 md:grid-cols-2"}>
      <div>
        <p className={`kicker ${light ? "!text-gold-light" : ""} ${center ? "justify-center" : ""}`}>{kicker}</p>
        <h2 className="h2">{title}</h2>
      </div>
      {lead && <p className={`lead ${light ? "!text-cream/70" : ""} ${center ? "mt-5" : ""}`}>{lead}</p>}
    </Reveal>
  );
}

/* ------------------------------------------------------------------ What we plan */

/** How many function cards a phone shows before "Show all". */
const PHONE_FUNCTIONS = 6;

function FunctionCard({ f, i, hideOnPhone }: { f: (typeof FUNCTIONS)[number]; i: number; hideOnPhone: boolean }) {
  const tilt = useTilt<HTMLElement>(7);
  const Icon = FUNCTION_ICONS[f.icon];
  return (
    <Reveal delay={(i % 4) * 90} className={`h-full ${hideOnPhone ? "hidden sm:block" : ""}`}>
      <article {...tilt} className="spot card group relative flex h-full gap-4 overflow-hidden p-5 transition-[transform,box-shadow,border-color] duration-500 ease-silk hover:border-gold/50 hover:shadow-lift sm:block sm:p-7">
        <span aria-hidden className="absolute right-4 top-2 font-display text-[64px] font-semibold leading-none text-gold/10 transition-colors duration-500 group-hover:text-gold/20 sm:right-5 sm:top-3 sm:text-[80px]">
          {String(i + 1).padStart(2, "0")}
        </span>
        <div className="relative grid h-12 w-12 flex-none place-items-center rounded-2xl bg-gradient-to-br from-gold-light/40 to-gold/20 text-gold-deep ring-1 ring-gold/30 transition-transform duration-500 ease-silk group-hover:-rotate-6 group-hover:scale-110 sm:mb-6 sm:h-14 sm:w-14">
          <Icon className="h-6 w-6" strokeWidth={1.6} />
        </div>
        <div className="relative">
          <h3 className="font-display text-[24px] font-semibold leading-tight sm:text-[26px]">{f.title}</h3>
          <p className="mt-1.5 text-[15px] leading-relaxed text-soft sm:mt-2">{f.text}</p>
          <span className="mt-5 hidden h-px w-10 bg-gold transition-all duration-500 ease-silk group-hover:w-20 sm:inline-flex" />
        </div>
      </article>
    </Reveal>
  );
}

export function Functions() {
  const [all, setAll] = useState(false);
  return (
    <section id="functions" className="band relative">
      <div className="wrap">
        <SectionHead kicker="Functions we plan" title="Every function, beautifully handled" lead="From weddings and upanayanam to birthdays and corporate events: each function gets a written plan with the hall, vendors, timings and every rupee listed, before you pay an advance." />
        <div className="mt-14 grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {FUNCTIONS.map((f, i) => (
            <FunctionCard key={f.title} f={f} i={i} hideOnPhone={!all && i >= PHONE_FUNCTIONS} />
          ))}
          {!all && (
            <button type="button" onClick={() => setAll(true)} className="btn-ghost text-gold-deep sm:hidden">
              Show all {FUNCTIONS.length} functions <ChevronDown className="h-4 w-4" />
            </button>
          )}
          <Reveal delay={270} className="h-full">
            <a href="#contact" className="group relative flex h-full min-h-[200px] flex-col justify-between overflow-hidden rounded-[28px] bg-night p-7 text-cream transition duration-500 ease-silk hover:-translate-y-1.5 hover:shadow-lift">
              <div aria-hidden className="absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-gold/30 blur-3xl transition-transform duration-700 group-hover:scale-150" />
              <span className="relative font-display text-[28px] font-semibold leading-tight">
                A different occasion? <span className="italic text-gold-light">We plan that too.</span>
              </span>
              <span className="relative mt-6 inline-flex items-center gap-2 font-bold text-gold-light">
                Tell us about it <ArrowRight className="h-4 w-4 transition-transform duration-500 group-hover:translate-x-1.5" />
              </span>
            </a>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Services */

type Group = (typeof SERVICE_GROUPS)[number];

const askAbout = (g: Group) => whatsappUrl(`Namaskaram, I would like to know about ${g.title} from ${BUSINESS.name}.`);

/** Every item in one service group, with a WhatsApp button for it. */
function GroupItems({ g }: { g: Group }) {
  return (
    <>
      <ul className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        {g.items.map((it) => (
          <li key={it} className="flex items-start gap-3 text-[15px] leading-snug text-cream/85">
            <Diamond className="mt-1 h-2.5 w-2.5 flex-none text-gold" />
            {it}
          </li>
        ))}
      </ul>
      <a href={askAbout(g)} target="_blank" rel="noopener" className="btn-gold btn-sm mt-7">
        <MessageCircle className="h-4 w-4" /> Ask about this
      </a>
    </>
  );
}

/** A button for the catalogue PDF. Hidden when the PDF is not in public/. */
export function CatalogueButton({ className = "" }: { className?: string }) {
  if (!CATALOGUE_PDF) return null;
  return (
    <a href={CATALOGUE_PDF} download="Nandan-Events-Catalogue.pdf" className={className}>
      <FileDown className="h-4 w-4" /> Download our catalogue
    </a>
  );
}

export function Services() {
  // Computers show one group's services beside the list, so a group is always chosen there.
  const [open, setOpen] = useState(0);
  // Phones and tablets: every group starts closed until it is tapped.
  const [mOpen, setMOpen] = useState(-1);
  const total = SERVICE_GROUPS.reduce((n, g) => n + g.items.length, 0);
  const g = SERVICE_GROUPS[open];
  const Icon = SERVICE_ICONS[g.icon];
  return (
    <section id="services" className="grain relative overflow-hidden bg-night py-20 text-cream sm:py-28">
      <div aria-hidden className="absolute right-0 top-0 h-96 w-96 rounded-full bg-gold/15 blur-[100px]" />
      <div className="wrap relative">
        <SectionHead
          light
          kicker="Our services"
          title="Choose everything, or only what you need"
          lead={`${SERVICE_GROUPS.length} groups and ${total} services under one roof. No running between vendors: we bring checked artists and suppliers, and one coordinator keeps them on time.`}
        />

        {/* Phones and tablets: a list that opens one group at a time. */}
        <div className="mt-12 grid gap-2.5 lg:hidden">
          {SERVICE_GROUPS.map((x, i) => {
            const XIcon = SERVICE_ICONS[x.icon];
            const isOpen = mOpen === i;
            return (
              <div key={x.title} className={`rounded-[22px] border transition-colors duration-500 ${isOpen ? "border-gold/50 bg-white/[.06]" : "border-white/10 bg-white/[.03]"}`}>
                <h3>
                  <button type="button" className="flex w-full items-center gap-4 px-4 py-4 text-left sm:px-5" aria-expanded={isOpen} onClick={() => setMOpen(isOpen ? -1 : i)}>
                    <span className="grid h-11 w-11 flex-none place-items-center rounded-2xl bg-gold/15 text-gold-light">
                      <XIcon className="h-5 w-5" strokeWidth={1.6} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-caps text-[10px] tracking-[0.3em] text-gold">{String(i + 1).padStart(2, "0")} · {x.items.length} SERVICES</span>
                      <span className="mt-0.5 block font-display text-[22px] font-semibold leading-tight">{x.title}</span>
                    </span>
                    <span className={`grid h-8 w-8 flex-none place-items-center rounded-full transition-all duration-500 ease-silk ${isOpen ? "rotate-180 bg-gold text-night" : "bg-white/10 text-gold-light"}`}>
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </button>
                </h3>
                <div className={`grid transition-[grid-template-rows] duration-500 ease-silk ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                  <div className="overflow-hidden">
                    <div className="px-4 pb-6 sm:px-5">
                      <p className="mb-4 font-display text-lg italic text-gold-light">{x.sub}</p>
                      <GroupItems g={x} />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Computers: the groups on the left, the chosen group's services on the right. */}
        <div className="mt-14 hidden gap-8 lg:grid lg:grid-cols-[minmax(0,.9fr)_minmax(0,1.3fr)]">
          <div role="tablist" aria-label="Service groups" aria-orientation="vertical" className="grid gap-1.5">
            {SERVICE_GROUPS.map((x, i) => {
              const XIcon = SERVICE_ICONS[x.icon];
              const on = open === i;
              return (
                <button
                  key={x.title}
                  type="button"
                  role="tab"
                  id={`svc-tab-${i}`}
                  aria-selected={on}
                  aria-controls="svc-panel"
                  onClick={() => setOpen(i)}
                  className={`group flex items-center gap-4 rounded-2xl px-4 py-3 text-left transition duration-300 ease-silk ${on ? "bg-gradient-to-r from-gold/25 to-transparent text-cream" : "text-cream/70 hover:bg-white/[.05] hover:text-cream"}`}
                >
                  <span className={`font-caps text-xs tracking-[0.2em] ${on ? "text-gold-light" : "text-gold/60"}`}>{String(i + 1).padStart(2, "0")}</span>
                  <XIcon className={`h-5 w-5 flex-none ${on ? "text-gold-light" : "text-gold/70"}`} strokeWidth={1.6} />
                  <span className="flex-1 font-display text-[22px] font-semibold leading-tight">{x.title}</span>
                  <span className={`text-xs font-semibold ${on ? "text-gold-light" : "text-cream/40"}`}>{x.items.length}</span>
                </button>
              );
            })}
          </div>
          <div id="svc-panel" role="tabpanel" aria-labelledby={`svc-tab-${open}`} className="relative">
            <div key={open} onPointerMove={spotlight} className="spot animate-pop rounded-[32px] border border-gold/30 bg-white/[.04] p-10">
              <Icon className="h-10 w-10 text-gold-light" strokeWidth={1.4} />
              <p className="mt-6 font-caps text-xs tracking-[0.3em] text-gold">
                {String(open + 1).padStart(2, "0")} · {g.items.length} SERVICES
              </p>
              <h3 className="mt-2 font-display text-5xl font-semibold leading-tight">{g.title}</h3>
              <p className="mt-2 font-display text-xl italic text-gold-light">{g.sub}</p>
              <Divider className="my-7" />
              <GroupItems g={g} />
            </div>
          </div>
        </div>

        <Reveal className="mt-12 flex flex-wrap items-center justify-center gap-3">
          <CatalogueButton className="btn-line text-gold-light" />
          <a href="#contact" className="btn-line text-cream hover:text-gold-light">
            Get a written quote <ArrowRight className="h-4 w-4" />
          </a>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ How it works */

export function HowItWorks() {
  const [ref, p] = useScrollProgress<HTMLOListElement>();
  return (
    <section id="how" className="band relative bg-tint/60">
      <div className="wrap">
        <SectionHead center kicker="How we work" title="Four calm steps to your big day" lead="Tell us, we plan, you approve, we deliver." />
        <ol ref={ref} className="relative mx-auto mt-16 max-w-4xl">
          {/* The gold line fills in as you scroll. */}
          <span aria-hidden className="absolute bottom-0 left-7 top-0 w-px bg-gold/20 md:left-1/2" />
          <span aria-hidden className="absolute left-7 top-0 w-px origin-top bg-gradient-to-b from-gold-light via-gold to-gold-deep md:left-1/2" style={{ height: `${p * 100}%` }} />
          {STEPS.map((s, i) => {
            const reached = p >= (i + 0.35) / STEPS.length;
            const right = i % 2 === 1;
            return (
              <li key={s.title} className={`relative grid gap-2 pb-14 pl-20 last:pb-0 md:w-1/2 md:pl-0 ${right ? "md:ml-auto md:pl-16" : "md:pr-16 md:text-right"}`}>
                <span
                  className={`absolute left-0 top-0 grid h-14 w-14 place-items-center rounded-full font-display text-2xl font-semibold ring-8 ring-tint transition-all duration-700 ease-silk md:left-auto ${right ? "md:-left-7" : "md:-right-7"} ${
                    reached ? "bg-gradient-to-br from-gold-light to-gold-deep text-night shadow-glow" : "bg-surface text-gold-deep ring-offset-0"
                  }`}
                >
                  {i + 1}
                </span>
                <Reveal fx={right ? "right" : "left"}>
                  <h3 className="font-display text-3xl font-semibold">{s.title}</h3>
                  <p className="mt-2 text-[16px] leading-relaxed text-soft">{s.text}</p>
                </Reveal>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Packages */

export function Packages() {
  return (
    <section id="packages" className="band relative overflow-hidden">
      <div aria-hidden className="absolute left-1/2 top-40 -z-10 h-[30rem] w-[50rem] -translate-x-1/2 rounded-full bg-gold-light/25 blur-[120px]" />
      <div className="wrap">
        <SectionHead center kicker="Packages" title="Choose how much we handle" lead="Every package is priced in a written quote after we confirm vendor rates for your date and guest count. No hidden extras." />
        <div className="mt-16 grid items-stretch gap-6 lg:grid-cols-3">
          {PACKAGES.map((p, i) => (
            <Reveal key={p.name} delay={i * 120} fx="up" className="h-full">
              <article
                onPointerMove={spotlight}
                className={`spot group relative flex h-full flex-col rounded-[32px] p-8 transition duration-500 ease-silk hover:-translate-y-2 sm:p-10 ${
                  p.featured ? "ring-travel bg-night text-cream shadow-lift lg:-my-5 lg:py-14" : "card hover:border-gold/50 hover:shadow-lift"
                }`}
              >
                {p.featured && (
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-gold-deep via-gold-light to-gold-deep px-4 py-1.5 font-caps text-[10px] font-bold tracking-[0.25em] text-night shadow-glow">
                    RECOMMENDED
                  </span>
                )}
                <p className={`font-caps text-xs tracking-[0.3em] ${p.featured ? "text-gold-light" : "text-gold-deep"}`}>PACKAGE {String(i + 1).padStart(2, "0")}</p>
                <h3 className={`mt-3 font-display text-5xl font-semibold ${p.featured ? "text-foil" : ""}`}>{p.name}</h3>
                <p className={`mt-2 text-sm font-semibold ${p.featured ? "text-cream/70" : "text-soft"}`}>{p.for}</p>
                <Divider className="my-7" />
                <ul className="grid flex-1 content-start gap-3.5">
                  {p.items.map((it, n) => (
                    <li key={it} className="flex gap-3 text-[15px] transition-transform duration-500 ease-silk group-hover:translate-x-1" style={{ transitionDelay: `${n * 40}ms` }}>
                      <span className={`mt-0.5 grid h-5 w-5 flex-none place-items-center rounded-full ${p.featured ? "bg-gold/25 text-gold-light" : "bg-gold/15 text-gold-deep"}`}>
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                      {it}
                    </li>
                  ))}
                </ul>
                <a href="#contact" className={`mt-9 ${p.featured ? "btn-gold" : "btn-ghost text-gold-deep"}`}>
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

/* ------------------------------------------------------------------ Venue */

export function VenueHelp() {
  return (
    <section id="venue" className="band bg-tint/60">
      <div className="wrap grid gap-12 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
        <div>
          <SectionHead center={false} kicker="Kalyana mandapams and halls" title="We find and book the hall for you" />
          <Reveal delay={120}>
            <p className="lead mt-5 max-w-lg">No hunting from hall to hall. Kalyana mandapams, function and convention halls, gardens, temple and resort venues, or your own home or terrace: we check what is free on your dates and book the right place for your guest count and budget.</p>
            <a href="#contact" className="btn-gold mt-8">
              Tell us your dates <ArrowRight className="h-4 w-4" />
            </a>
          </Reveal>
        </div>
        <ol className="grid gap-4">
          {VENUE_POINTS.map((v, i) => (
            <Reveal key={v.title} fx="right" delay={i * 120}>
              <li className="card group flex gap-5 p-6 transition duration-500 ease-silk hover:-translate-x-1 hover:border-gold/50 hover:shadow-soft">
                <span className="grid h-12 w-12 flex-none place-items-center rounded-2xl bg-night font-display text-xl text-gold-light transition-transform duration-500 group-hover:rotate-6">{i + 1}</span>
                <div>
                  <h3 className="text-lg font-bold">{v.title}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-soft">{v.text}</p>
                </div>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Why us */

export function WhyUs() {
  return (
    <section id="why" className="grain relative overflow-hidden bg-night py-20 text-cream sm:py-28">
      <Sparkles density={0.5} />
      <div className="wrap relative">
        <SectionHead light kicker="The Nandan difference" title="Why families trust us with their biggest days" />
        <div className="mt-14 grid gap-px overflow-hidden rounded-[32px] border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
          {WHY.map((w, i) => (
            <Reveal key={w.title} delay={(i % 4) * 100} fx="blur" className="h-full">
              <div onPointerMove={spotlight} className="spot group h-full bg-night p-7 transition-colors duration-500 hover:bg-night-2 sm:p-8">
                <span className="text-foil font-display text-5xl font-semibold leading-none sm:text-6xl">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-5 font-display text-2xl font-semibold">{w.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-cream/65">{w.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Reviews */

/** What families said. Hidden until STORIES has one; turns on its own when there are several. */
export function Stories() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (STORIES.length < 2 || prefersReducedMotion()) return;
    const t = setInterval(() => setI((n) => (n + 1) % STORIES.length), 6000);
    return () => clearInterval(t);
  }, []);
  if (STORIES.length === 0) return null;
  const t = STORIES[i];
  return (
    <section id="stories" className="band relative overflow-hidden">
      <div className="wrap max-w-4xl text-center">
        <SectionHead center kicker="Families we planned for" title="In their words" />
        <Reveal fx="zoom" className="mt-12">
          <figure key={i} className="card relative animate-pop px-7 py-12 shadow-soft sm:px-14">
            <Quote className="mx-auto h-10 w-10 text-gold" />
            <div className="mt-4 flex justify-center gap-1 text-gold">
              {Array.from({ length: 5 }, (_, n) => (
                <Star key={n} className="h-4 w-4 fill-current" />
              ))}
            </div>
            <blockquote className="mt-6 font-display text-2xl italic leading-snug sm:text-3xl">“{t.quote}”</blockquote>
            <figcaption className="mt-6 font-caps text-xs tracking-[0.3em] text-gold-deep">
              {t.name.toUpperCase()} · {t.fn.toUpperCase()}
            </figcaption>
          </figure>
        </Reveal>
        {STORIES.length > 1 && (
          <div className="mt-6 flex justify-center gap-2">
            {STORIES.map((s, n) => (
              <button key={s.name + n} aria-label={`Review ${n + 1}`} onClick={() => setI(n)} className={`h-2 rounded-full transition-all duration-500 ${n === i ? "w-8 bg-gold" : "w-2 bg-gold/30"}`} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ About */

export function About() {
  return (
    <section id="about" className="band relative overflow-hidden">
      <div className="wrap grid items-center gap-14 lg:grid-cols-2">
        <Reveal fx="zoom" className="relative mx-auto w-full max-w-md">
          <div aria-hidden className="absolute inset-6 -z-10 rounded-t-full bg-gold-light/40 blur-3xl" />
          <div className="relative overflow-hidden rounded-t-full border border-gold/40 bg-cream p-3 shadow-lift">
            <div className="rounded-t-full border border-gold/30 bg-[radial-gradient(circle_at_50%_30%,#fffaf0,rgb(var(--cream)))] px-6 pb-10 pt-16">
              <FullLogo className="mx-auto w-full animate-float" />
            </div>
          </div>
        </Reveal>
        <div>
          <Reveal>
            <p className="kicker">About us</p>
            <h2 className="h2">{ABOUT.title}</h2>
          </Reveal>
          <Reveal delay={120}>
            {ABOUT.paras.map((p) => (
              <p key={p.slice(0, 24)} className="lead mt-5">
                {p}
              </p>
            ))}
            <ul className="mt-8 grid gap-3.5">
              {ABOUT.points.map((t) => (
                <li key={t} className="flex items-center gap-3 font-semibold">
                  <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-gradient-to-br from-gold-light to-gold-deep text-night">
                    <Check className="h-3.5 w-3.5" strokeWidth={3.5} />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
            <p className="mt-9 font-display text-2xl italic text-gold-deep">“{BUSINESS.tagline}”</p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Call to action */

export function CtaBand() {
  return (
    <section className="px-4 sm:px-6">
      <div className="grain relative isolate mx-auto max-w-7xl overflow-hidden rounded-[36px] bg-night px-6 py-20 text-center text-cream sm:py-24">
        <Sparkles density={0.7} />
        <div aria-hidden className="absolute left-1/2 top-1/2 -z-10 h-80 w-[40rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold/25 blur-[100px]" />
        <Reveal fx="blur">
          <Monogram className="mx-auto h-20 w-auto" />
          <h2 className="mx-auto mt-6 max-w-3xl font-display text-5xl font-semibold leading-[1.02] sm:text-7xl">
            Let's plan your <span className="text-foil italic">celebration</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-cream/70">Good muhurtham dates fill up early. Tell us yours and we will check halls and vendors today.</p>
          <p className="mt-3 font-semibold text-gold-light">{BUSINESS.reply}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <a href="#contact" className="btn-gold">
              Check your date <ArrowRight className="h-4 w-4" />
            </a>
            <a href={whatsappUrl(`Namaskaram, I would like to plan a function with ${BUSINESS.name}.`)} target="_blank" rel="noopener" className="btn-line text-cream hover:text-gold-light">
              <MessageCircle className="h-4 w-4" /> WhatsApp
            </a>
            <a href={telUrl()} className="btn-line text-cream hover:text-gold-light">
              <Phone className="h-4 w-4" /> Call {BUSINESS.phoneDisplay}
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ FAQ */

export function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section id="faq" className="band">
      <div className="wrap grid gap-12 lg:grid-cols-[.8fr_1.2fr]">
        <Reveal>
          <p className="kicker">Questions</p>
          <h2 className="h2">Families often ask</h2>
          <p className="lead mt-5">Anything else? Call or WhatsApp us on {BUSINESS.phoneDisplay} and we reply within 2 hours, 9 am to 9 pm.</p>
        </Reveal>
        <div className="grid gap-3">
          {FAQ.map((f, i) => {
            const isOpen = open === i;
            return (
              <Reveal key={f.q} delay={i * 60}>
                <div className={`rounded-[22px] border transition-colors duration-500 ${isOpen ? "border-gold/50 bg-surface shadow-soft" : "border-line bg-transparent hover:border-gold/40"}`}>
                  <h3>
                    <button className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-[17px] font-bold" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? -1 : i)}>
                      {f.q}
                      <span className={`grid h-8 w-8 flex-none place-items-center rounded-full transition-all duration-500 ease-silk ${isOpen ? "rotate-180 bg-gold text-night" : "bg-tint text-gold-deep"}`}>
                        <ChevronDown className="h-4 w-4" />
                      </span>
                    </button>
                  </h3>
                  <div className={`grid transition-[grid-template-rows] duration-500 ease-silk ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                    <p className="overflow-hidden text-soft">
                      <span className="block px-6 pb-6 leading-relaxed">{f.a}</span>
                    </p>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
