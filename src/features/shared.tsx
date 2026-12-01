import { useNavigate } from "react-router-dom";
import { useOps } from "../data/ops";
import { bookingVendorDue, received, vendorName } from "../data/selectors";
import { useStore } from "../data/store";
import { journey, nextAction, type NextAction } from "../domain/journey";
import { bookingTotal } from "../domain/money";
import type { Booking, DB } from "../domain/types";

export function bookingInfo(db: DB, b: Booking) {
  const got = received(db, b.id);
  const total = bookingTotal(b);
  const vdue = bookingVendorDue(db, b);
  return { got, total, vdue, journey: journey(b, got), next: nextAction(b, got, vdue, vendorName(db)) };
}

/** Runs a "next step": quick actions happen in place, the rest open the right sheet on the event page. */
export function useRunAction() {
  const ops = useOps();
  const nav = useNavigate();
  return (b: Booking, a: NextAction, openHere?: (a: NextAction) => void) => {
    if (a.kind === "checklist") return ops.createChecklist(b);
    if (a.kind === "task" && a.index != null) return ops.toggleTask(b, a.index, true);
    if (a.kind === "eventDone") return ops.markEventDone(b);
    if (openHere) return openHere(a);
    nav(`/event/${b.id}?do=${a.kind}${a.index != null ? `&i=${a.index}` : ""}`);
  };
}

export const TONE_ICON_BG: Record<NextAction["tone"], string> = {
  brand: "bg-brand-soft text-brand",
  info: "bg-info-soft text-info",
  success: "bg-ok-soft text-ok",
  danger: "bg-bad-soft text-bad",
  warn: "bg-warn-soft text-warn",
};

export function useDb() {
  return useStore().db;
}
