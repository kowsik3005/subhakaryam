import { SERVICE_BY_ID, SERVICES, type Level, type Prices, type Service } from "./catalogue";
import { fmtDate, rupeesPlain } from "./format";
import { bookingTotal, lineTotal } from "./money";
import type { Booking, CatalogueItem, LineItem } from "./types";

const IDX: Record<Level, 0 | 1 | 2> = { normal: 0, standard: 1, luxury: 2 };
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Rounds to a figure people would say: ₹5 steps when small, ₹500 when large. */
export function tidy(n: number): number {
  const step = n < 100 ? 1 : n < 1000 ? 5 : n < 10000 ? 100 : 500;
  return Math.round(n / step) * step;
}

export interface PriceSet {
  prices: Prices;
  /** True once the team has saved its own price, false while it is only our starting guess. */
  own: boolean;
  item?: CatalogueItem;
}

/**
 * The three prices of a catalogue service. The team's own price list wins. When only the usual
 * price is saved, Normal and Luxury move with it in the same proportion as the starting prices.
 */
export function pricesOf(svc: Service, list: CatalogueItem[]): PriceSet {
  const item = list.find((c) => same(c.name, svc.name));
  if (!item || !item.rate) return { prices: svc.prices, own: false, item };
  if (item.prices?.length === 3) return { prices: item.prices, own: true, item };
  const [n, s, l] = svc.prices;
  return { prices: s ? [tidy((item.rate * n) / s), item.rate, tidy((item.rate * l) / s)] : [item.rate, item.rate, item.rate], own: true, item };
}

export const priceAt = (p: Prices, level: Level): number => p[IDX[level]];

/** How many to quote for, from the guest count. At least one. */
export function autoQty(svc: Service, guests: number): number {
  if (svc.qty === "guests") return Math.max(1, guests);
  if (typeof svc.qty === "number") return svc.qty;
  return Math.max(1, Math.ceil(guests / svc.qty.per));
}
export const followsGuests = (svc: Service) => typeof svc.qty !== "number";

export type QuoteLine = Pick<LineItem, "name" | "cat" | "qty" | "rate" | "fn" | "vendorId" | "cost" | "desc"> & Partial<LineItem>;

export function quoteLine(svc: Service, level: Level, fn: string, guests: number, list: CatalogueItem[]): QuoteLine {
  return { name: svc.name, cat: svc.cat, desc: "", svc: svc.id, level, qty: autoQty(svc, guests), autoQty: followsGuests(svc), rate: priceAt(pricesOf(svc, list).prices, level), fn, vendorId: "", cost: 0 };
}

/** Adds a service at a level, switches its level, or removes it when that level was already chosen. */
export function toggleService<T extends QuoteLine>(lines: T[], svc: Service, level: Level, fn: string, guests: number, list: CatalogueItem[]): (T | QuoteLine)[] {
  const k = lines.findIndex((i) => i.svc === svc.id && i.fn === fn);
  if (k < 0) return [...lines, quoteLine(svc, level, fn, guests, list)];
  if (lines[k].level === level) return lines.filter((_, j) => j !== k);
  return lines.map((i, j) => (j === k ? withLevel(i, level, list) : i));
}

/** The same line at another level: only the level and price change; quantity, wishes and vendor stay. */
export function withLevel<T extends QuoteLine>(line: T, level: Level, list: CatalogueItem[]): T {
  const svc = line.svc ? SERVICE_BY_ID.get(line.svc) : undefined;
  return svc ? { ...line, level, rate: priceAt(pricesOf(svc, list).prices, level) + (line.extra || 0) } : line;
}

/** Sets the customising charge on a line: the price moves by the difference. */
export const withExtra = <T extends QuoteLine>(line: T, extra: number): T => ({ ...line, extra, rate: Math.max(0, line.rate - (line.extra || 0) + extra) });

/** Re-counts plates, chairs and staff after the guest count changed. Numbers typed by hand stay. */
export function recount<T extends QuoteLine>(lines: T[], guestsOf: (fn: string) => number): T[] {
  return lines.map((i) => {
    const svc = i.svc ? SERVICE_BY_ID.get(i.svc) : undefined;
    return svc && i.autoQty && guestsOf(i.fn) ? { ...i, qty: autoQty(svc, guestsOf(i.fn)) } : i;
  });
}

/** An estimate is given as a range: 10% either side, in round thousands. */
export const SPREAD = 0.1;
export function estimateRange(total: number): [low: number, high: number] {
  const step = total >= 20000 ? 1000 : 100;
  return [Math.floor((total * (1 - SPREAD)) / step) * step, Math.ceil((total * (1 + SPREAD)) / step) * step];
}

/** Services grouped by function in programme order, then those for the whole event. */
export function byFunction(b: Pick<Booking, "functions" | "items">): { name: string; whole: boolean; items: LineItem[]; total: number }[] {
  const names = b.functions.map((f) => f.name);
  const rest = b.items.filter((i) => !names.includes(i.fn));
  return [...names.map((name) => ({ name, whole: false, items: b.items.filter((i) => i.fn === name) })), { name: "Whole event", whole: true, items: rest }]
    .filter((g) => g.items.length)
    .map((g) => ({ ...g, total: g.items.reduce((s, i) => s + lineTotal(i), 0) }));
}

/** The estimate as a WhatsApp message. No costs, margins or vendor names. */
export function quoteText(b: Booking, business: { name: string }): string {
  const total = bookingTotal(b);
  const [lo, hi] = estimateRange(total);
  const groups = byFunction(b);
  return [
    `Namaskaram ${(b.customer.name || "").replace(/\s+garu$/i, "")} garu,`,
    "",
    `Here is the approximate estimate from ${business.name} for your ${b.type || "event"}${b.date ? ` on ${fmtDate(b.date)}` : ""}${b.guests ? `, about ${b.guests} guests` : ""}.`,
    ...groups.flatMap((g) => [
      "",
      `*${g.whole ? (groups.length > 1 ? "For the whole event" : "Services") : g.name}* - about ${rupeesPlain(g.total)}`,
      ...g.items.map((i) => `- ${i.name}${i.level ? ` (${i.level})` : ""}${i.qty !== 1 ? ` x${i.qty}` : ""}: ${lineTotal(i) ? rupeesPlain(lineTotal(i)) : "included"}${i.desc ? `\n   ${i.desc}` : ""}`),
    ]),
    "",
    ...(b.discount ? [`Discount: - ${rupeesPlain(b.discount)}`] : []),
    `*Approximate total: ${rupeesPlain(total)}*`,
    `It may come between ${rupeesPlain(lo)} and ${rupeesPlain(hi)}, depending on the final choices.`,
    "",
    "Tell us what to add, remove or change. We will confirm the final amount in writing before any advance.",
  ].join("\n");
}

/** How many catalogue services already have the team's own price. */
export const pricedCount = (list: CatalogueItem[]) => SERVICES.filter((s) => s.prices[1] > 0 && pricesOf(s, list).own).length;
export const PRICEABLE = SERVICES.filter((s) => s.prices[1] > 0).length;
