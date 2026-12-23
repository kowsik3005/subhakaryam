import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_SETTINGS } from "../domain/constants";
import type { Booking, CatalogueItem, Client, Collection, DB, Enquiry, Expense, Hall, Hold, Message, Note, Payment, Role, Settings, TeamMember, Vendor, VendorLink, VendorPayment } from "../domain/types";
import { EMPTY_DB, type Change, type Repository, type SessionUser } from "./repository";

type Row = Record<string, unknown>;
const s = (v: unknown) => (v == null ? "" : String(v));
const n = (v: unknown) => Number(v) || 0;

/** Maps each in-app collection to its table and converts between camelCase records and snake_case rows. */
const TABLES: { [C in Collection]: { table: string; from: (r: Row) => DB[C][string]; to: (x: DB[C][string]) => Row } } = {
  halls: {
    table: "halls",
    from: (r): Hall => ({ id: s(r.id), name: s(r.name), area: s(r.area), capacity: n(r.capacity), ac: s(r.hall_type), rent: s(r.rent), contact: s(r.contact_name), phone: s(r.contact_phone), notes: s(r.notes) }),
    to: (x) => ({ id: x.id, name: x.name, area: x.area, capacity: x.capacity, hall_type: x.ac, rent: x.rent, contact_name: x.contact, contact_phone: x.phone, notes: x.notes }),
  },
  vendors: {
    table: "vendors",
    from: (r): Vendor => ({ id: s(r.id), name: s(r.name), cat: s(r.category), phone: s(r.phone), area: s(r.area), rate: n(r.rate), unit: s(r.unit), score: n(r.score), backup: !!r.is_backup, notes: s(r.notes), contact: s(r.contact_person), address: s(r.address), payDetails: s(r.pay_details), services: Array.isArray(r.services) ? (r.services as string[]) : undefined }),
    to: (x) => ({ id: x.id, name: x.name, category: x.cat, phone: x.phone, area: x.area, rate: x.rate, unit: x.unit, score: x.score, is_backup: x.backup, notes: x.notes, contact_person: x.contact, address: x.address, pay_details: x.payDetails, services: x.services || [] }),
  },
  catalogue: {
    table: "catalogue_items",
    from: (r): CatalogueItem => ({ id: s(r.id), name: s(r.name), cat: s(r.category), rate: n(r.rate), prices: Array.isArray(r.prices) && r.prices.length === 3 ? (r.prices.map(Number) as CatalogueItem["prices"]) : undefined }),
    to: (x) => ({ id: x.id, name: x.name, category: x.cat, rate: x.rate, prices: x.prices || null }),
  },
  bookings: {
    table: "bookings",
    from: (r): Booking => ({
      id: s(r.id), code: s(r.code), status: r.status as Booking["status"], type: s(r.event_type), title: s(r.title), draft: !!r.is_draft, clientId: s(r.client_id),
      date: s(r.event_date), startTime: s(r.start_time), endTime: s(r.end_time), address: s(r.address), internalNotes: s(r.internal_notes), guests: n(r.guests),
      hallId: s(r.hall_id), venue: s(r.venue), customer: (r.customer as Booking["customer"]) || { name: "", phone: "" },
      functions: (r.functions as Booking["functions"]) || [], items: (r.items as Booking["items"]) || [], discount: n(r.discount),
      schedule: (r.schedule as Booking["schedule"]) || [], agreement: (r.agreement as Booking["agreement"]) || {}, extraTerms: s(r.extra_terms),
      trackToken: s(r.track_token), trackClosed: !!r.track_closed, eventDone: !!r.event_done, tasks: (r.tasks as Booking["tasks"]) || [],
      runsheet: (r.runsheet as Booking["runsheet"]) || [], owner: s(r.owner), createdAt: s(r.created_at), finishedAt: r.finished_at ? s(r.finished_at) : undefined,
    }),
    to: (x) => ({
      id: x.id, code: x.code, status: x.status, event_type: x.type, title: x.title, is_draft: x.draft, client_id: x.clientId || null,
      event_date: x.date || null, start_time: x.startTime, end_time: x.endTime, address: x.address, internal_notes: x.internalNotes, guests: x.guests, hall_id: x.hallId || null, venue: x.venue,
      customer: x.customer, functions: x.functions, items: x.items, discount: x.discount, schedule: x.schedule, agreement: x.agreement, extra_terms: x.extraTerms,
      track_token: x.trackToken || null, track_closed: x.trackClosed, event_done: x.eventDone, tasks: x.tasks, runsheet: x.runsheet, owner: x.owner,
      finished_at: x.finishedAt || null,
    }),
  },
  payments: {
    table: "payments",
    from: (r): Payment => ({ id: s(r.id), bookingId: s(r.booking_id), amount: n(r.amount), date: s(r.paid_on), mode: r.mode as Payment["mode"], kind: (s(r.kind) || "part") as Payment["kind"], ref: s(r.reference), note: s(r.note), receiptNo: s(r.receipt_no), by: s(r.recorded_by) || s(r.created_by), at: s(r.created_at) }),
    to: (x) => ({ id: x.id, booking_id: x.bookingId, amount: x.amount, paid_on: x.date, mode: x.mode, kind: x.kind, reference: x.ref, note: x.note, receipt_no: x.receiptNo, recorded_by: x.by }),
  },
  vpayments: {
    table: "vendor_payments",
    from: (r): VendorPayment => ({ id: s(r.id), bookingId: s(r.booking_id), vendorId: s(r.vendor_id), hallId: r.hall_id ? s(r.hall_id) : undefined, amount: n(r.amount), date: s(r.paid_on), mode: r.mode as VendorPayment["mode"], kind: (s(r.kind) || "part") as VendorPayment["kind"], ref: s(r.reference), note: s(r.note), by: s(r.recorded_by) || s(r.created_by), at: s(r.created_at) }),
    to: (x) => ({ id: x.id, booking_id: x.bookingId, vendor_id: x.vendorId || null, hall_id: x.hallId || null, amount: x.amount, paid_on: x.date, mode: x.mode, kind: x.kind, reference: x.ref, note: x.note, recorded_by: x.by }),
  },
  notes: {
    table: "booking_notes",
    from: (r): Note => ({ id: s(r.id), bookingId: s(r.booking_id), text: s(r.body), by: s(r.author), at: s(r.created_at) }),
    to: (x) => ({ id: x.id, booking_id: x.bookingId, body: x.text, author: x.by }),
  },
  holds: {
    table: "hall_holds",
    from: (r): Hold => ({ id: `${s(r.hall_id)}_${s(r.hold_date)}`, hallId: s(r.hall_id), date: s(r.hold_date), state: r.state as Hold["state"], bookingId: s(r.booking_id) }),
    to: (x) => ({ hall_id: x.hallId, hold_date: x.date, state: x.state, booking_id: x.bookingId }),
  },
  clients: {
    table: "clients",
    from: (r): Client => ({ id: s(r.id), name: s(r.name), phone: s(r.phone), email: s(r.email), address: s(r.address), notes: s(r.notes), createdAt: s(r.created_at) }),
    to: (x) => ({ id: x.id, name: x.name, phone: x.phone, email: x.email, address: x.address, notes: x.notes }),
  },
  expenses: {
    table: "expenses",
    from: (r): Expense => ({
      id: s(r.id), bookingId: s(r.booking_id), title: s(r.title), category: s(r.category), amount: n(r.amount), date: s(r.spent_on), paidTo: s(r.paid_to),
      mode: s(r.mode) as Expense["mode"], description: s(r.description), status: (s(r.status) || "paid") as Expense["status"], by: s(r.recorded_by) || s(r.created_by), at: s(r.created_at),
    }),
    to: (x) => ({ id: x.id, booking_id: x.bookingId || null, title: x.title, category: x.category, amount: x.amount, spent_on: x.date, paid_to: x.paidTo, mode: x.mode, description: x.description, status: x.status, recorded_by: x.by }),
  },
  enquiries: {
    table: "enquiries",
    from: (r): Enquiry => ({ id: s(r.id), name: s(r.name), phone: s(r.phone), eventType: s(r.event_type), eventDate: s(r.event_date), guests: n(r.guests), area: s(r.area), needs: s(r.needs), status: r.status as Enquiry["status"], createdAt: s(r.created_at), source: s(r.source) || "website" }),
    to: (x) => ({ id: x.id, status: x.status }),
  },
  messages: {
    table: "messages",
    from: (r): Message => ({ id: s(r.id), bookingId: s(r.booking_id), vendorId: s(r.vendor_id), side: r.side as Message["side"], text: s(r.body), by: s(r.author), at: s(r.created_at), readAt: s(r.read_at) }),
    to: (x) => ({ id: x.id, booking_id: x.bookingId, vendor_id: x.vendorId || null, side: x.side, body: x.text, author: x.by }),
  },
  links: {
    table: "vendor_links",
    from: (r): VendorLink => ({ id: s(r.id), bookingId: s(r.booking_id), vendorId: s(r.vendor_id), token: s(r.token), reply: s(r.reply) as VendorLink["reply"], repliedAt: s(r.replied_at), repliedDates: Array.isArray(r.replied_dates) ? (r.replied_dates as string[]) : [], openedAt: s(r.opened_at) }),
    to: (x) => ({ id: x.id, booking_id: x.bookingId, vendor_id: x.vendorId, token: x.token }),
  },
};

