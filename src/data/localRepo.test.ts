import { afterEach, describe, expect, it, vi } from "vitest";

function fakeStorage(init: Record<string, string>) {
  const m = new Map(Object.entries(init));
  return {
    map: m,
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

const OLD = {
  settings: { name: "Nandan Events" },
  clients: { c1: { id: "c1", name: "Old client" } },
  expenses: {},
  halls: {},
  vendors: {},
  catalogue: {},
  bookings: { b1: { id: "b1", title: "Old wedding", total: 250000 } },
  payments: { p1: { id: "p1", bookingId: "b1", amount: 50000 } },
  vpayments: {},
  notes: {},
  holds: {},
  enquiries: {},
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("existing desk data in this browser", () => {
  it("loads exactly as stored, under the same key", async () => {
    const ls = fakeStorage({ "ne-desk-v3": JSON.stringify(OLD) });
    vi.stubGlobal("localStorage", ls);
    const { LocalRepository } = await import("./localRepo");
    const db = await new LocalRepository().load();
    // Nothing stored is changed; collections added since then start empty.
    const now = { ...OLD, messages: {}, links: {} };
    expect(db).toEqual(now);
    expect(JSON.parse(ls.map.get("ne-desk-v3")!)).toEqual(now);
  });

  it("keeps a copy before a reset", async () => {
    const ls = fakeStorage({ "ne-desk-v3": JSON.stringify(OLD) });
    vi.stubGlobal("localStorage", ls);
    vi.stubGlobal("location", { reload: () => {} });
    const { LocalRepository } = await import("./localRepo");
    new LocalRepository().reset();
    const copy = [...ls.map.keys()].find((k) => k.startsWith("ne-desk-v3-before-reset-"));
    expect(copy).toBeTruthy();
    expect(JSON.parse(ls.map.get(copy!)!)).toEqual(OLD);
  });
});
