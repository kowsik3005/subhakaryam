import { DEFAULT_SETTINGS } from "../domain/constants";
import { addDays, today } from "../domain/format";
import { newTrackToken } from "../domain/planning";
import type { Booking, Collection, DB, Expense, LineItem, Role, Settings, TeamMember } from "../domain/types";
import { EMPTY_DB, type Change, type Repository } from "./repository";

const KEY = "ne-desk-v3";

function seed(): DB {
  const db = EMPTY_DB({
    ...DEFAULT_SETTINGS,
    phone: "+91 00000 00000",
    address: "Kavali, SPSR Nellore district, Andhra Pradesh 524201",
    packages: [
      { name: "Complete wedding", items: ["c1", "c3", "c4", "c5", "c6", "c8"] },
      { name: "Birthday party", items: ["c2", "c3", "c7"] },
      { name: "Housewarming", items: ["c2", "c3", "c6"] },
    ],
  });
  const iso = (d: number) => addDays(today(), d);
  db.halls = {
    h1: { id: "h1", name: "Sample Kalyana Mandapam A", area: "Sample area North", capacity: 800, ac: "AC", contact: "Manager", phone: "", rent: "150000", notes: "Sample" },
    h2: { id: "h2", name: "Sample Convention Hall B", area: "Sample area South", capacity: 1200, ac: "AC", contact: "", phone: "", rent: "250000", notes: "Sample" },
    h3: { id: "h3", name: "Sample Function Hall C", area: "Sample area East", capacity: 300, ac: "Non-AC", contact: "", phone: "", rent: "60000", notes: "Sample" },
  };
  const v = (id: string, name: string, cat: string, rate: number, unit: string, score: number, backup = false) => ({ id, name, cat, phone: "", area: "", rate, unit, score, backup, notes: "", contact: "", address: "", payDetails: "" });
  db.clients = {
    cl1: { id: "cl1", name: "Ravi family (sample)", phone: "9800000001", email: "", address: "Gandhi Nagar", notes: "", createdAt: new Date().toISOString() },
    cl2: { id: "cl2", name: "Priya garu (sample)", phone: "9800000002", email: "", address: "Musunur", notes: "", createdAt: new Date().toISOString() },
  };
  db.vendors = {
    v1: v("v1", "Decorator A (sample)", "Decoration", 45000, "event", 82),
    v2: v("v2", "Photographer A (sample)", "Photo and video", 12000, "day", 78),
    v3: v("v3", "Caterer A (sample)", "Catering", 200, "plate", 75),
    v4: v("v4", "Beautician A (sample)", "Makeup", 9000, "person", 80),
    v5: v("v5", "Beautician B (sample)", "Makeup", 7500, "person", 71, true),
    v6: v("v6", "Tent house A (sample)", "Tent, sound and lights", 25000, "event", 74),
  };
  const c = (id: string, name: string, cat: string, rate: number) => ({ id, name, cat, rate });
  db.catalogue = {
    c1: c("c1", "Stage and mandapam decoration", "Decoration", 60000),
    c2: c("c2", "Theme decoration", "Decoration", 8000),
    c3: c("c3", "Photography and video", "Photo and video", 15000),
    c4: c("c4", "Veg meals (per plate)", "Catering", 250),
    c5: c("c5", "Bridal makeup", "Makeup", 12000),
    c6: c("c6", "Tent, sound and lights", "Tent, sound and lights", 30000),
    c7: c("c7", "Anchor and games", "Entertainment", 4000),
    c8: c("c8", "Coordination fee", "Coordination", 10000),
    c9: c("c9", "Mehendi artist (per person)", "Mehendi", 500),
    c10: c("c10", "Haldi decoration", "Decoration", 12000),
  };
  const it = (cat: string, name: string, qty: number, rate: number, vendorId: string, cost: number, vstatus: LineItem["vstatus"], fn = "Whole event"): LineItem => ({ cat, name, desc: "", qty, rate, vendorId, cost, vstatus, fn });
  const hall = (hallId: string, name: string, rate: number, cost: number, vstatus: LineItem["vstatus"], fn: string): LineItem => ({ cat: "Hall", name: `Hall: ${name}`, desc: "", qty: 1, rate, vendorId: "", hallId, cost, vstatus, fn });
  const base = { extraTerms: "", trackClosed: false, eventDone: false, runsheet: [], owner: "Demo", createdAt: new Date().toISOString(), title: "", draft: false, startTime: "", endTime: "", address: "", internalNotes: "" };
  // A full wedding: three functions, the Muhurtham and Reception in one booked hall.
  const b1: Booking = {
    ...base, id: "b1", clientId: "cl1", code: "NE-DEMO-001", status: "active", type: "Wedding", date: iso(77), guests: 600, hallId: "h1", venue: "Bride's home, Gandhi Nagar",
    customer: { name: "Ravi family (sample)", phone: "" },
    functions: [{ name: "Haldi", date: iso(76), time: "10:00", guests: 60 }, { name: "Muhurtham", date: iso(77), time: "06:30", guests: 600 }, { name: "Reception", date: iso(77), time: "19:00", guests: 600 }],
    items: [
      it("Decoration", "Haldi decoration", 1, 12000, "v1", 8000, "confirmed", "Haldi"),
      hall("h1", "Sample Kalyana Mandapam A", 150000, 120000, "confirmed", "Muhurtham"),
      it("Decoration", "Stage and mandapam decoration", 1, 60000, "v1", 45000, "confirmed", "Muhurtham"),
      it("Makeup", "Bridal makeup", 1, 12000, "", 0, "unassigned", "Muhurtham"),
      it("Catering", "Veg meals", 600, 250, "v3", 120000, "confirmed", "Reception"),
      it("Photo and video", "Photography and video", 2, 15000, "v2", 24000, "confirmed"),
      it("Tent, sound and lights", "Tent, sound and lights", 1, 30000, "v6", 25000, "confirmed"),
    ],
    discount: 5000,
    schedule: [{ label: "Advance", amount: 130000, due: iso(-4) }, { label: "Second instalment", amount: 170000, due: iso(60) }, { label: "Balance", amount: 139000, due: iso(75) }],
    agreement: { sentAt: new Date(Date.now() - 6 * 864e5).toISOString(), signedAt: iso(-4), version: 1, sentTotal: 439000 },
    trackToken: newTrackToken(), tasks: [],
  };
  // A custom event: only Haldi, Mehendi (10 people) and Reception, each with its own services.
  const b2: Booking = {
    ...base, id: "b2", clientId: "cl2", code: "NE-DEMO-002", status: "active", type: "Pre-wedding functions", date: iso(30), guests: 150, hallId: "h3", venue: "Customer's home, Musunur",
    customer: { name: "Priya garu (sample)", phone: "" },
    functions: [{ name: "Haldi", date: iso(28), time: "09:00", guests: 40 }, { name: "Mehendi", date: iso(29), time: "16:00", guests: 10 }, { name: "Reception", date: iso(30), time: "19:00", guests: 150 }],
    items: [
      it("Decoration", "Haldi decoration (yellow and marigold)", 1, 12000, "", 0, "unassigned", "Haldi"),
      it("Mehendi", "Mehendi artist (per person)", 10, 500, "", 0, "unassigned", "Mehendi"),
      it("Catering", "Snacks and drinks (per person)", 10, 150, "self", 0, "self", "Mehendi"),
      it("Entertainment", "Music speaker", 1, 1500, "self", 0, "self", "Mehendi"),
      hall("h3", "Sample Function Hall C", 60000, 50000, "asked", "Reception"),
      it("Decoration", "Reception stage decoration", 1, 35000, "", 0, "unassigned", "Reception"),
      it("Coordination", "Coordination fee", 1, 5000, "self", 0, "self"),
    ],
    discount: 0, schedule: [], agreement: {}, trackToken: newTrackToken(), tasks: [],
  };
  db.bookings = { b1, b2 };
  db.payments = { p1: { id: "p1", bookingId: "b1", amount: 130000, date: iso(-4), mode: "UPI", kind: "advance", ref: "", note: "Advance", receiptNo: "R-NE-DEMO-001-1", by: "Demo", at: new Date().toISOString() } };
  db.vpayments = {
    vp1: { id: "vp1", bookingId: "b1", vendorId: "v1", amount: 15000, date: iso(-3), mode: "UPI", kind: "advance", ref: "", note: "Advance", by: "Demo", at: new Date().toISOString() },
    vp2: { id: "vp2", bookingId: "b1", vendorId: "", hallId: "h1", amount: 50000, date: iso(-3), mode: "Bank transfer", kind: "advance", ref: "", note: "Advance", by: "Demo", at: new Date().toISOString() },
  };
  const ex = (id: string, bookingId: string, title: string, category: string, amount: number, date: string, status: Expense["status"]): Expense => ({ id, bookingId, title, category, amount, date, paidTo: "", mode: "Cash", description: "", status, by: "Demo", at: new Date().toISOString() });
  db.expenses = {
    x1: ex("x1", "b1", "Van to carry decoration material", "Transportation", 3000, iso(-2), "paid"),
    x2: ex("x2", "b1", "Extra helpers on the day", "Labour", 2000, iso(77), "estimate"),
    x3: ex("x3", "", "Office rent (sample)", "Rent", 8000, iso(-1), "paid"),
  };
  db.holds = {
    [`h1_${iso(77)}`]: { id: `h1_${iso(77)}`, hallId: "h1", date: iso(77), state: "booked", bookingId: "b1" },
    [`h3_${iso(30)}`]: { id: `h3_${iso(30)}`, hallId: "h3", date: iso(30), state: "held", bookingId: "b2" },
  };
  db.enquiries = {
    e1: { id: "e1", name: "Suresh (sample)", phone: "9800000000", eventType: "Housewarmings", eventDate: iso(40), guests: 150, area: "Sample area North", needs: "Pooja decoration, photographer", status: "new", createdAt: new Date().toISOString() },
  };
  const at = (min: number) => new Date(Date.now() - min * 60_000).toISOString();
  db.messages = {
    m1: { id: "m1", bookingId: "b1", vendorId: "", side: "guest", text: "Can we add a flower swing for Haldi?", by: "", at: at(95), readAt: at(90) },
    m2: { id: "m2", bookingId: "b1", vendorId: "", side: "team", text: "Yes, we can. We will send two designs this evening.", by: "Demo", at: at(88), readAt: at(80) },
    m3: { id: "m3", bookingId: "b1", vendorId: "", side: "guest", text: "Thank you. Please keep it yellow and white.", by: "", at: at(12), readAt: "" },
    m4: { id: "m4", bookingId: "b1", vendorId: "v3", side: "guest", text: "Is the plate count 600 final?", by: "", at: at(40), readAt: "" },
  };
  const dates = [iso(76), iso(77)];
  db.links = {
    l1: { id: "l1", bookingId: "b1", vendorId: "v1", token: newTrackToken(), reply: "yes", repliedAt: at(3000), repliedDates: dates, openedAt: at(3100) },
    l2: { id: "l2", bookingId: "b1", vendorId: "v3", token: newTrackToken(), reply: "", repliedAt: "", repliedDates: [], openedAt: at(45) },
    l3: { id: "l3", bookingId: "b1", vendorId: "v6", token: newTrackToken(), reply: "no", repliedAt: at(200), repliedDates: dates, openedAt: at(210) },
  };
  return db;
}

