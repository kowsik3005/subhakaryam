import { ChevronLeft, ChevronRight, Expand, Instagram, MessageCircle, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { BUSINESS, GALLERY, LOOKS, instagramUrl, whatsappUrl } from "../content/site";
import { useTilt } from "../lib/motion";
import { Diamond } from "./Brand";
import { Reveal } from "./Reveal";

type Look = (typeof LOOKS)[number];

const TONES: Record<Look["tone"], string> = {
  gold: "from-[#3a240c] via-[#8a5a17] to-[#e7c37a]",
  marigold: "from-[#7a3a05] via-[#d8860f] to-[#ffd36b]",
  rose: "from-[#4a1d24] via-[#b06a72] to-[#f6d2c9]",
  ivory: "from-[#5a4a2a] via-[#c9b48a] to-[#fbf3dd]",
  emerald: "from-[#0f2a1d] via-[#2f6b45] to-[#d8c27a]",
  night: "from-[#0d0805] via-[#2a1a0c] to-[#8a6020]",
};

/** Line drawings in gold for each look. */
function Motif({ kind }: { kind: Look["motif"] }) {
  const s = { fill: "none", stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const art: Record<Look["motif"], ReactNode> = {
    mandapam: (
      <g {...s}>
        <path d="M40 150V70M160 150V70M40 70c20-34 100-34 120 0" />
        <path d="M30 70h140M55 150V84M145 150V84M28 150h144" />
        <path d="M100 26l6 10-6 6-6-6z" />
        {[60, 80, 100, 120, 140].map((x) => (
          <path key={x} d={`M${x} 70c-3 10 3 18 0 28`} strokeDasharray="2 4" />
        ))}
        <circle cx="100" cy="122" r="14" />
        <path d="M100 108v-6M86 122h-6M114 122h6" />
      </g>
    ),
    garland: (
      <g {...s}>
        {[0, 1, 2].map((r) => (
          <path key={r} d={`M20 ${50 + r * 28}c40 ${26 - r * 4} 120 ${26 - r * 4} 160 0`} strokeDasharray="1 7" strokeWidth={6} />
        ))}
        {[40, 70, 100, 130, 160].map((x) => (
          <path key={x} d={`M${x} 60v70`} strokeDasharray="1 7" strokeWidth={5} />
        ))}
        <circle cx="100" cy="150" r="10" />
      </g>
    ),
    lotus: (
      <g {...s}>
        <path d="M100 50c16 20 16 48 0 70-16-22-16-50 0-70z" />
        <path d="M100 120c-6-28-26-46-50-52 2 30 22 48 50 52zM100 120c6-28 26-46 50-52-2 30-22 48-50 52z" />
        <path d="M100 120c-20-14-46-16-64-8 14 16 40 18 64 8zM100 120c20-14 46-16 64-8-14 16-40 18-64 8z" />
        <path d="M60 140h80" />
        <circle cx="100" cy="30" r="3" />
      </g>
    ),
    balloons: (
      <g {...s}>
        {[
          [60, 70, 18],
          [96, 56, 22],
          [136, 74, 18],
          [80, 98, 14],
          [118, 100, 15],
        ].map(([x, y, r]) => (
          <g key={`${x}${y}`}>
            <ellipse cx={x} cy={y} rx={r} ry={r * 1.18} />
            <path d={`M${x} ${y + r * 1.18}c-4 14 4 26 ${100 - x > 0 ? 6 : -6} 50`} />
          </g>
        ))}
        <path d="M70 160h60l-6-12H76z" />
      </g>
    ),
    diya: (
      <g {...s}>
        {[50, 100, 150].map((x, i) => (
          <g key={x} transform={`translate(${x} ${i === 1 ? 104 : 118})`}>
            <path d="M-26 0c4 18 48 18 52 0z" />
            <path d="M0-8c8-10 6-22 0-30-6 8-8 20 0 30z" />
          </g>
        ))}
        {Array.from({ length: 11 }, (_, i) => (
          <circle key={i} cx={20 + i * 16} cy={36 + Math.sin(i) * 6} r="1.6" fill="currentColor" />
        ))}
        <path d="M14 40c40 14 132 14 172 0" strokeDasharray="1 5" />
      </g>
    ),
    cradle: (
      <g {...s}>
        <path d="M50 40v70M150 40v70M40 40h120" />
        <path d="M70 110h60c0 22-60 22-60 0z" />
        <path d="M70 110L50 40M130 110l20-70" strokeDasharray="2 5" />
        <path d="M60 150c10-16 30-16 40 0 10-16 30-16 40 0" />
        <path d="M90 128c4 4 16 4 20 0" />
      </g>
    ),
  };
  return (
    <svg viewBox="0 0 200 180" className="h-full w-full" aria-hidden="true">
      {art[kind]}
    </svg>
  );
}

function LookArt({ look, big = false }: { look: Look; big?: boolean }) {
  return (
    <div className={`relative isolate h-full w-full overflow-hidden bg-gradient-to-br ${TONES[look.tone]}`}>
      <div aria-hidden className="absolute -right-10 -top-10 h-52 w-52 rounded-full bg-white/20 blur-3xl" />
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle_at_30%_110%,rgba(0,0,0,.45),transparent_55%)]" />
      <div className={`absolute inset-0 grid place-items-center text-[#fff1c9] ${big ? "p-12" : "p-8"}`}>
        <div className="aspect-[10/9] w-full max-w-[260px] opacity-90 drop-shadow-[0_0_12px_rgba(255,220,150,.45)]">
          <Motif kind={look.motif} />
        </div>
      </div>
    </div>
  );
}

