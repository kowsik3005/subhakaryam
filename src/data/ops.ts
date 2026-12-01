import { useMemo } from "react";
import { fmtDate, rupees, today } from "../domain/format";
import { bookingTotal } from "../domain/money";
import { newId, newTrackToken, standardTasks } from "../domain/planning";
import type { Booking, HoldState, Payment, VendorPayment } from "../domain/types";
import { useToast } from "../ui/toast";
import { bookingPayments, holdKey, holdOf } from "./selectors";
import { useStore } from "./store";

/** Business operations. Each one keeps bookings, holds, payments and the activity log consistent. */
export function useOps() {
  const { db, put, remove, me } = useStore();
  const toast = useToast();

  return useMemo(() => {
    const fresh = (b: Booking): Booking => structuredClone(db.bookings[b.id] || b);
    const note = (bookingId: string, text: string) => put("notes", { id: newId(), bookingId, text, by: me, at: new Date().toISOString() }, { quiet: true });
    const save = (b: Booking, quiet = false) => put("bookings", b, { quiet });
    const update = async (b: Booking, fn: (x: Booking) => void, quiet = false) => {
      const x = fresh(b);
      fn(x);
      return save(x, quiet);
    };

    async function moveHold(b: Booking, hallId: string, from: string, to: string, state?: HoldState) {
      const old = from ? holdOf(db, hallId, from) : undefined;
      if (old && old.bookingId === b.id && from !== to) await remove("holds", old.id);
      if (to) await put("holds", { id: holdKey(hallId, to), hallId, date: to, state: state || old?.state || "held", bookingId: b.id }, { quiet: true });
    }

    async function releaseHold(b: Booking) {
      if (!b.hallId || !b.date) return;
      const h = holdOf(db, b.hallId, b.date);
      if (h && h.bookingId === b.id) await remove("holds", h.id);
    }

    return {
      fresh,
      note,
      save,
      update,
      moveHold,
      releaseHold,

      async recordPayment(b: Booking, p: Omit<Payment, "id" | "bookingId" | "receiptNo" | "by" | "at">) {
        const k = bookingPayments(db, b.id).length + 1;
        const rec: Payment = { ...p, id: newId(), bookingId: b.id, receiptNo: `R-${b.code}-${k}`, by: me, at: new Date().toISOString() };
        if (!(await put("payments", rec, { quiet: true }))) return null;
        toast(`Payment saved · receipt ${rec.receiptNo}`);
        await note(b.id, `${rupees(rec.amount)} received (${rec.mode}) · ${rec.receiptNo}`);
        return rec;
      },

      async payVendor(b: Booking, p: Omit<VendorPayment, "id" | "bookingId" | "by" | "at">) {
        const rec: VendorPayment = { ...p, id: newId(), bookingId: b.id, by: me, at: new Date().toISOString() };
        if (!(await put("vpayments", rec, { quiet: true }))) return false;
        await update(b, (x) => x.items.forEach((i) => i.vendorId === p.vendorId && ["asked", "confirmed"].includes(i.vstatus) && (i.vstatus = "advance")), true);
        toast("Vendor payment saved");
        await note(b.id, `${rupees(p.amount)} paid to ${db.vendors[p.vendorId]?.name || "vendor"}`);
        return true;
      },

      async createChecklist(b: Booking) {
        const x = fresh(b);
        x.tasks = standardTasks(x);
        if (await save(x, true)) toast(`${x.tasks.length} checklist items added`);
      },

      async toggleTask(b: Booking, i: number, done: boolean) {
        await update(b, (x) => {
          if (!x.tasks[i]) return;
          x.tasks[i].done = done;
          x.tasks[i].doneBy = me;
        }, true);
        toast(done ? "Done" : "Reopened");
      },

      async markEventDone(b: Booking) {
        await update(b, (x) => void (x.eventDone = true));
      },

      async finish(b: Booking) {
        const ok = await update(b, (x) => {
          x.status = "finished";
          x.eventDone = true;
          x.trackClosed = true;
          x.finishedAt = new Date().toISOString();
        });
        if (ok) await note(b.id, "Event finished; tracking link closed");
        return ok;
      },

      async cancel(b: Booking) {
        await releaseHold(b);
        const ok = await update(b, (x) => {
          x.status = "cancelled";
          x.trackClosed = true;
        });
        if (ok) await note(b.id, "Event cancelled");
      },

      async reactivate(b: Booking) {
        await update(b, (x) => {
          x.status = "active";
          x.trackClosed = false;
        });
      },

      async newLink(b: Booking) {
        await update(b, (x) => {
          x.trackToken = newTrackToken();
          x.trackClosed = false;
        }, true);
        toast("Tracking link ready");
      },

      async setLinkClosed(b: Booking, closed: boolean) {
        await update(b, (x) => void (x.trackClosed = closed), true);
        toast(closed ? "Link closed" : "Link reopened");
      },

      async markAgreementSent(b: Booking, extraTerms: string) {
        const x = fresh(b);
        x.extraTerms = extraTerms;
        const prev = x.agreement || {};
        const total = bookingTotal(x);
        const version = prev.sentAt && prev.sentTotal !== total ? (prev.version || 1) + 1 : prev.version || 1;
        x.agreement = { ...prev, sentAt: new Date().toISOString(), sentTotal: total, version };
        if (!x.trackToken) x.trackToken = newTrackToken();
        if (await save(x, true)) {
          toast("Marked as sent");
          await note(b.id, `Agreement v${version} sent for ${rupees(total)}`);
        }
      },

      async markAgreementSigned(b: Booking, signedAt: string, extraTerms: string) {
        const x = fresh(b);
        x.extraTerms = extraTerms;
        const changed = !!signedAt && signedAt !== x.agreement?.signedAt;
        if (changed) x.agreement = { ...x.agreement, signedAt, sentAt: x.agreement?.sentAt || new Date().toISOString() };
        const ok = await save(x);
        if (ok && changed) await note(b.id, `Agreement signed on ${fmtDate(signedAt)}`);
        return ok;
      },

      today,
    };
  }, [db, put, remove, me, toast]);
}
