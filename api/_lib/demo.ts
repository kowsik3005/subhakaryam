import type { TrackingView } from "../../src/domain/types.js";

const iso = (d: number) => {
  const x = new Date();
  x.setDate(x.getDate() + d);
  return x.toISOString().slice(0, 10);
};

/** Sample event served for the token "demo" so the tracking page can be previewed before go-live. */
export function demoTracking(): TrackingView {
  return {
    status: "ok",
    business: { name: process.env.VITE_BUSINESS_NAME || "Subhakaryam Events", phone: process.env.VITE_WHATSAPP || "910000000000", address: "Kavali" },
    code: "SK-DEMO-001",
    type: "Wedding",
    date: iso(45),
    guests: 600,
    customer: "Ravi family",
    venue: { name: "Sample Kalyana Mandapam A", area: "Sample area North" },
    functions: [
      { name: "Haldi", date: iso(44), time: "10:00" },
      { name: "Muhurtham", date: iso(45), time: "06:30" },
      { name: "Reception", date: iso(45), time: "19:00" },
    ],
    items: [
      { fn: "Muhurtham", name: "Stage and mandapam decoration", desc: "Marigold and jasmine, gold drapes", qty: 1, rate: 60000, cat: "Decoration", vendor: "Decorator A", vstatus: "confirmed" },
      { fn: "Whole event", name: "Photography and video", desc: "Two days, edited album", qty: 2, rate: 15000, cat: "Photo and video", vendor: "Photographer A", vstatus: "confirmed" },
      { fn: "Reception", name: "Veg meals", desc: "", qty: 600, rate: 250, cat: "Catering", vendor: "Caterer A", vstatus: "advance" },
      { fn: "Muhurtham", name: "Bridal makeup", desc: "", qty: 1, rate: 12000, cat: "Makeup", vendor: null, vstatus: "asked" },
    ],
    discount: 5000,
    schedule: [
      { label: "Advance", amount: 70000, due: iso(-10) },
      { label: "Second instalment", amount: 110000, due: iso(24) },
      { label: "Balance", amount: 67000, due: iso(43) },
    ],
    payments: [{ date: iso(-10), amount: 70000, mode: "UPI", receiptNo: "R-SK-DEMO-001-1" }],
    agreement: { sentAt: iso(-12), signedAt: iso(-10) },
    tasks: [
      { title: "Hall booked and confirmed in writing", due: iso(-5), done: true },
      { title: "Decoration design approved", due: iso(15), done: false },
      { title: "Menu and plate count final", due: iso(31), done: false },
      { title: "Guest count confirmed", due: iso(31), done: false },
    ],
    runsheet: [],
    eventDone: false,
  };
}
