import type { PaymentMode, Settings, VendorStatus } from "./types";

export const SUGGEST_EVENTS = ["Wedding", "Engagement", "Reception", "Kids birthday", "Baby shower", "Naming ceremony", "Housewarming", "Anniversary", "Half saree function", "Upanayanam", "Corporate event"];
export const SUGGEST_FUNCS = ["Pelli kuthuru", "Haldi", "Mehendi", "Sangeet", "Muhurtham", "Reception", "Vratham", "Pooja", "Cake cutting"];
export const DEF_CATS = ["Hall", "Decoration", "Photo and video", "Catering", "Makeup", "Tent, sound and lights", "Entertainment", "Priest and rituals", "Transport", "Flowers", "Bakery", "Printing", "Coordination", "Other"];
export const UNITS = ["event", "day", "hour", "plate", "person", "piece"];
export const MODES: PaymentMode[] = ["UPI", "Cash", "Bank transfer", "Cheque"];

export type Tone = "ok" | "warn" | "bad" | "mute";
export const VENDOR_STATUS: Record<VendorStatus, { label: string; tone: Tone }> = {
  unassigned: { label: "Not assigned", tone: "bad" },
  asked: { label: "Asked", tone: "warn" },
  confirmed: { label: "Confirmed", tone: "ok" },
  advance: { label: "Advance paid", tone: "ok" },
  done: { label: "Delivered", tone: "ok" },
  self: { label: "We do it", tone: "ok" },
};

export const DEF_TERMS =
  "1. The services, quantities and amounts in this agreement are the full scope. Any change is agreed in writing (WhatsApp accepted) and priced before it is applied.\n2. Payments follow the schedule above. A receipt is given for every payment.\n3. The date, hall and vendors are reserved only after the first payment.\n4. Items not listed are not included.\n5. If a listed vendor cannot serve, we replace them at no extra cost.\n6. Permissions needed from the venue or local authorities are the customer's unless listed.\n7. Damage to the venue or vendor property caused by guests is charged at actual cost.";

export const DEF_CANCEL =
  "More than 30 days before the event: full refund less 10% of the advance.\n15 to 30 days before: 70% of the advance refunded.\n7 to 14 days before: 40% of the advance refunded.\nLess than 7 days before: advance not refunded; one free date change within 60 days, subject to availability.\nCancellation by us: everything paid is refunded in full.";

export const DEFAULT_SETTINGS: Settings = {
  name: "Subhakaryam Events",
  phone: "",
  email: "",
  address: "",
  terms: DEF_TERMS,
  cancel: DEF_CANCEL,
  packages: [],
};
