import { Instagram, Menu, MessageCircle, X } from "lucide-react";
import { useEffect, useState } from "react";
import { BUSINESS, GALLERY, instagramUrl } from "../content/site";
import { Logo } from "./FunctionIcon";

const LINKS: (readonly [string, string])[] = [
  ["#functions", "Functions"],
  ["#how", "How we work"],
  ["#packages", "Packages"],
  ...(GALLERY.length ? ([["#work", "Our work"]] as const) : []),
  ["#venue", "Venues"],
  ["#about", "About"],
  ["#faq", "FAQ"],
];

export function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header className={`sticky top-0 z-40 transition-colors duration-300 ${scrolled || open ? "border-b border-line bg-bg/85 backdrop-blur-xl" : "bg-turmeric"}`}>
      <div className="wrap flex h-[72px] items-center gap-6">
        <a href="#top" className="mr-auto flex items-center gap-2.5 font-display text-2xl text-kumkum dark:text-accent" aria-label={`${BUSINESS.short} home`}>
          <Logo />
          <span className={scrolled || open ? "" : "text-kumkum"}>{BUSINESS.short}</span>
        </a>
        <nav aria-label="Main" className="hidden gap-7 lg:flex">
          {LINKS.map(([href, label]) => (
            <a key={href} href={href} className={`group relative py-1.5 text-[15px] font-semibold ${scrolled ? "text-ink" : "text-maroon"}`}>
              {label}
              <span className="absolute inset-x-0 -bottom-0.5 h-0.5 origin-left scale-x-0 bg-kumkum transition-transform duration-300 group-hover:scale-x-100" />
            </a>
          ))}
        </nav>
        <a href="#contact" className="btn-primary btn-sm hidden sm:inline-flex">
          Check a date
        </a>
        <button
          className={`grid h-11 w-11 place-items-center rounded-full lg:hidden ${scrolled || open ? "text-ink" : "text-maroon"}`}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav aria-label="Mobile" className="wrap grid gap-1 pb-5 lg:hidden">
          {LINKS.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setOpen(false)} className="border-b border-line py-3 text-lg font-semibold">
              {label}
            </a>
          ))}
          <a href="#contact" onClick={() => setOpen(false)} className="btn-primary mt-3">
            Check a date
          </a>
        </nav>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="bg-maroon text-[#f6e6da]">
      <div className="wrap grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <a href="#top" className="flex items-center gap-2.5 font-display text-2xl text-turmeric">
            <Logo /> {BUSINESS.short}
          </a>
          <p className="mt-4 max-w-sm opacity-80">Family function planning in {BUSINESS.town}. One team, one agreement, one payment plan.</p>
        </div>
        <div>
          <h3 className="font-bold">Visit</h3>
          <p className="mt-2 opacity-80">
            {BUSINESS.address[0]}
            <br />
            {BUSINESS.address[1]}
          </p>
        </div>
        <div>
          <h3 className="font-bold">Talk to us</h3>
          <p className="mt-2 opacity-80">
            WhatsApp <a className="underline-offset-4 hover:underline" href={`https://wa.me/${BUSINESS.whatsapp}`}>{BUSINESS.phoneDisplay}</a>
            <br />
            {BUSINESS.hours}
          </p>
          {BUSINESS.instagram && (
            <a href={instagramUrl()} target="_blank" rel="noopener" className="mt-3 inline-flex items-center gap-2 opacity-80 underline-offset-4 hover:underline hover:opacity-100">
              <Instagram className="h-4 w-4" /> @{BUSINESS.instagram}
            </a>
          )}
        </div>
      </div>
      <div className="wrap flex flex-wrap items-center justify-between gap-3 border-t border-white/10 py-6 text-sm opacity-70">
        <span>© {new Date().getFullYear()} {BUSINESS.name}. Hall listings shown are samples.</span>
        {BUSINESS.deskUrl && (
          <a href={BUSINESS.deskUrl} className="hover:underline" rel="nofollow">
            Team login
          </a>
        )}
      </div>
    </footer>
  );
}

/** Always-visible WhatsApp button, so a visitor can message us from anywhere on the page. */
export function WhatsAppButton() {
  const text = encodeURIComponent(`Namaskaram, I would like to know more about ${BUSINESS.name}.`);
  return (
    <a
      href={`https://wa.me/${BUSINESS.whatsapp}?text=${text}`}
      target="_blank"
      rel="noopener"
      aria-label="Message us on WhatsApp"
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#1f8f4e] px-5 py-3.5 font-bold text-white shadow-lift transition hover:-translate-y-0.5 hover:bg-[#17743f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <MessageCircle className="h-5 w-5" />
      <span className="hidden sm:inline">WhatsApp us</span>
    </a>
  );
}
