import { DEFAULT_SETTINGS } from "../domain/constants";
import { addDays, today } from "../domain/format";
import { newTrackToken } from "../domain/planning";
import type { Booking, Collection, DB, LineItem, Settings } from "../domain/types";
import { EMPTY_DB, type Change, type Repository } from "./repository";

const KEY = "ne-desk-v1";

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
    h1: { id: "h1", name: "Sample Kalyana Mandapam A", area: "Sample area North", capacity: 800, ac: "AC", contact: "Manager", phone: "", rent: "", notes: "Sample" },
    h2: { id: "h2", name: "Sample Convention Hall B", area: "Sample area South", capacity: 1200, ac: "AC", contact: "", phone: "", rent: "", notes: "Sample" },
    h3: { id: "h3", name: "Sample Function Hall C", area: "Sample area East", capacity: 300, ac: "Non-AC", contact: "", phone: "", rent: "", notes: "Sample" },
  };
  const v = (id: string, name: string, cat: string, rate: number, unit: string, score: number, backup = false) => ({ id, name, cat, phone: "", area: "", rate, unit, score, backup, notes: "" });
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
  };
  const it = (cat: string, name: string, qty: number, rate: number, vendorId: string, cost: number, vstatus: LineItem["vstatus"], fn = "Whole event"): LineItem => ({ cat, name, desc: "", qty, rate, vendorId, cost, vstatus, fn });
  const base = { extraTerms: "", trackClosed: false, eventDone: false, runsheet: [], owner: "Demo", createdAt: new Date().toISOString() };
  const b1: Booking = {
    ...base, id: "b1", code: "NE-DEMO-001", status: "active", type: "Wedding", date: iso(77), guests: 600, hallId: "h1", venue: "",
    customer: { name: "Ravi family (sample)", phone: "" },
    functions: [{ name: "Haldi", date: iso(76), time: "10:00" }, { name: "Muhurtham", date: iso(77), time: "06:30" }, { name: "Reception", date: iso(77), time: "19:00" }],
    items: [
      it("Decoration", "Stage and mandapam decoration", 1, 60000, "v1", 45000, "confirmed", "Muhurtham"),
      it("Photo and video", "Photography and video", 2, 15000, "v2", 24000, "confirmed"),
      it("Catering", "Veg meals", 600, 250, "v3", 120000, "confirmed", "Reception"),
      it("Tent, sound and lights", "Tent, sound and lights", 1, 30000, "v6", 25000, "confirmed"),
      it("Makeup", "Bridal makeup", 1, 12000, "", 0, "unassigned", "Muhurtham"),
    ],
    discount: 5000,
    schedule: [{ label: "Advance", amount: 70500, due: iso(-4) }, { label: "Second instalment", amount: 110000, due: iso(60) }, { label: "Balance", amount: 96500, due: iso(75) }],
    agreement: { sentAt: new Date(Date.now() - 6 * 864e5).toISOString(), signedAt: iso(-4), version: 1, sentTotal: 277000 },
    trackToken: newTrackToken(), tasks: [],
  };
  const b2: Booking = {
    ...base, id: "b2", code: "NE-DEMO-002", status: "active", type: "Kids birthday", date: iso(21), guests: 40, hallId: "", venue: "Customer's home",
    customer: { name: "Lakshmi garu (sample)", phone: "" }, functions: [],
    items: [it("Decoration", "Theme decoration", 1, 8000, "", 0, "unassigned"), it("Photo and video", "Photography", 1, 6000, "", 0, "unassigned")],
    discount: 0, schedule: [{ label: "Advance", amount: 7000, due: iso(2) }, { label: "Balance", amount: 7000, due: iso(19) }],
    agreement: {}, trackToken: newTrackToken(), tasks: [],
  };
  db.bookings = { b1, b2 };
  db.payments = { p1: { id: "p1", bookingId: "b1", amount: 70500, date: iso(-4), mode: "UPI", ref: "", note: "Advance", receiptNo: "R-NE-DEMO-001-1", by: "Demo", at: new Date().toISOString() } };
  db.vpayments = { vp1: { id: "vp1", bookingId: "b1", vendorId: "v1", amount: 15000, date: iso(-3), mode: "UPI", ref: "", by: "Demo", at: new Date().toISOString() } };
  db.holds = { [`h1_${iso(77)}`]: { id: `h1_${iso(77)}`, hallId: "h1", date: iso(77), state: "booked", bookingId: "b1" } };
  db.enquiries = {
    e1: { id: "e1", name: "Suresh (sample)", phone: "9800000000", eventType: "Housewarmings", eventDate: iso(40), guests: 150, area: "Sample area North", needs: "Pooja decoration, photographer", status: "new", createdAt: new Date().toISOString() },
  };
  return db;
}

function read(): DB | null {
  try {
    const s = localStorage.getItem(KEY);
    return s ? (JSON.parse(s) as DB) : null;
  } catch {
    return null;
  }
}

/** Demo adapter: a full working desk whose data lives only in this browser. */
export class LocalRepository implements Repository {
  readonly mode = "demo" as const;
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
  async signOut() {
    location.reload();
  }
  async isTeamMember() {
    return true;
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
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    location.reload();
  }
}
