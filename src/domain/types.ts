/**
 * Core domain model. A Booking is the aggregate root: its line items, payment
 * schedule, programme, checklist and day plan live inside it and change together.
 * Money that actually moved (payments, vendor payments) and hall holds are
 * separate records so they can be audited and constrained independently.
 */

export type ID = string;
/** ISO calendar date, YYYY-MM-DD, in the business's local time. */
export type ISODate = string;

export type BookingStatus = "active" | "finished" | "cancelled";
export type VendorStatus = "unassigned" | "asked" | "confirmed" | "advance" | "done" | "self";
export type PaymentMode = "UPI" | "Cash" | "Bank transfer" | "Cheque" | "Other";
/** What a money movement was for. A refund moves money back the other way. */
export type PaymentKind = "advance" | "part" | "final" | "refund";
/** "estimate" is a planned cost; "unpaid" is a real bill not yet paid; "paid" is money that left. */
export type ExpenseStatus = "paid" | "unpaid" | "estimate";
export type Role = "owner" | "manager" | "staff" | "viewer";
export type TaskPriority = "low" | "normal" | "high";
export type HoldState = "held" | "booked";

/** A person or family we do events for. One client can have many events. */
export interface Client {
  id: ID;
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  createdAt: string;
}

export interface Customer {
  name: string;
  phone: string;
  address?: string;
}

/** One part of an event (Haldi, Mehendi, Reception…). Services are attached to functions by name. */
export interface EventFunction {
  name: string;
  date: ISODate | "";
  time: string;
  /** Guests for this function; 0 means "same as the event". */
  guests?: number;
}

export interface LineItem {
  cat: string;
  name: string;
  desc: string;
  qty: number;
  /** Price per unit charged to the customer. */
  rate: number;
  /** "Whole event" or the name of one function. */
  fn: string;
  /** Vendor id, "self" when we do it ourselves, or "" when unassigned. Empty for hall lines. */
  vendorId: string;
  /** For category "Hall": the hall booked for this function. Choosing it books the hall's calendar. */
  hallId?: string;
  /** Total we pay the vendor for this line. */
  cost: number;
  vstatus: VendorStatus;
  /** When they must be at the place, HH:MM. Older records have none: the function's time is used. */
  arrive?: string;
  /** Our own person looking after this service. */
  lead?: string;
  /** When we promised to pay the vendor or hall. Without it, the event date is used. */
  payBy?: ISODate | "";
  /** "vendorId|date" of same-day clashes someone has checked and accepted. */
  clashOk?: string[];
  /** Which catalogue service this is, and the level chosen in the quote. Typed-in services have neither. */
  svc?: string;
  level?: "normal" | "standard" | "luxury";
  /** Extra charged for customising. Already inside `rate`; kept so a level change does not lose it. */
  extra?: number;
  /** Quantity follows the guest count until someone types their own. */
  autoQty?: boolean;
}

export interface Instalment {
  label: string;
  amount: number;
  due: ISODate | "";
}

export interface Agreement {
  sentAt?: string;
  signedAt?: ISODate;
  sentTotal?: number;
  /** When the approximate quote was last given to the client, and for how much. */
  quotedAt?: string;
  quotedTotal?: number;
  version?: number;
}

export interface Task {
  title: string;
  due: ISODate | "";
  done: boolean;
  /** Shown on the customer's tracking page. */
  customer: boolean;
  doneBy?: string;
  assignee?: string;
  priority?: TaskPriority;
  notes?: string;
}

export interface RunRow {
  time: string;
  what: string;
  who: string;
}

export interface Booking {
  id: ID;
  code: string;
  status: BookingStatus;
  type: string;
  /** Optional display name, e.g. "Rahul's 5th birthday". Falls back to client name + type. */
  title: string;
  /** Saved before every detail is known; kept out of business totals until confirmed. */
  draft: boolean;
  clientId: ID | "";
  date: ISODate | "";
  startTime: string;
  endTime: string;
  guests: number;
  hallId: ID | "";
  /** Full address of the venue or the customer's place. */
  address: string;
  internalNotes: string;
  venue: string;
  customer: Customer;
  functions: EventFunction[];
  items: LineItem[];
  discount: number;
  schedule: Instalment[];
  agreement: Agreement;
  extraTerms: string;
  trackToken: string;
  trackClosed: boolean;
  eventDone: boolean;
  tasks: Task[];
  runsheet: RunRow[];
  owner: string;
  createdAt: string;
  finishedAt?: string;
}

export interface Payment {
  id: ID;
  bookingId: ID;
  amount: number;
  date: ISODate;
  mode: PaymentMode;
  kind: PaymentKind;
  ref: string;
  note: string;
  receiptNo: string;
  by: string;
  at: string;
}