/** Every column of a new enquiry the team adds by hand. */
export const newEnquiryRow = (e: Enquiry) => ({
  id: e.id,
  name: e.name.trim(),
  phone: e.phone.trim(),
  event_type: e.eventType,
  event_date: e.eventDate || null,
  guests: e.guests || 0,
  area: e.area,
  needs: e.needs,
  status: e.status,
  source: e.source || "other",
});

const fromSettingsRow = (r: Row | null): Settings =>
  r
    ? { name: s(r.name), phone: s(r.phone), email: s(r.email), address: s(r.address), terms: s(r.terms) || DEFAULT_SETTINGS.terms, cancel: s(r.cancellation) || DEFAULT_SETTINGS.cancel, packages: (r.packages as Settings["packages"]) || [] }
    : DEFAULT_SETTINGS;

/** Live adapter. Row-level security on every table means only team members' requests succeed. */
/**
 * In-page replacement for supabase-js's default cross-tab lock (which uses the Navigator Locks
 * API). A backgrounded/frozen mobile tab can hold that lock forever, hanging auth calls in every
 * other tab with no error. This still serialises calls within this one page (concurrent auth
 * calls racing each other can corrupt the client's internal state), it just never waits on
 * another tab or browsing context to release anything.
 */
function samePageLock() {
  let chain: Promise<unknown> = Promise.resolve();
  return <R,>(_name: string, _acquireTimeout: number, fn: () => Promise<R>): Promise<R> => {
    const run = chain.then(fn, fn);
    chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };
}

