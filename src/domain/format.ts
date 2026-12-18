import type { ISODate } from "./types";

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** ₹1,23,456 */
export const rupees = (n: number | string | undefined | null): string => {
  const v = Math.round(Number(n) || 0);
  return (v < 0 ? "−₹" : "₹") + inr.format(Math.abs(v));
};
/** "Rs. 1,23,456" for PDFs, whose base fonts lack the ₹ glyph. */
export const rupeesPlain = (n: number | string | undefined | null): string => {
  const v = Math.round(Number(n) || 0);
  return (v < 0 ? "- Rs. " : "Rs. ") + inr.format(Math.abs(v));
};

/** Today's local calendar date as YYYY-MM-DD. */
export function today(now: Date = new Date()): ISODate {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function addDays(iso: ISODate | "", n: number): ISODate {
  const x = new Date((iso || today()) + "T00:00:00");
  x.setDate(x.getDate() + n);
  return today(x);
}

/** Whole days from today to the given date; negative when past; null when unset. */
export function daysUntil(iso: ISODate | "" | undefined, from: ISODate = today()): number | null {
  if (!iso) return null;
  return Math.round((new Date(iso + "T00:00:00").getTime() - new Date(from + "T00:00:00").getTime()) / 86_400_000);
}

/** 12 Mar 2027 */
export function fmtDate(iso?: string | null): string {
  if (!iso) return "Date not set";
  const d = new Date(iso.slice(0, 10) + "T00:00:00");
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** Fri, 12 Mar */
export function fmtShort(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso.slice(0, 10) + "T00:00:00");
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

/** Fri, 12 Mar 2027 */
export function fmtLong(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso.slice(0, 10) + "T00:00:00");
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

/** Indian mobile numbers get the 91 country code; anything else is passed through as digits. */
export function waNumber(phone: string | undefined): string {
  const d = String(phone || "").replace(/\D/g, "");
  return d.length === 10 ? "91" + d : d;
}

export function waLink(phone: string | undefined, text: string): string {
  return "https://wa.me/" + waNumber(phone) + "?text=" + encodeURIComponent(text);
}

/**
 * An amount in the way people say it, so a missing or extra zero stands out while typing:
 * 150500 → "1 lakh 50 thousand 500 rupees". Empty for zero or a non-number.
 */
export function amountWords(n: number | string | undefined | null): string {
  let v = Math.round(Math.abs(Number(n) || 0));
  if (!v) return "";
  const parts: string[] = [];
  for (const [size, name] of [
    [10_000_000, "crore"],
    [100_000, "lakh"],
    [1_000, "thousand"],
  ] as const) {
    const q = Math.floor(v / size);
    if (q) parts.push(`${inr.format(q)} ${name}`);
    v %= size;
  }
  if (v) parts.push(String(v));
  return `${parts.join(" ")} rupees`;
}
