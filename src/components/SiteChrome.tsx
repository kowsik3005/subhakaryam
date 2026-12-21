import { ArrowUp, Instagram, Mail, Menu, MessageCircle, Phone, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BUSINESS, CONTACTS, GALLERY, LOOKS, STORIES, instagramUrl, telUrl, whatsappUrl } from "../content/site";
import { prefersReducedMotion } from "../lib/motion";
import { Diamond, FullLogo, Monogram, MonogramSmall, Wordmark } from "./Brand";

const LINKS: (readonly [string, string])[] = [
  ["#functions", "Functions"],
  ["#services", "Services"],
  ["#how", "How we work"],
  ["#packages", "Packages"],
  ...(GALLERY.length ? ([["#work", "Gallery"]] as const) : LOOKS.length ? ([["#work", "Ideas"]] as const) : []),
  ...(STORIES.length ? ([["#stories", "Reviews"]] as const) : []),
  ["#about", "About"],
  ["#faq", "FAQ"],
  ["#contact", "Contact"],
];

/**
 * A short gold curtain on the first visit of a session: the monogram glows in,
 * then the curtain lifts to show the page. Skipped for visitors who prefer less motion.
 */
export function Intro() {
  const [phase, setPhase] = useState<"show" | "lift" | "gone">(() => {
    if (typeof window === "undefined" || prefersReducedMotion()) return "gone";
    try {
      if (sessionStorage.getItem("ne-intro")) return "gone";
      sessionStorage.setItem("ne-intro", "1");
    } catch {
      /* Private mode: show it anyway. */
    }
    // Opening animations on the page wait for the curtain to lift.
    document.documentElement.style.setProperty("--intro", "1.1s");
    return "show";
  });
  useEffect(() => {
    if (phase === "gone") return;
    const a = setTimeout(() => setPhase("lift"), 1250);
    const b = setTimeout(() => setPhase("gone"), 2150);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [phase]);
  if (phase === "gone") return null;
  const lift = phase === "lift";
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[100]">
      <div className={`absolute inset-x-0 top-0 h-1/2 bg-night transition-transform duration-[900ms] ease-silk ${lift ? "-translate-y-full" : ""}`} />
      <div className={`absolute inset-x-0 bottom-0 h-1/2 bg-night transition-transform duration-[900ms] ease-silk ${lift ? "translate-y-full" : ""}`} />
      <div className={`absolute inset-0 grid place-items-center transition-opacity duration-500 ${lift ? "opacity-0" : "opacity-100"}`}>
        <div className="flex flex-col items-center">
          <Monogram eager className="h-28 w-auto animate-pop drop-shadow-[0_0_30px_rgba(236,200,120,.35)] sm:h-36" />
          <span className="mt-5 h-px w-48 origin-center animate-[pop_1s_.3s_cubic-bezier(.16,1,.3,1)_both] bg-gradient-to-r from-transparent via-gold to-transparent" />
          <p className="mt-4 animate-[fadein_.8s_.45s_ease_both] font-display text-lg italic text-gold-light">{BUSINESS.tagline}</p>
        </div>
      </div>
    </div>
  );
}

/** A thin gold bar along the top that fills as the page is read. */
export function ScrollProgress() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (ref.current) ref.current.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    tick();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return <div ref={ref} aria-hidden="true" className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left scale-x-0 bg-gradient-to-r from-gold-deep via-gold-light to-gold" />;
}

