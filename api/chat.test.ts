import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dayLabel } from "../src/lib/chat";

const query = vi.fn();
vi.mock("./_lib/db.js", () => ({ db: () => ({ query }) }));
import chat from "./chat/[token]";
import job from "./job/[token]";

const T = "a".repeat(32);
let ip = 0;
async function run(h: typeof chat, req: Record<string, unknown>) {
  const out = { code: 0, body: null as any, headers: {} as Record<string, string> };
  const res = { setHeader: (k: string, v: string) => void (out.headers[k] = v), status: (c: number) => ((out.code = c), res), send: (b: string) => void (out.body = JSON.parse(b)) };
  await h({ method: "GET", headers: { "x-forwarded-for": `10.0.0.${ip}` }, query: { token: T }, ...req } as never, res as never);
  return out;
}

describe("chat and job links", () => {
  beforeEach(() => void (ip++, query.mockReset(), query.mockResolvedValue({ rows: [{ v: { status: "ok", messages: [] } }] })));
  afterEach(() => void vi.restoreAllMocks());

  it("passes messages to the database as values, never as SQL", async () => {
    const text = "'; drop table messages; --";
    expect((await run(chat, { method: "POST", body: { text: ` ${text} ` } })).code).toBe(200);
    expect(query).toHaveBeenCalledWith("select public.send_chat($1, $2) as v", [T, text]);
  });
  it("refuses bad links, empty and long messages, and other answers without asking the database", async () => {
    expect((await run(chat, { query: { token: "x' or 1=1" } })).code).toBe(404);
    expect((await run(chat, { method: "POST", body: { text: "  " } })).code).toBe(422);
    expect((await run(chat, { method: "POST", body: { text: "x".repeat(1001) } })).code).toBe(422);
    expect((await run(chat, { method: "POST", body: "not json" })).code).toBe(422);
    expect((await run(job, { method: "POST", body: { reply: "maybe" } })).code).toBe(422);
    expect((await run(chat, { method: "DELETE" })).code).toBe(405);
    expect(query).not.toHaveBeenCalled();
  });
  it("turns itself off when the database has not been updated, and hides errors", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    query.mockRejectedValueOnce(Object.assign(new Error("no function"), { code: "42883" }));
    expect(await run(chat, {})).toMatchObject({ code: 404, body: { status: "off" } });
    query.mockRejectedValueOnce(new Error("secret host details"));
    expect(await run(job, {})).toMatchObject({ code: 502, body: { error: "lookup_failed" } });
  });
  it("is never cached or indexed, and slows down fast senders", async () => {
    expect((await run(job, {})).headers).toMatchObject({ "Cache-Control": "no-store", "X-Robots-Tag": "noindex" });
    let last = 0;
    for (let i = 0; i < 11; i++) last = (await run(chat, { method: "POST", body: { text: "hi" } })).code;
    expect(last).toBe(429);
  });
  it("names the days", () => {
    const now = new Date(2026, 11, 24, 9);
    expect([dayLabel(new Date(2026, 11, 24, 1).toISOString(), now), dayLabel(new Date(2026, 11, 23, 23).toISOString(), now)]).toEqual(["Today", "Yesterday"]);
  });
});
