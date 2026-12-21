import {
  Baby,
  BookOpen,
  Briefcase,
  Building2,
  Cake,
  Camera,
  Car,
  Crown,
  Flame,
  Flower,
  Flower2,
  Gem,
  Gift,
  HeartHandshake,
  House,
  Lamp,
  Music,
  Paintbrush,
  Printer,
  ShieldCheck,
  Sparkle,
  Sparkles,
  Speaker,
  Sun,
  Tent,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import type { IconKey, ServiceIcon } from "../content/site";

/** The gold NE monogram from the Nandan Events logo, on a transparent background. */
export function Monogram({ className = "h-10 w-auto", eager = false }: { className?: string; eager?: boolean }) {
  return <img src="/brand/monogram.webp" alt="" aria-hidden="true" width={450} height={350} decoding="async" loading={eager ? "eager" : "lazy"} className={className} />;
}

/** The small version of the monogram, for the menu bar and footer. */
export function MonogramSmall({ className = "h-9 w-auto" }: { className?: string }) {
  return <img src="/brand/monogram-sm.webp" alt="" aria-hidden="true" width={180} height={140} decoding="async" className={className} />;
}

/** The full logo with name and tagline, on a transparent background. */
export function FullLogo({ className = "w-64", alt = "Nandan Events, Your Celebration, Our Responsibility" }: { className?: string; alt?: string }) {
  return <img src="/brand/logo-480.webp" alt={alt} width={480} height={480} loading="lazy" decoding="async" className={className} />;
}

/** "NANDAN / EVENTS" set like the logo. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`flex flex-col leading-none ${className}`}>
      <span className="font-caps text-[19px] font-semibold tracking-[0.2em]">NANDAN</span>
      <span className="mt-1 font-caps text-[9px] font-semibold tracking-[0.62em] opacity-80">EVENTS</span>
    </span>
  );
}

/** Kept for the tracking page. */
export function Logo({ className = "h-9 w-9" }: { className?: string }) {
  return <img src="/brand/monogram-sm.webp" alt="" aria-hidden="true" className={`${className} object-contain`} />;
}

export const FUNCTION_ICONS: Record<IconKey, LucideIcon> = {
  ring: Gem,
  heart: HeartHandshake,
  cake: Cake,
  bloom: Flower2,
  cradle: Baby,
  house: House,
  lamp: Lamp,
  sparkle: Sparkle,
  sun: Sun,
  music: Music,
  crown: Crown,
  thread: BookOpen,
  pooja: Flower,
  work: Briefcase,
  people: Users,
};

export const SERVICE_ICONS: Record<ServiceIcon, LucideIcon> = {
  hall: Building2,
  decor: Sparkles,
  food: UtensilsCrossed,
  photo: Camera,
  makeup: Paintbrush,
  ritual: Flame,
  tent: Tent,
  sound: Speaker,
  print: Printer,
  gift: Gift,
  car: Car,
  support: ShieldCheck,
};

/** A small gold diamond, like the one under the logo. */
export function Diamond({ className = "h-3 w-3" }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" className={className} aria-hidden="true">
      <path d="M6 0l1.4 4.6L12 6 7.4 7.4 6 12 4.6 7.4 0 6l4.6-1.4z" fill="currentColor" />
    </svg>
  );
}

/** A thin gold divider with a diamond in the middle. */
export function Divider({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 text-gold ${className}`} aria-hidden="true">
      <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/70" />
      <Diamond />
      <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/70" />
    </div>
  );
}
