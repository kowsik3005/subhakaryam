import type { Collection, DB, Settings } from "../domain/types";

export type Change = { col: Collection; id: string; rec: unknown | null } | { col: "settings"; rec: Settings };

export interface SessionUser {
  email: string;
}

/**
 * Persistence port. The UI talks only to this interface; Supabase (live) and the browser
 * (demo) are interchangeable adapters behind it.
 */
export interface Repository {
  readonly mode: "live" | "demo";
  session(): Promise<SessionUser | null>;
  onAuthChange(cb: (u: SessionUser | null) => void): () => void;
  signIn(email: string): Promise<{ error?: string }>;
  signInWithPassword(email: string, password: string): Promise<{ error?: string }>;
  changePassword(password: string): Promise<{ error?: string }>;
  signOut(): Promise<void>;
  /** False when signed in with an email that is not on the team list. */
  isTeamMember(): Promise<boolean>;
  load(): Promise<DB>;
  /** Live changes made by other team members. */
  subscribe(cb: (c: Change) => void): () => void;
  put<C extends Collection>(col: C, rec: DB[C][string]): Promise<void>;
  remove(col: Collection, id: string): Promise<void>;
  saveSettings(s: Settings): Promise<void>;
  reset?(): void;
}

export const EMPTY_DB = (settings: Settings): DB => ({
  settings,
  halls: {},
  vendors: {},
  catalogue: {},
  bookings: {},
  payments: {},
  vpayments: {},
  notes: {},
  holds: {},
  enquiries: {},
});
