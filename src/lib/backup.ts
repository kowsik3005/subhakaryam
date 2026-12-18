import type { DB } from "../domain/types";

/** Everything the desk holds, in one file. Reading it never changes the data. */
export interface Backup {
  app: "nandan-events-desk";
  version: 1;
  exportedAt: string;
  mode: "live" | "demo";
  counts: Record<string, number>;
  data: DB;
}

export function backupPayload(db: DB, mode: "live" | "demo", now = new Date()): Backup {
  const counts: Record<string, number> = {};
  for (const [k, v] of Object.entries(db)) if (k !== "settings" && v && typeof v === "object") counts[k] = Object.keys(v).length;
  return { app: "nandan-events-desk", version: 1, exportedAt: now.toISOString(), mode, counts, data: structuredClone(db) };
}

export const backupName = (now = new Date()) => `nandan-desk-backup-${now.toISOString().slice(0, 10)}.json`;

export function downloadBackup(db: DB, mode: "live" | "demo") {
  const blob = new Blob([JSON.stringify(backupPayload(db, mode), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: backupName() });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
