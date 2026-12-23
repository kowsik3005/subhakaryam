import type { TrackingView } from "../../src/domain/types.js";

const iso = (d: number) => {
  const x = new Date();
  x.setDate(x.getDate() + d);
  return x.toISOString().slice(0, 10);
};

const ago = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();

/** Sample event served for the token "demo" so the tracking page can be previewed before go-live. */
export function demoTracking(): TrackingView {
  return {
    status: "ok",
    business: { name: process.env.VITE_BUSINESS_NAME || "Nandan Events", phone: process.env.VITE_WHATSAPP || "916301727020", address: "Kavali" },
    code: "NE-DEMO-001",
    type: "Wedding functions",
    date: iso(45),
    guests: 600,
    customer: "Ravi family",
    venue: { name: "Sample Kalyana Mandapam A", area: "Sample area North" },
    functions: [
      { name: "Haldi", date: iso(43), time: "09:00", guests: 40 },
      { name: "Mehendi", date: iso(44), time: "16:00", guests: 10 },
      { name: "Reception", date: iso(45), time: "19:00", guests: 600 },
    ],
    items: [
      { fn: "Haldi", name: "Haldi decoration", desc: "Yellow drapes, marigold strings, floor seating", qty: 1, rate: 12000, cat: "Decoration", vendor: "Decorator A", vstatus: "confirmed" },
      { fn: "Mehendi", name: "Mehendi artist (per person)", desc: "Bridal design for the bride, simple designs for 9 guests", qty: 10, rate: 500, cat: "Mehendi", vendor: "Mehendi artist A", vstatus: "confirmed" },
      { fn: "Mehendi", name: "Snacks and drinks", desc: "", qty: 10, rate: 150, cat: "Catering", vendor: null, vstatus: "self" },
      { fn: "Reception", name: "Hall", desc: "AC hall with dining", qty: 1, rate: 150000, cat: "Hall", vendor: "Sample Kalyana Mandapam A", vstatus: "confirmed" },
      { fn: "Reception", name: "Stage decoration", desc: "Marigold and jasmine, gold drapes", qty: 1, rate: 60000, cat: "Decoration", vendor: "Decorator A", vstatus: "confirmed" },
      { fn: "Reception", name: "Veg meals", desc: "", qty: 600, rate: 250, cat: "Catering", vendor: "Caterer A", vstatus: "advance" },
      { fn: "Whole event", name: "Photography and video", desc: "All three functions, edited album", qty: 1, rate: 30000, cat: "Photo and video", vendor: null, vstatus: "asked" },
    ],
    discount: 5000,
    schedule: [
      { label: "Advance", amount: 130000, due: iso(-10) },
      { label: "Second instalment", amount: 150000, due: iso(24) },
      { label: "Balance", amount: 123500, due: iso(42) },
    ],
    payments: [{ date: iso(-10), amount: 130000, mode: "UPI", receiptNo: "R-NE-DEMO-001-1" }],
    agreement: { sentAt: iso(-12), signedAt: iso(-10) },
    tasks: [
      { title: "Hall booked and confirmed in writing", due: iso(-5), done: true },
      { title: "Decoration design approved", due: iso(15), done: false },
      { title: "Menu and plate count final", due: iso(31), done: false },
      { title: "Guest count confirmed", due: iso(31), done: false },
    ],
    runsheet: [],
    eventDone: false,
    updates: [
      { kind: "ready", at: ago(0), who: "Decorator A", fn: "Haldi", name: "Haldi decoration" },
      { kind: "ready", at: ago(1), who: "Mehendi artist A", fn: "Mehendi", name: "Mehendi artist (per person)" },
      { kind: "task", at: ago(5), name: "Hall booked and confirmed in writing" },
      { kind: "payment", at: ago(10), amount: 130000 },
      { kind: "signed", at: ago(10) },
      { kind: "agreed", at: ago(12) },
      { kind: "booked", at: ago(14) },
    ],
  };
}