export interface VendorPayment {
  id: ID;
  bookingId: ID;
  /** Exactly one of vendorId / hallId is set. */
  vendorId: ID;
  hallId?: ID;
  amount: number;
  date: ISODate;
  mode: PaymentMode;
  kind: PaymentKind;
  ref: string;
  /** e.g. "Advance", "Final" — same idea as a customer payment's "Towards" label. */
  note: string;
  by: string;
  at: string;
}

/**
 * Money spent that is not a vendor/hall bill: transport, fuel, food, labour, materials.
 * Vendor and hall bills live on the event's services and are paid via vendor payments,
 * so they are never also recorded here — that keeps every rupee counted once.
 * bookingId "" is a general business expense (rent, salaries, marketing).
 */
export interface Expense {
  id: ID;
  bookingId: ID | "";
  title: string;
  category: string;
  amount: number;
  date: ISODate;
  paidTo: string;
  mode: PaymentMode;
  description: string;
  status: ExpenseStatus;
  by: string;
  at: string;
}

export interface Note {
  id: ID;
  bookingId: ID;
  text: string;
  by: string;
  at: string;
}

export interface Hall {
  id: ID;
  name: string;
  area: string;
  capacity: number;
  ac: string;
  rent: string;
  contact: string;
  phone: string;
  notes: string;
}

export interface Vendor {
  id: ID;
  name: string;
  cat: string;
  phone: string;
  area: string;
  rate: number;
  unit: string;
  score: number;
  backup: boolean;
  notes: string;
  contact: string;
  address: string;
  /** UPI id or bank details used when paying them. */
  payDetails: string;
  /** Catalogue services they can do (ids from domain/catalogue). */
  services?: string[];
}

export interface CatalogueItem {
  id: ID;
  name: string;
  cat: string;
  /** Usual price, which is also the Standard level. */
  rate: number;
  /** Normal, Standard and Luxury prices. Without them, Normal and Luxury follow the usual price. */
  prices?: [number, number, number];
}

export interface Package {
  name: string;
  items: ID[];
}

export interface Settings {
  name: string;
  phone: string;
  email: string;
  address: string;
  terms: string;
  cancel: string;
  packages: Package[];
}

export interface Hold {
  id: ID; // `${hallId}_${date}`
  hallId: ID;
  date: ISODate;
  state: HoldState;
  bookingId: ID;
}

export interface Enquiry {
  id: ID;
  name: string;
  phone: string;
  eventType: string;
  eventDate: ISODate | "";
  guests: number;
  area: string;
  needs: string;
  status: "new" | "contacted" | "converted" | "closed";
  createdAt: string;
  /** Where it came from: "website" for the site's form, or what the team picked (Instagram, a call…). Older records have none. */
  source?: string;
}

/** Everything the desk holds in memory. */
export interface TeamMember {
  email: string;
  name: string;
  role: Role;
}

/** One chat message. The client and vendors write from their private pages ("guest"). */
export interface Message {
  id: ID;
  bookingId: ID;
  /** "" for the chat with the client. */
  vendorId: ID | "";
  side: "team" | "guest";
  text: string;
  /** Who on our team wrote it. Never shown to the client or vendor. */
  by: string;
  at: string;
  /** When the other side saw it; "" until then. */
  readAt: string;
}

/** A vendor's private page for one event, and what they answered there. */
export interface VendorLink {
  id: ID;
  bookingId: ID;
  vendorId: ID;
  token: string;
  reply: "" | "yes" | "no";
  repliedAt: string;
  /** The job dates they answered for. */
  repliedDates: ISODate[];
  openedAt: string;
}

export interface DB {
  settings: Settings;
  clients: Record<ID, Client>;
  expenses: Record<ID, Expense>;
  halls: Record<ID, Hall>;
  vendors: Record<ID, Vendor>;
  catalogue: Record<ID, CatalogueItem>;
  bookings: Record<ID, Booking>;
  payments: Record<ID, Payment>;
  vpayments: Record<ID, VendorPayment>;
  notes: Record<ID, Note>;
  holds: Record<ID, Hold>;
  enquiries: Record<ID, Enquiry>;
  messages: Record<ID, Message>;
  links: Record<ID, VendorLink>;
}

export type Collection = Exclude<keyof DB, "settings">;

/** What the customer may see on their tracking page. No costs, margins or vendor phones. */
export interface TrackingView {
  status: "ok" | "expired" | "invalid";
  business?: { name?: string; phone?: string; address?: string };
  code?: string;
  type?: string;
  date?: ISODate;
  guests?: number;
  customer?: string;
  venue?: { name?: string; area?: string };
  functions?: EventFunction[];
  items?: { fn: string; name: string; desc: string; qty: number; rate: number; cat: string; vendor: string | null; vstatus: VendorStatus }[];
  discount?: number;
  schedule?: Instalment[];
  payments?: { date: ISODate; amount: number; mode: string; receiptNo: string }[];
  agreement?: { sentAt?: string; signedAt?: string };
  tasks?: { title: string; due: string; done: boolean }[];
  runsheet?: { time: string; fn?: string; what: string }[];
  eventDone?: boolean;
}
