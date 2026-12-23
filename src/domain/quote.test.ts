import { describe, expect, it } from "vitest";
import { SERVICE_BY_ID, SERVICE_GROUPS, SERVICES, suggestedFor, vendorFit, vendorMissing } from "./catalogue";
import { autoQty, byFunction, estimateRange, pricedCount, pricesOf, quoteLine, quoteText, recount, toggleService, withExtra, withLevel, type QuoteLine } from "./quote";
import type { Booking, LineItem } from "./types";

const svc = (id: string) => SERVICE_BY_ID.get(id)!;
const FN = "Haldi";

describe("service catalogue", () => {
  it("holds the 12 groups and 96 services of the public catalogue, each priced low to high", () => {
    expect([SERVICE_GROUPS.length, SERVICES.length, new Set(SERVICES.map((s) => s.id)).size, new Set(SERVICES.map((s) => s.name)).size]).toEqual([12, 96, 96, 96]);
    for (const s of SERVICES) expect(s.prices[0] <= s.prices[1] && s.prices[1] <= s.prices[2], s.name).toBe(true);
  });
  it("suggests only services that exist, by function and then by event type", () => {
    for (const n of ["Haldi", "Mehendi", "Sangeet", "Muhurtham", "Reception", "Pelli kuthuru", "Birthday party", "Housewarming", "Corporate event", "Baby shower", "Upanayanam", "Vratham", "???"]) for (const id of suggestedFor(n)) expect(svc(id), `${n}: ${id}`).toBeTruthy();
    expect(suggestedFor("Haldi", "Wedding")[0]).toBe("decor-haldi");
    expect(suggestedFor("", "Birthday party")[0]).toBe("decor-balloon");
    expect(suggestedFor("Half saree function")).toContain("gift-return");
  });
});

describe("quote prices", () => {
  const item = { id: "1", name: "haldi, mehendi and sangeet setups ", cat: "Decoration", rate: 30000 };
  it("starts from the starting price, then follows the team's own price", () => {
    expect(pricesOf(svc("decor-haldi"), [])).toMatchObject({ prices: [8000, 15000, 40000], own: false });
    expect(pricesOf(svc("decor-haldi"), [item])).toMatchObject({ prices: [16000, 30000, 80000], own: true });
    expect(pricesOf(svc("decor-haldi"), [{ ...item, prices: [10000, 30000, 45000] }]).prices).toEqual([10000, 30000, 45000]);
    expect(pricedCount([item])).toBe(1);
  });
  it("counts from guests, by ratio, or a fixed number", () => {
    expect([autoQty(svc("food-veg"), 250), autoQty(svc("food-staff"), 250), autoQty(svc("decor-haldi"), 250), autoQty(svc("food-veg"), 0)]).toEqual([250, 7, 1, 1]);
  });
  it("adds, switches level and removes with a tap, function by function", () => {
    let l: QuoteLine[] = toggleService([], svc("food-veg"), "normal", FN, 100, []);
    expect(l[0]).toMatchObject({ qty: 100, rate: 180, level: "normal", fn: FN });
    l = [{ ...l[0], vendorId: "v1", desc: "No onion", qty: 90, autoQty: false }];
    l = toggleService(l, svc("food-veg"), "luxury", FN, 100, []);
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ qty: 90, rate: 500, vendorId: "v1", desc: "No onion" });
    l = toggleService(l, svc("food-veg"), "normal", "Reception", 400, []);
    expect(l.map((x) => x.fn)).toEqual([FN, "Reception"]);
    expect(toggleService(l, svc("food-veg"), "luxury", FN, 100, [])).toHaveLength(1);
  });
  it("recounts when guests change but keeps a typed quantity", () => {
    const a = quoteLine(svc("food-veg"), "standard", FN, 100, []);
    const typed = { ...a, qty: 60, autoQty: false };
    expect(recount([a, typed, quoteLine(svc("decor-haldi"), "standard", FN, 100, [])], () => 150).map((x) => x.qty)).toEqual([150, 60, 1]);
    expect(withLevel({ ...a, svc: undefined }, "luxury", []).rate).toBe(280);
  });
  it("keeps the customising charge when the level changes", () => {
    const l = withExtra(quoteLine(svc("decor-haldi"), "standard", FN, 0, []), 5000);
    expect([l.rate, withExtra(l, 7000).rate, withLevel(l, "luxury", []).rate, withExtra(l, 0).rate]).toEqual([20000, 22000, 45000, 15000]);
  });
  it("gives a range around the total", () => {
    expect(estimateRange(105000)).toEqual([94000, 116000]);
    expect(estimateRange(0)).toEqual([0, 0]);
  });
});

it("writes the client's message without our costs or vendors", () => {
  const i = (x: QuoteLine): LineItem => ({ ...x, vstatus: "unassigned" });
  const b = { customer: { name: "Sita", phone: "" }, type: "Wedding", date: "", guests: 0, discount: 1000, functions: [{ name: FN, date: "", time: "" }], items: [i({ ...quoteLine(svc("decor-haldi"), "luxury", FN, 0, []), desc: "Marigold swing", cost: 27777, vendorId: "SECRET" }), i(quoteLine(svc("hall-visits"), "standard", "Whole event", 0, []))] } as unknown as Booking;
  const t = quoteText(b, { name: "Nandan Events" });
  expect(byFunction(b).map((g) => [g.name, g.total])).toEqual([[FN, 40000], ["Whole event", 0]]);
  expect(t).toContain("Marigold swing");
  expect(t).toContain("Approximate total: Rs. 39,000");
  expect(t).toContain("included");
  expect(t).not.toMatch(/27,?777|SECRET/);
});

it("matches vendors to services, including older category names", () => {
  expect(vendorFit({ cat: "Photography" }, "photo-drone", "Photo and video")).toBe(1);
  expect(vendorFit({ cat: "Flowers", services: ["photo-drone"] }, "photo-drone", "Photo and video")).toBe(2);
  expect(vendorFit({ cat: "Catering" }, "photo-drone", "Photo and video")).toBe(0);
  expect(vendorMissing({ phone: "", cat: "x", rate: 0, payDetails: "a", services: [] }, true)).toEqual(["phone", "services", "usual rate"]);
});
