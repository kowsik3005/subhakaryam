import type { Collection, DB, Role, Settings, TeamMember } from "../domain/types";

export type Change = { col: Collection; id: string; rec: unknown | null } | { col: "settings"; rec: Settings };

/** Added by migrations 20261223000100 and 20261224000100. Until they have run, the matching parts are hidden and never sent. */
export interface Features {
  /** vendors.services */
  vendorServices: boolean;
  /** catalogue_items.prices */
  levelPrices: boolean;
  /** Tables messages and vendor_links, added by migration 20261224000100. */
  chat: boolean;
}

export interface SessionUser {
  email: string;
}

/**
 * Persistence port. The UI talks only to this interface; Supabase (live) and the browser
 * (demo) are interchangeable adapters behind it.
 */
export interface Repository {
  readonly mode: "live" | "demo";
  /** Optional database columns that exist. Known after load(). The desk works without them. */
  readonly features: Features;
  session(): Promise<SessionUser | null>;
  onAuthChange(cb: (u: SessionUser | null) => void): () => void;
  signIn(email: string): Promise<{ error?: string }>;
  signInWithPassword(email: string, password: string): Promise<{ error?: string }>;
  changePassword(password: string): Promise<{ error?: string }>;
  signOut(): Promise<void>;
  /** False when signed in with an email that is not on the team list. */
  isTeamMember(): Promise<boolean>;
  /** Checked before sending a sign-up email, so strangers can't trigger one. */
  isAllowedEmail(email: string): Promise<boolean>;
  /** Adds a new team member and emails them a link to sign in and set a password, or, if that
   * email is already on the team list but never completed sign-in, just resends the link. Only
   * ever callable by someone already signed in — there is no public sign-up screen. */
  inviteTeamMember(email: string, role: Role): Promise<{ error?: string; resent?: boolean }>;
  /** The signed-in person's team record (role decides what they may change). */
  currentMember(): Promise<TeamMember | null>;
  listTeam(): Promise<TeamMember[]>;
  updateMember(email: string, changes: Partial<Pick<TeamMember, "name" | "role">>): Promise<{ error?: string }>;
  removeMember(email: string): Promise<{ error?: string }>;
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
  clients: {},
  expenses: {},
  halls: {},
  vendors: {},
  catalogue: {},
  bookings: {},
  payments: {},
  vpayments: {},
  notes: {},
  holds: {},
  enquiries: {},
  messages: {},
  links: {},
});