/** Which section is on screen now, for the menu underline. */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState("");
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    if (!els.length || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [ids.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  return active;
}

export function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const active = useActiveSection(LINKS.map(([h]) => h.slice(1)));

  useEffect(() => {
    let last = window.scrollY;
    let raf = 0;
    const tick = () => {
      raf = 0;
      const y = window.scrollY;
      setScrolled(y > 40);
      // Slide away while reading down, come back when scrolling up.
      setHidden(y > 640 && y > last + 4);
      if (Math.abs(y - last) > 4) last = y;
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    tick();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const solid = scrolled && !open;
  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ease-silk ${hidden && !open ? "-translate-y-full" : ""} ${
          solid ? "border-b border-gold/20 bg-cream/85 text-ink shadow-[0_10px_30px_-20px_rgba(60,35,10,.5)] backdrop-blur-xl" : "text-cream"
        }`}
      >
        <div className={`wrap flex items-center gap-3 transition-[height] lg:gap-5 duration-500 ${solid ? "h-[68px]" : "h-20"}`}>
          <a href="#top" onClick={() => setOpen(false)} className="group mr-auto flex items-center gap-3" aria-label={`${BUSINESS.short} home`}>
            <MonogramSmall className="h-10 w-auto transition-transform duration-500 group-hover:rotate-[-6deg] group-hover:scale-110" />
            <Wordmark className={solid ? "text-gold-deep" : "text-gold-light"} />
          </a>
          <nav aria-label="Main" className="hidden items-center gap-0.5 xl:flex">
            {LINKS.map(([href, label]) => {
              const on = active === href.slice(1);
              return (
                <a key={href} href={href} aria-current={on ? "true" : undefined} className={`group relative whitespace-nowrap rounded-full px-3 py-2 text-[14px] font-semibold transition-colors ${on ? (solid ? "text-gold-deep" : "text-gold-light") : "hover:text-gold"}`}>
                  {label}
                  <span className={`absolute inset-x-3 -bottom-0 h-px origin-left bg-gradient-to-r from-gold-deep to-gold-light transition-transform duration-500 ease-silk ${on ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"}`} />
                </a>
              );
            })}
          </nav>
          <a
            href={telUrl()}
            aria-label={`Call ${BUSINESS.phoneDisplay}`}
            className={`hidden h-10 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-bold transition-colors sm:inline-flex ${solid ? "border-gold/40 text-gold-deep hover:bg-gold/10" : "border-white/30 text-cream hover:border-gold-light hover:text-gold-light"}`}
          >
            <Phone className="h-4 w-4" />
            <span className="hidden 2xl:inline">{BUSINESS.phoneDisplay}</span>
            <span className="2xl:hidden">Call</span>
          </a>
          <a href="#contact" className="btn-gold btn-sm hidden whitespace-nowrap sm:inline-flex">
            Check your date
          </a>
          <button
            className={`relative grid h-11 w-11 place-items-center rounded-full border xl:hidden ${solid ? "border-ink/15" : "border-white/25"}`}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Full-screen menu on phones. */}
      <div
        id="mobile-menu"
        className={`fixed inset-0 z-40 overflow-y-auto bg-night text-cream transition-[clip-path] duration-700 ease-silk xl:hidden ${open ? "[clip-path:circle(150%_at_100%_0)]" : "pointer-events-none [clip-path:circle(0%_at_calc(100%-40px)_40px)]"}`}
        aria-hidden={!open}
      >
        <div aria-hidden className="pointer-events-none absolute -right-24 top-24 h-80 w-80 rounded-full bg-gold/20 blur-3xl" />
        <nav aria-label="Mobile" className="wrap relative flex min-h-full flex-col pb-10 pt-28">
          {LINKS.map(([href, label], i) => (
            <a
              key={href}
              href={href}
              tabIndex={open ? 0 : -1}
              onClick={() => setOpen(false)}
              className={`flex items-baseline gap-4 border-b border-white/10 py-3 font-display text-[32px] transition-all duration-700 ease-silk ${open ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"}`}
              style={{ transitionDelay: open ? `${150 + i * 60}ms` : "0ms" }}
            >
              <span className="font-caps text-xs text-gold">{String(i + 1).padStart(2, "0")}</span>
              {label}
            </a>
          ))}
          <div className={`mt-8 grid gap-3 transition-all delay-500 duration-700 ${open ? "opacity-100" : "opacity-0"}`}>
            <a href="#contact" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)} className="btn-gold">
              Check your date
            </a>
            <div className="grid grid-cols-2 gap-3">
              <a href={telUrl()} tabIndex={open ? 0 : -1} className="btn-line text-gold-light">
                <Phone className="h-4 w-4" /> Call
              </a>
              <a href={whatsappUrl(`Namaskaram, I would like to know more about ${BUSINESS.name}.`)} tabIndex={open ? 0 : -1} target="_blank" rel="noopener" className="btn-line text-gold-light">
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            </div>
            <p className="text-center text-sm text-cream/60">
              {BUSINESS.phoneDisplay} · {BUSINESS.reply}
            </p>
          </div>
          <p className="mt-auto pt-10 font-display text-xl italic text-gold-light/80">{BUSINESS.tagline}</p>
        </nav>
      </div>
    </>
  );
}

