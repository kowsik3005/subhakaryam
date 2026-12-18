import { CalendarPlus, HandCoins, MessageSquarePlus, Receipt, Truck } from "lucide-react";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { activeBookings, pending } from "../../data/selectors";
import { useStore } from "../../data/store";
import { fmtShort, rupees } from "../../domain/format";
import type { Booking } from "../../domain/types";
import { Empty, Input, Sheet, cx } from "../../ui/kit";
import { PaySheet, PayVendorSheet } from "../event/sheets";
import { EnquirySheet } from "../enquiries/EnquirySheet";
import { ExpenseSheet } from "../expenses/ExpenseSheet";

export type QuickKind = "payment" | "payVendor" | "expense" | "enquiry";
type Open = { kind: QuickKind; bookingId?: string } | { kind: "menu" } | null;

interface Quick {
  /** Opens a money form. Without a booking, asks which event first (expense lets you pick inside). */
  open(kind: QuickKind, bookingId?: string): void;
  menu(): void;
}
const Ctx = createContext<Quick | null>(null);
export const useQuick = () => {
  const q = useContext(Ctx);
  if (!q) throw new Error("useQuick outside QuickProvider");
  return q;
};

export function QuickProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Open>(null);
  const close = useCallback(() => setState(null), []);
  const value = useMemo<Quick>(() => ({ open: (kind, bookingId) => setState({ kind, bookingId }), menu: () => setState({ kind: "menu" }) }), []);
  return (
    <Ctx.Provider value={value}>
      {children}
      {state && <QuickSheets state={state} setState={setState} close={close} />}
    </Ctx.Provider>
  );
}

function QuickSheets({ state, setState, close }: { state: NonNullable<Open>; setState: (o: Open) => void; close: () => void }) {
  const { db } = useStore();
  if (state.kind === "menu") return <QuickMenu onPick={(k) => setState({ kind: k })} onClose={close} />;
  if (state.kind === "enquiry") return <EnquirySheet onClose={close} />;
  if (state.kind === "expense") return <ExpenseSheet bookingId={state.bookingId} onClose={close} onPayVendor={(id) => setState({ kind: "payVendor", bookingId: id })} />;
  const b = state.bookingId ? db.bookings[state.bookingId] : undefined;
  if (!b) return <PickEvent kind={state.kind} onPick={(id) => setState({ kind: state.kind, bookingId: id })} onClose={close} />;
  return state.kind === "payment" ? <PaySheet b={b} open onClose={close} /> : <PayVendorSheet b={b} open onClose={close} />;
}

const ACTIONS: { kind: QuickKind | "event"; label: string; hint: string; icon: typeof Receipt }[] = [
  { kind: "event", label: "New event", hint: "Start a booking; save as draft anytime", icon: CalendarPlus },
  { kind: "enquiry", label: "New enquiry", hint: "Someone asked by phone, WhatsApp or Instagram", icon: MessageSquarePlus },
  { kind: "payment", label: "Record client payment", hint: "Advance, part or final payment", icon: HandCoins },
  { kind: "expense", label: "Add expense", hint: "Transport, fuel, food, labour…", icon: Receipt },
  { kind: "payVendor", label: "Pay a vendor", hint: "Money paid to a vendor or hall", icon: Truck },
];

function QuickMenu({ onPick, onClose }: { onPick: (k: QuickKind) => void; onClose: () => void }) {
  const nav = useNavigate();
  const { canMoney, canEdit } = useStore();
  const shown = ACTIONS.filter((a) => (a.kind === "event" || a.kind === "enquiry" ? canEdit : canMoney));
  return (
    <Sheet open onClose={onClose} title="Quick add">
      <div className="grid grid-cols-1 gap-1.5 pb-2">
        {!shown.length && <p className="text-sm text-soft">Your role can view everything but not add records.</p>}
        {shown.map((a) => (
          <button
            key={a.kind}
            type="button"
            onClick={() => {
              if (a.kind === "event") {
                onClose();
                nav("/new");
              } else onPick(a.kind);
            }}
            className="flex items-center gap-3 rounded-lg border border-line p-3 text-left transition hover:bg-raised"
          >
            <span className="grid grid-cols-1 h-9 w-9 flex-none place-items-center rounded-lg bg-raised text-ink">
              <a.icon className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0">
              <b className="block text-[15px] font-semibold">{a.label}</b>
              <span className="block text-[13px] text-soft">{a.hint}</span>
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/** Search an event by client, phone or booking number. Events still owing money come first. */
function PickEvent({ kind, onPick, onClose }: { kind: "payment" | "payVendor"; onPick: (id: string) => void; onClose: () => void }) {
  const { db } = useStore();
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const all = activeBookings(db).filter((b) => !b.draft);
  const match = (b: Booking) => !needle || [b.customer?.name, b.customer?.phone, b.code, b.type, b.title].some((x) => (x || "").toLowerCase().includes(needle));
  const rows = all.filter(match).sort((a, b) => (kind === "payment" ? Number(pending(db, b) > 0) - Number(pending(db, a) > 0) : 0));
  return (
    <Sheet open onClose={onClose} title={kind === "payment" ? "Record client payment" : "Pay a vendor"} sub="Which event is it for?">
      <div className="grid grid-cols-1 gap-3">
        <Input autoFocus placeholder="Search client, phone or booking no." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search events" />
        {rows.length ? (
          <div className="grid grid-cols-1 gap-1.5">
            {rows.map((b) => {
              const due = pending(db, b);
              return (
                <button key={b.id} type="button" onClick={() => onPick(b.id)} className="flex items-center gap-3 rounded-lg border border-line px-3 py-2.5 text-left transition hover:bg-raised">
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[15px] font-semibold">{b.customer?.name || "Event"}</b>
                    <span className="block truncate text-[13px] text-soft">
                      {b.type} · {b.code}
                      {b.date ? ` · ${fmtShort(b.date)}` : ""}
                    </span>
                  </span>
                  {kind === "payment" && <span className={cx("tabular text-sm font-semibold", due > 0 ? "text-ink" : "text-mute")}>{due > 0 ? `${rupees(due)} due` : "Paid"}</span>}
                </button>
              );
            })}
          </div>
        ) : (
          <Empty>No active events match.</Empty>
        )}
      </div>
    </Sheet>
  );
}
