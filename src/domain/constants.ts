import type { ExpenseStatus, PaymentKind, PaymentMode, Role, Settings, TaskPriority, VendorStatus } from "./types";

export const SUGGEST_EVENTS = ["Wedding", "Engagement", "Reception", "Birthday party", "Baby shower", "Naming ceremony", "Corporate event", "Private party", "Housewarming", "Anniversary", "Half saree function", "Upanayanam"];
export const SUGGEST_FUNCS = ["Pelli kuthuru", "Haldi", "Mehendi", "Sangeet", "Muhurtham", "Reception", "Vratham", "Pooja", "Cake cutting"];
export const DEF_CATS = ["Hall", "Decoration", "Photo and video", "Catering", "Makeup", "Tent, sound and lights", "Entertainment", "Priest and rituals", "Transport", "Flowers", "Bakery", "Printing", "Return gifts", "Coordination", "Other"];
export const UNITS = ["event", "day", "hour", "plate", "person", "piece"];
export const MODES: PaymentMode[] = ["UPI", "Cash", "Bank transfer", "Cheque", "Other"];

export const PAYMENT_KINDS: { value: PaymentKind; label: string }[] = [
  { value: "advance", label: "Advance" },
  { value: "part", label: "Part payment" },
  { value: "final", label: "Final payment" },
  { value: "refund", label: "Refund" },
];
export const KIND_LABEL: Record<PaymentKind, string> = { advance: "Advance", part: "Part payment", final: "Final payment", refund: "Refund" };

export const EXPENSE_CATEGORIES = ["Transportation", "Fuel", "Food", "Accommodation", "Decoration materials", "Labour", "Equipment rental", "Printing", "Miscellaneous", "Other"];
/** Extra categories that make sense only for general (non-event) business spending. */
export const OVERHEAD_CATEGORIES = ["Rent", "Salaries", "Marketing", "Phone and internet", "Office supplies"];
export const EXPENSE_STATUS: Record<ExpenseStatus, { label: string; hint: string }> = {
  paid: { label: "Paid", hint: "Money has already gone out" },
  unpaid: { label: "To pay", hint: "A real bill we still have to pay" },
  estimate: { label: "Estimate", hint: "Planned cost, not spent yet" },
};

export const VENDOR_CATEGORIES = ["Decoration", "Photography", "Videography", "Catering", "Sound and lighting", "Tent and stage", "Transportation", "Makeup", "Flowers", "Printing", "Furniture", "Other"];

export const ROLE_INFO: Record<Role, { label: string; hint: string }> = {
  owner: { label: "Owner / co-founder", hint: "Everything, including the team" },
  manager: { label: "Manager", hint: "Events and money, not the team" },
  staff: { label: "Staff", hint: "Events, tasks, vendors — no money records" },
  viewer: { label: "Viewer", hint: "Can look at everything, change nothing" },
};

export const PRIORITY_LABEL: Record<TaskPriority, string> = { high: "High", normal: "Normal", low: "Low" };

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
  name: "Nandan Events",
  phone: "",
  email: "",
  address: "",
  terms: DEF_TERMS,
  cancel: DEF_CANCEL,
  packages: [],
};
