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