type Item = { key: string; title: string; sub: string; text?: string; includes?: string[]; art: (big: boolean) => ReactNode; alt?: string; idea?: boolean };

/** Full-screen viewer: arrow keys, swipe, Esc to close. */
function Lightbox({ items, index, onClose, onGo }: { items: Item[]; index: number; onClose: () => void; onGo: (i: number) => void }) {
  const it = items[index];
  const closeRef = useRef<HTMLButtonElement>(null);
  const touch = useRef<number | null>(null);
  const go = useCallback((d: number) => onGo((index + d + items.length) % items.length), [index, items.length, onGo]);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
      prev?.focus();
    };
  }, [go, onClose]);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={it.title}
      className="fixed inset-0 z-[90] flex animate-fadein items-center justify-center bg-night/95 p-4 backdrop-blur-md sm:p-8"
      onClick={onClose}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        touch.current = null;
      }}
    >
      <button ref={closeRef} onClick={onClose} aria-label="Close" className="absolute right-4 top-4 z-10 grid h-12 w-12 place-items-center rounded-full border border-white/20 text-cream transition hover:rotate-90 hover:border-gold">
        <X />
      </button>
      {items.length > 1 && (
        <>
          <button onClick={(e) => (e.stopPropagation(), go(-1))} aria-label="Previous" className="absolute left-3 top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-white/20 text-cream transition hover:-translate-x-1 hover:border-gold sm:grid">
            <ChevronLeft />
          </button>
          <button onClick={(e) => (e.stopPropagation(), go(1))} aria-label="Next" className="absolute right-3 top-1/2 z-10 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-white/20 text-cream transition hover:translate-x-1 hover:border-gold sm:grid">
            <ChevronRight />
          </button>
        </>
      )}
      <div key={it.key} onClick={(e) => e.stopPropagation()} className="grid max-h-full w-full max-w-5xl animate-pop overflow-hidden rounded-[28px] bg-night-2 text-cream shadow-lift md:grid-cols-[1.3fr_1fr]">
        <div className="relative aspect-[4/5] max-h-[62vh] md:aspect-auto md:max-h-[80vh] md:min-h-[520px]">{it.art(true)}</div>
        <div className="flex flex-col gap-4 overflow-y-auto p-7 sm:p-9">
          <p className="font-caps text-xs tracking-[0.3em] text-gold">{it.sub.toUpperCase()}</p>
          <h3 className="font-display text-4xl font-semibold leading-tight">{it.title}</h3>
          {it.text && <p className="leading-relaxed text-cream/75">{it.text}</p>}
          {it.includes && (
            <ul className="grid gap-2">
              {it.includes.map((x) => (
                <li key={x} className="flex items-center gap-3 text-[15px]">
                  <Diamond className="h-2.5 w-2.5 text-gold" /> {x}
                </li>
              ))}
            </ul>
          )}
          {it.idea && <p className="text-sm text-cream/50">An idea we can set up for you, drawn here as an illustration. It is not a photo of a past function.</p>}
          <div className="mt-auto flex items-center justify-between gap-3 pt-4">
            {it.idea ? (
              <a href={whatsappUrl(`Namaskaram, I would like the "${it.title}" idea for my ${it.sub.toLowerCase()} from ${BUSINESS.name}.`)} target="_blank" rel="noopener" className="btn-gold btn-sm">
                <MessageCircle className="h-4 w-4" /> Ask about this idea
              </a>
            ) : (
              <a href="#contact" onClick={onClose} className="btn-gold btn-sm">
                Ask about this
              </a>
            )}
            <span className="text-sm text-cream/50">
              {index + 1} / {items.length}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Tall tiles in a pattern of six that fills two columns on phones and three on computers with no gaps. */
