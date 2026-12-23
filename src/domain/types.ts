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
export type PaymentMode = "UPI" | "Cash" | "Bank transfer" | "Cheque";
export type HoldState = "held" | "booked";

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
  version?: number;
}

export interface Task {
  title: string;
  due: ISODate | "";
  done: boolean;
  /** Shown on the customer's tracking page. */
  customer: boolean;
  doneBy?: string;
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
  date: ISODate | "";
  guests: number;
  hallId: ID | "";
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
  ref: string;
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
}

export interface CatalogueItem {
  id: ID;
  name: string;
  cat: string;
  rate: number;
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
}

/** Everything the desk holds in memory. */
export interface DB {
  settings: Settings;
  halls: Record<ID, Hall>;
  vendors: Record<ID, Vendor>;
  catalogue: Record<ID, CatalogueItem>;
  bookings: Record<ID, Booking>;
  payments: Record<ID, Payment>;
  vpayments: Record<ID, VendorPayment>;
  notes: Record<ID, Note>;
  holds: Record<ID, Hold>;
  enquiries: Record<ID, Enquiry>;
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
  payments?: { date: ISODate; amount: number; mode: string; receiptNo: string; kind?: string }[];
  agreement?: { sentAt?: string; signedAt?: string; sentTotal?: number };
  tasks?: { title: string; due: string; done: boolean }[];
  runsheet?: { time: string; fn?: string; what: string }[];
  eventDone?: boolean;
  /** Newest first. Missing until the database has migration 20261225000100. */
  updates?: TrackingUpdate[];
}

/** One line of "Latest updates". Which fields are set depends on the kind. */
export interface TrackingUpdate {
  kind: string;
  at: string;
  who?: string;
  name?: string;
  fn?: string;
  date?: ISODate;
  time?: string;
  amount?: number;
}