export class SupabaseRepository implements Repository {
  readonly mode = "live" as const;
  features = { vendorServices: false, levelPrices: false, chat: false };
  readonly client: SupabaseClient;

  constructor(url: string, anonKey: string) {
    this.client = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        detectSessionInUrl: true,
        // Implicit, not PKCE: invite and login-link emails are opened on the invitee's own
        // device, never the one that sent them. PKCE needs a secret kept in the sending
        // browser's storage, so it can never complete there — the link would silently fail
        // and strand them on the normal sign-in screen with no error. Implicit puts the
        // session tokens straight in the link, so it works across devices.
        flowType: "implicit",
        lock: samePageLock(),
      },
    });
  }

  async session(): Promise<SessionUser | null> {
    const { data } = await this.client.auth.getSession();
    return data.session?.user.email ? { email: data.session.user.email } : null;
  }
  onAuthChange(cb: (u: SessionUser | null) => void) {
    const { data } = this.client.auth.onAuthStateChange((_e, ses) => cb(ses?.user.email ? { email: ses.user.email } : null));
    return () => data.subscription.unsubscribe();
  }
  /** Login-only: never creates a new account, so this can't be used to sign up as a stranger. */
  async signIn(email: string) {
    const { error } = await this.client.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin, shouldCreateUser: false } });
    return error ? { error: error.message } : {};
  }
  /**
   * The only way a new account comes into being: an already signed-in team member adds the
   * email to the team list, then emails them a link that signs them in and lets them set a
   * password. There is no public sign-up screen. If the email is already on the list — most
   * often because they never finished signing in on their last link — this just resends it,
   * rather than failing with "already exists" and leaving them stuck with no way back in.
   */
  async inviteTeamMember(email: string, role: Role) {
    const clean = email.trim().toLowerCase();
    const { error: insertError } = await this.client.from("team_members").insert({ email: clean, role });
    const resent = insertError?.code === "23505";
    if (insertError && !resent) return { error: insertError.message };
    const { error } = await this.client.auth.signInWithOtp({ email: clean, options: { emailRedirectTo: location.origin, shouldCreateUser: true } });
    return error ? { error: error.message } : { resent };
  }
  async signInWithPassword(email: string, password: string) {
    const { error } = await this.client.auth.signInWithPassword({ email, password });
    return error ? { error: error.message } : {};
  }
  async changePassword(password: string) {
    const { error } = await this.client.auth.updateUser({ password });
    return error ? { error: error.message } : {};
  }
  async signOut() {
    await this.client.auth.signOut();
  }
  async isTeamMember() {
    const { data, error } = await this.client.rpc("is_team");
    return !error && data === true;
  }
  async currentMember(): Promise<TeamMember | null> {
    const { data: ses } = await this.client.auth.getSession();
    const email = ses.session?.user.email?.toLowerCase();
    if (!email) return null;
    const { data } = await this.client.from("team_members").select("email,name,role").eq("email", email).maybeSingle();
    return data ? { email: s(data.email), name: s(data.name), role: s(data.role) as Role } : null;
  }
  async listTeam(): Promise<TeamMember[]> {
    const { data, error } = await this.client.from("team_members").select("email,name,role").order("created_at");
    if (error) throw new Error(error.message);
    return (data || []).map((r) => ({ email: s(r.email), name: s(r.name), role: s(r.role) as Role }));
  }
  async updateMember(email: string, changes: Partial<Pick<TeamMember, "name" | "role">>) {
    const { data, error } = await this.client.from("team_members").update(changes).eq("email", email).select("email");
    if (error) return { error: friendly(error.message, error.code) };
    return data?.length ? {} : { error: "Only an owner can change team members." };
  }
  async removeMember(email: string) {
    const { data, error } = await this.client.from("team_members").delete().eq("email", email).select("email");
    if (error) return { error: friendly(error.message, error.code) };
    return data?.length ? {} : { error: "Only an owner can remove team members." };
  }
  async isAllowedEmail(email: string) {
    const { data, error } = await this.client.rpc("team_email_exists", { p_email: email });
    return !error && data === true;
  }

  /** Reads a whole table in pages. The fixed order matters: without it, pages can overlap or skip rows. */
  private async all(table: string): Promise<Row[]> {
    const out: Row[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await this.client.from(table).select("*").order(table === "hall_holds" ? "hall_id" : "id").order(table === "hall_holds" ? "hold_date" : "id").range(from, from + 999);
      if (error) throw new Error(`${table}: ${error.message}`);
      out.push(...(data as Row[]));
      if (data.length < 1000) return out;
    }
  }

  /** Tables this database has. Asking for (or listening to) a missing one would fail everything. */
  private collections() {
    return (Object.keys(TABLES) as Collection[]).filter((c) => this.features.chat || (c !== "messages" && c !== "links"));
  }

  async load(): Promise<DB> {
    const { data: srow, error } = await this.client.from("business_settings").select("*").eq("id", 1).maybeSingle();
    if (error) throw new Error(error.message);
    const has = async (table: string, column: string) => !(await this.client.from(table).select(column).limit(1)).error;
    const [vendorServices, levelPrices, messages, links] = await Promise.all([has("vendors", "services"), has("catalogue_items", "prices"), has("messages", "id"), has("vendor_links", "id")]);
    this.features = { vendorServices, levelPrices, chat: messages && links };
    const db = EMPTY_DB(fromSettingsRow(srow as Row | null));
    await Promise.all(
      this.collections().map(async (col) => {
        const t = TABLES[col];
        const rows = await this.all(t.table);
        const bag = db[col] as Record<string, unknown>;
        for (const r of rows) {
          const rec = t.from(r) as { id: string };
          bag[rec.id] = rec;
        }
      }),
    );
    return db;
  }

  subscribe(cb: (c: Change) => void) {
    const ch = this.client.channel("desk");
    for (const col of this.collections()) {
      const t = TABLES[col];
      ch.on("postgres_changes", { event: "*", schema: "public", table: t.table }, (p) => {
        if (p.eventType === "DELETE") {
          const rec = t.from(p.old as Row) as { id: string };
          cb({ col, id: rec.id, rec: null });
        } else {
          const rec = t.from(p.new as Row) as { id: string };
          cb({ col, id: rec.id, rec });
        }
      });
    }
    ch.on("postgres_changes", { event: "*", schema: "public", table: "business_settings" }, (p) => cb({ col: "settings", rec: fromSettingsRow(p.new as Row) }));
    // Phones pause pages in the background and live updates can be missed. On return (or after a
    // dropped connection) fetch what changed meanwhile, so chats are complete and a vendor's
    // answer is never overwritten by an old copy of the event.
    let since = Date.now();
    let joined = false;
    const catchUp = async () => {
      const from = new Date(since - 2 * 60_000).toISOString();
      const started = Date.now();
      const asks: [Collection, string][] = [["bookings", "updated_at"]];
      if (this.features.chat) asks.push(["messages", "created_at"], ["messages", "read_at"], ["links", "replied_at"], ["links", "opened_at"]);
      const got = await Promise.all(asks.map(async ([col, at]) => ({ col, ...(await this.client.from(TABLES[col].table).select("*").gte(at, from).limit(1000)) })));
      if (got.some((g) => g.error)) return; // offline: try again next time, from the same point
      since = started;
      for (const g of got)
        for (const r of g.data as Row[]) {
          const rec = TABLES[g.col].from(r) as { id: string };
          cb({ col: g.col, id: rec.id, rec });
        }
    };
    const onShow = () => (document.hidden ? void (since = Math.min(since, Date.now())) : void catchUp());
    document.addEventListener("visibilitychange", onShow);
    ch.subscribe((status) => {
      if (status !== "SUBSCRIBED") return;
      if (joined) void catchUp();
      joined = true;
    });
    return () => {
      document.removeEventListener("visibilitychange", onShow);
      this.client.removeChannel(ch);
    };
  }

  async put<C extends Collection>(col: C, rec: DB[C][string]) {
    const t = TABLES[col];
    const row = t.to(rec);
    // Never send a column this database does not have yet: the whole save would be refused.
    if (col === "vendors" && !this.features.vendorServices) delete row.services;
    if (col === "catalogue" && !this.features.levelPrices) delete row.prices;
    if (col === "holds") {
      // Never overwrite another booking's hold: insert, or update only our own row.
      const ins = await this.client.from(t.table).insert(row);
      if (!ins.error) return;
      if (ins.error.code !== "23505") throw new Error(friendly(ins.error.message, ins.error.code));
      const upd = await this.client.from(t.table).update(row).eq("hall_id", row.hall_id).eq("hold_date", row.hold_date).eq("booking_id", row.booking_id).select("hall_id");
      if (upd.error) throw new Error(friendly(upd.error.message, upd.error.code));
      if (!upd.data?.length) throw new Error("That hall is already held for that date.");
      return;
    }
    if (col === "messages") {
      // Ours are only ever added; theirs are only ever marked as read.
      const m = rec as Message;
      const { error } = m.side === "team" ? await this.client.from(t.table).insert(row) : await this.client.from(t.table).update({ read_at: m.readAt }).eq("id", m.id);
      if (error) throw new Error(friendly(error.message, error.code));
      return;
    }
    if (col === "links") {
      const { error } = await this.client.from(t.table).insert(row);
      if (error) throw new Error(error.code === "23505" ? "Someone else just made this vendor's link. Refresh the page and send it again." : friendly(error.message, error.code));
      return;
    }
    if (col === "enquiries") {
      // An update that row-level security skips returns no error, just no rows.
      const e = rec as Enquiry;
      const { data, error } = await this.client.from(t.table).update(row).eq("id", e.id).select("id");
      if (error) throw new Error(friendly(error.message, error.code));
      if (data?.length) return;
      // Not there yet: one the team typed in (a call, a WhatsApp or Instagram message). Insert it;
      // this never touches an existing row, and row-level security still decides who may add.
      const ins = await this.client.from(t.table).insert(newEnquiryRow(e));
      if (ins.error) throw new Error(ins.error.code === "42501" ? "Adding enquiries by hand isn't switched on in the database yet." : friendly(ins.error.message, ins.error.code));
      return;
    }
    const { error } = await this.client.from(t.table).upsert(row);
    if (error) throw new Error(friendly(error.message, error.code));
  }

  async remove(col: Collection, id: string) {
    const t = TABLES[col];
    let q = this.client.from(t.table).delete();
    if (col === "holds") {
      const i = id.lastIndexOf("_");
      q = q.eq("hall_id", id.slice(0, i)).eq("hold_date", id.slice(i + 1));
    } else q = q.eq("id", id);
    const { data, error } = await q.select();
    if (error) throw new Error(friendly(error.message, error.code));
    if (data?.length) return;
    // Nothing deleted: either it was already gone (fine) or row-level security refused it.
    let check = this.client.from(t.table).select("*", { count: "exact", head: true });
    if (col === "holds") {
      const i = id.lastIndexOf("_");
      check = check.eq("hall_id", id.slice(0, i)).eq("hold_date", id.slice(i + 1));
    } else check = check.eq("id", id);
    const { count } = await check;
    if (count) throw new Error("Your role can't delete this.");
  }

  async saveSettings(x: Settings) {
    const { error } = await this.client
      .from("business_settings")
      .upsert({ id: 1, name: x.name, phone: x.phone, email: x.email, address: x.address, terms: x.terms, cancellation: x.cancel, packages: x.packages });
    if (error) throw new Error(friendly(error.message, error.code));
  }
}

function friendly(msg: string, code?: string): string {
  if (code === "23505" && /hall_holds/.test(msg)) return "That hall is already held for that date.";
  if (code === "23505") return "That number is already in use. Try again.";
  if (code === "23503") return "This is still used by a booking or payment.";
  if (code === "42501") return "Your role doesn't allow this change. Ask an owner.";
  return msg;
}
