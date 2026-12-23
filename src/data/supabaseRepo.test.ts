// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { SupabaseRepository } from "./supabaseRepo";

/** A stand-in for the database's web API, with or without the optional columns. */
function fakeDb(hasNewColumns: boolean) {
  const writes: { path: string; body: Record<string, unknown> }[] = [];
  const seed: Record<string, unknown[]> = {
    vendors: [{ id: "v1", name: "Ravi Decor", category: "Decoration", phone: "9", ...(hasNewColumns ? { services: ["decor-stage"] } : {}) }],
    catalogue_items: [{ id: "c1", name: "Drone shots", category: "Photo and video", rate: 9000, ...(hasNewColumns ? { prices: [6000, 9000, 20000] } : {}) }],
  };
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    const table = url.pathname.split("/").pop()!;
    if ((init?.method || "GET") !== "GET") {
      const body = JSON.parse(String(init?.body || "{}"));
      const row = Array.isArray(body) ? body[0] : body;
      if (!hasNewColumns && ("services" in row || "prices" in row)) return json({ code: "PGRST204", message: "Could not find the column" }, 400);
      writes.push({ path: table, body: row });
      return json([row], 201);
    }
    const select = url.searchParams.get("select");
    if (!hasNewColumns && (select === "services" || select === "prices")) return json({ code: "42703", message: "column does not exist" }, 400);
    return json(seed[table] || []);
  });
  return writes;
}

afterEach(() => vi.unstubAllGlobals());

describe("live database, before and after the optional columns are added", () => {
  it("loads and saves without them", async () => {
    const writes = fakeDb(false);
    const repo = new SupabaseRepository("http://db.test", "key");
    const db = await repo.load();
    expect(repo.features).toEqual({ vendorServices: false, levelPrices: false });
    expect(db.vendors.v1.name).toBe("Ravi Decor");
    await repo.put("vendors", { ...db.vendors.v1, services: ["decor-stage"] });
    await repo.put("catalogue", { ...db.catalogue.c1, prices: [1, 2, 3] });
    expect(writes.map((w) => w.path)).toEqual(["vendors", "catalogue_items"]);
    expect(writes[0].body).not.toHaveProperty("services");
    expect(writes[1].body).toMatchObject({ rate: 9000 });
  });
  it("uses them once they exist", async () => {
    const writes = fakeDb(true);
    const repo = new SupabaseRepository("http://db.test", "key");
    const db = await repo.load();
    expect(repo.features).toEqual({ vendorServices: true, levelPrices: true });
    expect(db.catalogue.c1.prices).toEqual([6000, 9000, 20000]);
    await repo.put("vendors", db.vendors.v1);
    expect(writes[0].body.services).toEqual(["decor-stage"]);
  });
});