function read(): DB | null {
  try {
    const s = localStorage.getItem(KEY);
    // Data saved before a collection existed gets an empty one.
    return s ? { ...EMPTY_DB(DEFAULT_SETTINGS), ...(JSON.parse(s) as DB) } : null;
  } catch {
    return null;
  }
}

/** Demo adapter: a full working desk whose data lives only in this browser. */
/** Demo only: try the app as another role with localStorage "ne-demo-role" = manager | staff | viewer. */
function demoRole(): Role {
  try {
    const r = localStorage.getItem("ne-demo-role");
    if (r === "manager" || r === "staff" || r === "viewer") return r;
  } catch {
    /* ignore */
  }
  return "owner";
}

export class LocalRepository implements Repository {
  readonly mode = "demo" as const;
  readonly features = { vendorServices: true, levelPrices: true, chat: true };
  private db: DB = read() || seed();

  private save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.db));
    } catch {
      /* storage full or blocked: keep working in memory */
    }
  }
  async session() {
    return { email: "demo@local" };
  }
  onAuthChange() {
    return () => {};
  }
  async signIn() {
    return {};
  }
  async signInWithPassword() {
    return {};
  }
  async changePassword() {
    return {};
  }
  async signOut() {
    location.reload();
  }
  async isTeamMember() {
    return true;
  }
  async isAllowedEmail() {
    return true;
  }
  async inviteTeamMember(email: string, role: Role) {
    if (this.team.some((m) => m.email === email)) return { resent: true };
    this.team = [...this.team, { email, name: email.split("@")[0], role }];
    return {};
  }
  private team: TeamMember[] = [
    { email: "demo@local", name: "Demo user", role: demoRole() },
    { email: "partner@local", name: "Sample co-founder", role: "owner" },
    { email: "manager@local", name: "Sample manager", role: "manager" },
  ];
  async currentMember() {
    return this.team[0];
  }
  async listTeam() {
    return [...this.team];
  }
  async updateMember(email: string, changes: { name?: string; role?: Role }) {
    this.team = this.team.map((m) => (m.email === email ? { ...m, ...changes } : m));
    return {};
  }
  async removeMember(email: string) {
    this.team = this.team.filter((m) => m.email !== email);
    return {};
  }
  async load() {
    this.save();
    return structuredClone(this.db);
  }
  subscribe(cb: (c: Change) => void) {
    // Keeps two demo tabs in step.
    const on = (e: StorageEvent) => {
      if (e.key !== KEY || !e.newValue) return;
      const next = JSON.parse(e.newValue) as DB;
      this.db = next;
      cb({ col: "settings", rec: next.settings });
      for (const col of Object.keys(next) as (keyof DB)[]) {
        if (col === "settings") continue;
        for (const [id, rec] of Object.entries(next[col])) cb({ col, id, rec });
      }
    };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }
  async put<C extends Collection>(col: C, rec: DB[C][string]) {
    (this.db[col] as Record<string, unknown>)[(rec as { id: string }).id] = structuredClone(rec);
    this.save();
  }
  async remove(col: Collection, id: string) {
    delete (this.db[col] as Record<string, unknown>)[id];
    this.save();
  }
  async saveSettings(s: Settings) {
    this.db.settings = structuredClone(s);
    this.save();
  }
  reset() {
    try {
      // Never lose data to a reset: keep the old copy under its own key first.
      const old = localStorage.getItem(KEY);
      if (old) localStorage.setItem(`${KEY}-before-reset-${new Date().toISOString().slice(0, 19)}`, old);
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    location.reload();
  }
}