export function Footer() {
  return (
    <footer className="grain relative overflow-hidden bg-night text-cream/80">
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-72 w-[48rem] -translate-x-1/2 rounded-full bg-gold/10 blur-3xl" />
      <div className="wrap relative grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.2fr_.8fr_1fr_1.2fr]">
        <div>
          <FullLogo className="-ml-4 w-56" />
          <p className="mt-2 max-w-xs text-sm leading-relaxed text-cream/60">Event planners in {BUSINESS.town} and around Nellore district. One team, one agreement, one payment plan. {BUSINESS.reach}.</p>
        </div>
        <div>
          <h3 className="font-caps text-xs font-semibold tracking-[0.3em] text-gold">EXPLORE</h3>
          <ul className="mt-4 grid gap-2.5 text-[15px]">
            {LINKS.map(([href, label]) => (
              <li key={href}>
                <a href={href} className="transition-colors hover:text-gold-light">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="font-caps text-xs font-semibold tracking-[0.3em] text-gold">VISIT</h3>
          <p className="mt-4 text-[15px] leading-relaxed">
            {BUSINESS.address[0]}
            <br />
            {BUSINESS.address[1]}
            <br />
            <span className="text-cream/60">{BUSINESS.hours}</span>
          </p>
        </div>
        <div>
          <h3 className="font-caps text-xs font-semibold tracking-[0.3em] text-gold">TALK TO US</h3>
          <div className="mt-4 grid gap-3 text-[15px]">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <a className="inline-flex items-center gap-2 transition-colors hover:text-gold-light" href={telUrl()}>
                <Phone className="h-4 w-4 text-gold" /> {BUSINESS.phoneDisplay}
              </a>
              <a className="inline-flex items-center gap-1.5 text-sm text-cream/60 transition-colors hover:text-gold-light" href={whatsappUrl()} target="_blank" rel="noopener">
                <MessageCircle className="h-3.5 w-3.5 text-gold" /> WhatsApp
              </a>
            </span>
            {CONTACTS.map((c) => (
              <span key={c.name} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <a className="inline-flex items-center gap-2 transition-colors hover:text-gold-light" href={telUrl(c.phoneDisplay)}>
                  <Phone className="h-4 w-4 text-gold" /> {c.name} · {c.phoneDisplay}
                </a>
                <a className="inline-flex items-center gap-1.5 text-sm text-cream/60 transition-colors hover:text-gold-light" href={whatsappUrl(undefined, c.digits)} target="_blank" rel="noopener" aria-label={`WhatsApp ${c.name}`}>
                  <MessageCircle className="h-3.5 w-3.5 text-gold" /> WhatsApp
                </a>
              </span>
            ))}
            <a className="inline-flex items-center gap-2 break-all transition-colors hover:text-gold-light" href={`mailto:${BUSINESS.email}`}>
              <Mail className="h-4 w-4 flex-none text-gold" /> {BUSINESS.email}
            </a>
            {BUSINESS.instagram && (
              <a href={instagramUrl()} target="_blank" rel="noopener" className="inline-flex items-center gap-2 transition-colors hover:text-gold-light">
                <Instagram className="h-4 w-4 text-gold" /> @{BUSINESS.instagram}
              </a>
            )}
          </div>
        </div>
      </div>
      <div className="wrap relative flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pb-24 pt-6 text-sm text-cream/50 sm:pb-6">
        <span className="inline-flex items-center gap-2">
          <Diamond className="h-2.5 w-2.5 text-gold" /> © {new Date().getFullYear()} {BUSINESS.name}. {BUSINESS.tagline}
        </span>
        {BUSINESS.deskUrl && (
          <a href={BUSINESS.deskUrl} className="hover:text-cream" rel="nofollow">
            Team login
          </a>
        )}
      </div>
    </footer>
  );
}

/** Always-visible Call and WhatsApp buttons, so a visitor can reach us from anywhere on the page. */
export function WhatsAppButton() {
  return (
    <div className="fixed bottom-5 right-5 z-40 flex items-center gap-3">
      <a
        href={telUrl()}
        aria-label={`Call us on ${BUSINESS.phoneDisplay}`}
        className="group inline-flex items-center gap-2 rounded-full bg-night p-4 font-bold text-gold-light shadow-lift ring-1 ring-gold/40 transition duration-300 ease-silk hover:-translate-y-1 hover:bg-night-2 sm:px-5 sm:py-3.5"
      >
        <Phone className="h-6 w-6 transition-transform duration-500 group-hover:rotate-[-12deg] sm:h-5 sm:w-5" />
        <span className="hidden sm:inline">Call us</span>
      </a>
      <a
        href={whatsappUrl(`Namaskaram, I would like to know more about ${BUSINESS.name}.`)}
        target="_blank"
        rel="noopener"
        aria-label="Message us on WhatsApp"
        className="group relative inline-flex items-center gap-2 rounded-full bg-[#1f8f4e] p-4 font-bold text-white shadow-lift transition duration-300 ease-silk hover:-translate-y-1 hover:bg-[#17743f] sm:px-5 sm:py-3.5"
      >
        <span aria-hidden className="absolute inset-0 -z-10 animate-pulsering rounded-full bg-[#1f8f4e]" />
        <MessageCircle className="h-6 w-6 transition-transform duration-500 group-hover:rotate-[-12deg] sm:h-5 sm:w-5" />
        <span className="hidden sm:inline">WhatsApp us</span>
      </a>
    </div>
  );
}

/** Small button back to the top, shown after some scrolling. */
export function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > 1400);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <a
      href="#top"
      aria-label="Back to top"
      tabIndex={show ? 0 : -1}
      className={`fixed bottom-6 left-5 z-40 grid h-11 w-11 place-items-center rounded-full border border-gold/40 bg-cream/90 text-gold-deep shadow-soft backdrop-blur transition-all duration-500 ease-silk hover:-translate-y-1 ${show ? "opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`}
    >
      <ArrowUp className="h-5 w-5" />
    </a>
  );
}
