/** What a private link may see. Built by the database functions get_chat and get_job. */
export interface ChatMessage {
  id: string;
  /** Written by the person holding the link. */
  mine: boolean;
  text: string;
  at: string;
  seen: boolean;
}
export interface ChatView {
  status: "ok" | "invalid" | "off" | "slow_down" | "bad_message";
  messages?: ChatMessage[];
}
export interface JobView {
  status: "ok" | "invalid" | "off";
  business?: { name: string; phone: string };
  vendor?: string;
  event?: { type: string; client: string; guests: number };
  jobs?: { name: string; details: string; qty: number; fn: string; days: string[]; time: string; arrive: boolean; guests: number; lead: string; place: string }[];
  agreed?: number;
  paid?: number;
  reply?: "" | "yes" | "no";
  /** A date moved after they answered. */
  changed?: boolean;
}

async function call<T extends { status: string }>(url: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  const r = await fetch(url, body === undefined ? { signal, headers: { accept: "application/json" } } : { method: "POST", signal, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const v = (await r.json().catch(() => null)) as T | null;
  if (v?.status) return v;
  throw new Error(r.status === 429 ? "slow_down" : `Request failed (${r.status})`);
}
const at = (kind: "chat" | "job", token: string) => `/api/${kind}/${encodeURIComponent(token)}`;

export const fetchChat = (token: string, seen: boolean, signal?: AbortSignal) => call<ChatView>(`${at("chat", token)}${seen ? "?seen=1" : ""}`, undefined, signal);
export const sendChat = (token: string, text: string) => call<ChatView>(at("chat", token), { text });
export const fetchJob = (token: string, signal?: AbortSignal) => call<JobView>(at("job", token), undefined, signal);
export const replyJob = (token: string, reply: "yes" | "no") => call<JobView>(at("job", token), { reply });

/** "Today", "Yesterday" or the date, for the line between days. */
export function dayLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const n = Math.round((start(now) - start(d)) / 864e5);
  return n === 0 ? "Today" : n === 1 ? "Yesterday" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
}
export const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