function tileSpan(i: number) {
  const k = i % 6;
  if (k === 0 || k === 3) return "row-span-2";
  if (k === 2) return "lg:row-span-2";
  return "";
}

function Tile({ item, i, onOpen, span }: { item: Item; i: number; onOpen: () => void; span: string }) {
  const tilt = useTilt<HTMLButtonElement>(6);
  return (
    <Reveal fx="clip" delay={(i % 3) * 120} className={span}>
      <button
        {...tilt}
        onClick={onOpen}
        className="spot group relative block h-full w-full overflow-hidden rounded-[28px] text-left shadow-soft transition-[transform,box-shadow] duration-500 ease-silk hover:shadow-lift"
        aria-label={`Open ${item.title}`}
      >
        <div className="absolute inset-0 transition-transform duration-[1.2s] ease-silk group-hover:scale-110">{item.art(false)}</div>
        <div className="absolute inset-0 bg-gradient-to-t from-night/85 via-night/10 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 z-[1] translate-y-2 p-5 text-cream transition-transform duration-500 ease-silk group-hover:translate-y-0 sm:p-6">
          <p className="font-caps text-[10px] tracking-[0.3em] text-gold-light">{item.idea ? `IDEA · ${item.sub.toUpperCase()}` : item.sub.toUpperCase()}</p>
          <p className="mt-1 font-display text-xl font-semibold leading-tight sm:text-[28px]">{item.title}</p>
        </div>
        <span className="absolute right-4 top-4 z-[1] grid h-10 w-10 scale-75 place-items-center rounded-full bg-cream/90 text-night opacity-0 transition duration-500 ease-silk group-hover:scale-100 group-hover:opacity-100">
          <Expand className="h-4 w-4" />
        </span>
      </button>
    </Reveal>
  );
}

/** Photos of our functions with a full-screen viewer. Until photos are added, shows the looks we create. */
export function Gallery() {
  const photos = GALLERY.length > 0;
  const items: Item[] = photos
    ? GALLERY.map((g) => ({
        key: g.src,
        title: g.caption || g.alt,
        sub: "Our work",
        alt: g.alt,
        art: (big: boolean) => <img src={g.src} alt={g.alt} loading="lazy" decoding="async" className={`h-full w-full ${big ? "object-contain bg-night" : "object-cover"}`} />,
      }))
    : LOOKS.map((l) => ({ key: l.title, title: l.title, sub: l.fn, text: l.text, includes: l.includes, idea: true, art: (big: boolean) => <LookArt look={l} big={big} /> }));
  const [open, setOpen] = useState<number | null>(null);
  if (!items.length) return null;
  return (
    <section id="work" className="band relative overflow-hidden">
      <div className="wrap">
        <Reveal className="grid items-end gap-6 md:grid-cols-2">
          <div>
            <p className="kicker">{photos ? "Our work" : "Ideas"}</p>
            <h2 className="h2">{photos ? "Functions we have planned" : "Ideas for your function"}</h2>
          </div>
          <p className="lead">
            {photos
              ? "Real functions we arranged for families in and around Kavali. Tap any photo to see it full size."
              : "Styles we can set up for you, shown as simple drawings, not photos of past functions. Tap an idea to see what it includes, then ask us to make it yours."}
          </p>
        </Reveal>
        <div className="mt-12 grid grid-flow-dense auto-rows-[200px] grid-cols-2 gap-3 sm:auto-rows-[260px] sm:gap-5 lg:grid-cols-3">
          {items.map((it, i) => (
            <Tile key={it.key} item={it} i={i} span={tileSpan(i)} onOpen={() => setOpen(i)} />
          ))}
        </div>
        {BUSINESS.instagram && (
          <Reveal delay={150} className="mt-10 flex flex-col items-center gap-3 text-center">
            <p className="text-soft">Want to see real photos and reels from our functions?</p>
            <a href={instagramUrl()} target="_blank" rel="noopener" className="btn-ghost text-gold-deep">
              <Instagram className="h-4 w-4" /> See our work on Instagram @{BUSINESS.instagram}
            </a>
          </Reveal>
        )}
      </div>
      {open !== null && <Lightbox items={items} index={open} onClose={() => setOpen(null)} onGo={setOpen} />}
    </section>
  );
}
