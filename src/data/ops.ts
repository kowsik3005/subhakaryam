import { useMemo } from "react";
import { fmtDate, rupees, today } from "../domain/format";
import type { Clash } from "../domain/jobs";
import type { Payable } from "../domain/ledger";
import { bookingTotal } from "../domain/money";
import { desiredHolds, newId, newTrackToken, standardTasks } from "../domain/planning";
import type { Booking, Client, Expense, LineItem, Message, Payment, PaymentMode, VendorPayment, VendorStatus } from "../domain/types";
import { useToast } from "../ui/toast";
import { bookingPayments, hallBusy, holdKey, list } from "./selectors";
import { useStore } from "./store";

/** Business operations. Each one keeps bookings, holds, payments and the activity log consistent. */
export function useOps() {
  const { db, put, remove, me } = useStore();
  const toast = useToast();

  return useMemo(() => {
    const fresh = (b: Booking): Booking => structuredClone(db.bookings[b.id] || b);
    const note = (bookingId: string, text: string) => put("notes", { id: newId(), bookingId, text, by: me, at: new Date().toISOString() }, { quiet: true });
    /**
     * Saves a booking and keeps the hall calendar in step with its hall services: books new
     * halls, moves holds when a function's date changes, releases halls no longer used.
     * Refuses (and changes nothing) if a hall is already taken by another event that day.
     */
    async function save(x: Booking, quiet = false): Promise<boolean> {
      const want = desiredHolds(x);
      for (const h of want) {
        const busy = hallBusy(db, h.hallId, h.date, x.id);
        if (busy) {
          toast(`${db.halls[h.hallId]?.name || "That hall"} is already booked on ${fmtDate(h.date)} for ${db.bookings[busy.bookingId]?.customer?.name || "another event"}.`, true);
          return false;
        }
      }
      x.hallId = want[0]?.hallId || "";
      // Transparency: once an agreement has been sent, log it plainly whenever the price moves
      // (extra services added, something removed), so there's always a record of why and by how
      // much — the customer sees the same before/after on their own tracking page.
      const prev = db.bookings[x.id];
      const priceChanged = prev?.agreement?.sentAt && bookingTotal(prev) !== bookingTotal(x);
      if (!(await put("bookings", x, { quiet }))) return false;
      if (priceChanged) await note(x.id, `Total changed from ${rupees(bookingTotal(prev!))} to ${rupees(bookingTotal(x))} after the agreement was sent. Let the customer know.`);
      const have = list(db, "holds").filter((h) => h.bookingId === x.id);
      for (const h of have) if (!want.some((w) => w.hallId === h.hallId && w.date === h.date)) await remove("holds", h.id);
      for (const w of want) {
        const ex = have.find((h) => h.hallId === w.hallId && h.date === w.date);
        if (!ex || ex.state !== w.state) await put("holds", { id: holdKey(w.hallId, w.date), ...w, bookingId: x.id }, { quiet: true });
      }
      return true;
    }

      /** The client with this phone number (digits compared), else by exact name, else null. */
    function findClient(name: string, phone: string): Client | null {
      const digits = phone.replace(/\D/g, "").slice(-10);
      const all = Object.values(db.clients);
      if (digits.length >= 6) {
        const byPhone = all.find((c) => c.phone.replace(/\D/g, "").slice(-10) === digits);
        if (byPhone) return byPhone;
        return null;
      }
      const n = name.trim().toLowerCase();
      return (n && all.find((c) => c.name.trim().toLowerCase() === n && !c.phone)) || null;
    }
    const update = async (b: Booking, fn: (x: Booking) => void, quiet = false) => {
      const x = fresh(b);
      fn(x);
      return save(x, quiet);
    };

    return {
      fresh,
      note,
      save,
      update,

      /**
       * Records money from the client. Pass the id minted when the form opened: a double tap
       * then saves the same record twice (an idempotent upsert) instead of two payments.
       */
      async recordPayment(b: Booking, p: Omit<Payment, "id" | "bookingId" | "receiptNo" | "by" | "at">, id = newId()) {
        const existing = db.payments[id];
        if (existing) return existing;
        const k = bookingPayments(db, b.id).length + 1;
        // Receipt numbers must stay unique even if a payment was deleted.
        let receiptNo = `R-${b.code}-${k}`;
        for (let n = k; Object.values(db.payments).some((x) => x.receiptNo === receiptNo); ) receiptNo = `R-${b.code}-${++n}`;
        const rec: Payment = { ...p, id, bookingId: b.id, receiptNo, by: me, at: new Date().toISOString() };
        if (!(await put("payments", rec, { quiet: true }))) return null;
        const refund = rec.kind === "refund";
        toast(refund ? "Refund saved" : `Payment saved · receipt ${rec.receiptNo}`);
        await note(b.id, refund ? `${rupees(rec.amount)} refunded to the client (${rec.mode})` : `${rupees(rec.amount)} received (${rec.mode}) · ${rec.receiptNo}`);
        return rec;
      },

      /** Corrects a mistaken amount, date, mode or label on a payment already recorded. */
      async editPayment(p: Payment, changes: Partial<Pick<Payment, "amount" | "date" | "mode" | "kind" | "ref" | "note">>) {
        const next = { ...p, ...changes };
        if (!(await put("payments", next, { quiet: true }))) return false;
        toast("Payment updated");
        await note(p.bookingId, `Receipt ${p.receiptNo} corrected to ${rupees(next.amount)} (was ${rupees(p.amount)})`);
        return true;
      },

      /** Undoes a payment recorded by mistake. */
      async deletePayment(p: Payment) {
        if (!(await remove("payments", p.id))) return false;
        toast("Payment removed");
        await note(p.bookingId, `${rupees(p.amount)} payment (receipt ${p.receiptNo}) removed`);
        return true;
      },

      async payVendor(b: Booking, p: Omit<VendorPayment, "id" | "bookingId" | "by" | "at">, id = newId()) {
        if (db.vpayments[id]) return true;
        const rec: VendorPayment = { ...p, id, bookingId: b.id, by: me, at: new Date().toISOString() };
        if (!(await put("vpayments", rec, { quiet: true }))) return false;
        const paid = (i: Booking["items"][number]) => (p.hallId ? i.cat === "Hall" && i.hallId === p.hallId : i.vendorId === p.vendorId);
        await update(b, (x) => x.items.forEach((i) => paid(i) && ["asked", "confirmed"].includes(i.vstatus) && (i.vstatus = "advance")), true);
        toast(p.hallId ? "Hall payment saved" : "Vendor payment saved");
        await note(b.id, `${rupees(p.amount)} paid to ${(p.hallId ? db.halls[p.hallId]?.name : db.vendors[p.vendorId]?.name) || "vendor"}${p.note ? ` (${p.note})` : ""}`);
        return true;
      },

      /**
       * One payment to a vendor or hall shared over several events: each event gets its own entry.
       * Stops at the first one that fails and says how much was saved, so nothing is assumed paid.
       */
      async payAcross(parts: { row: Payable; amount: number; id: string }[], how: { date: string; mode: PaymentMode; ref: string }) {
        let saved = 0;
        let paidP = 0;
        for (const { row, amount, id } of parts) {
          const b = row.b && db.bookings[row.b.id];
          if (!b || row.type === "expense") continue;
          const hall = row.type === "hall";
          const kind = amount >= row.amount ? "final" : "part";
          const rec: VendorPayment = { id, bookingId: b.id, vendorId: hall ? "" : row.id, hallId: hall ? row.id : undefined, amount, ...how, ref: how.ref.trim(), kind, note: parts.length > 1 ? `Part of one payment for ${parts.length} events` : "", by: me, at: new Date().toISOString() };
          if (!(await put("vpayments", rec, { quiet: true }))) break;
          saved++;
          paidP += Math.round(amount * 100);
          const mine = (i: LineItem) => (hall ? i.cat === "Hall" && i.hallId === row.id : i.vendorId === row.id);
          if (b.items.some((i) => mine(i) && ["asked", "confirmed"].includes(i.vstatus))) await update(b, (x) => x.items.forEach((i) => mine(i) && ["asked", "confirmed"].includes(i.vstatus) && (i.vstatus = "advance")), true);
          await note(b.id, `${rupees(amount)} paid to ${row.name}`);
        }
        if (saved === parts.length) toast(`${rupees(paidP / 100)} saved across ${saved} event${saved === 1 ? "" : "s"}`);
        else toast(`Only ${rupees(paidP / 100)} was saved (${saved} of ${parts.length} events). Check the balance and record the rest again.`, true);
        return saved === parts.length;
      },

      /** Changes one service's status, unless the service was edited or moved since the screen was drawn. */
      async setJobStatus(b: Booking, index: number, was: LineItem, vstatus: VendorStatus) {
        const x = fresh(b);
        const it = x.items[index];
        if (!it || it.name !== was.name || it.vendorId !== was.vendorId || it.hallId !== was.hallId) return toast("This service was just changed. Look again before updating it.", true);
        it.vstatus = vstatus;
        await save(x);
      },

      /** Marks a same-day clash as checked: the vendor has enough people for every one of these events. */
      async acceptClash(c: Clash) {
        for (const id of new Set(c.jobs.map((j) => j.b.id))) {
          const b = db.bookings[id];
          if (!b) continue;
          const ok = await update(b, (x) => x.items.forEach((i) => i.vendorId === c.vendorId && !i.clashOk?.includes(c.key) && (i.clashOk = [...(i.clashOk || []), c.key])), true);
          if (!ok) return;
          await note(id, `${c.name} checked: can handle more than one event on ${fmtDate(c.date)}`);
        }
        toast("Marked as fine");
      },

      payeeNameOf(p: VendorPayment) {
        return (p.hallId ? db.halls[p.hallId]?.name : db.vendors[p.vendorId]?.name) || "vendor";
      },

      /** Corrects a mistaken amount, date, mode, reference or label on a vendor/hall payment. */
      async editVendorPayment(p: VendorPayment, changes: Partial<Pick<VendorPayment, "amount" | "date" | "mode" | "kind" | "ref" | "note">>) {
        const next = { ...p, ...changes };
        if (!(await put("vpayments", next, { quiet: true }))) return false;
        toast("Payment updated");
        const name = (p.hallId ? db.halls[p.hallId]?.name : db.vendors[p.vendorId]?.name) || "vendor";
        await note(p.bookingId, `Payment to ${name} corrected to ${rupees(next.amount)} (was ${rupees(p.amount)})`);
        return true;
      },

      /** Undoes a vendor/hall payment recorded by mistake. */
      async deleteVendorPayment(p: VendorPayment) {
        if (!(await remove("vpayments", p.id))) return false;
        toast("Payment removed");
        const name = (p.hallId ? db.halls[p.hallId]?.name : db.vendors[p.vendorId]?.name) || "vendor";
        await note(p.bookingId, `${rupees(p.amount)} payment to ${name} removed`);
        return true;
      },

      /** Adds or corrects an expense. The id is minted when the form opens, so a double tap can't duplicate it. */
      async saveExpense(e: Omit<Expense, "by" | "at"> & Partial<Pick<Expense, "by" | "at">>) {
        const prev = db.expenses[e.id];
        const rec: Expense = { ...e, by: prev?.by || e.by || me, at: prev?.at || e.at || new Date().toISOString() };
        if (!(await put("expenses", rec, { quiet: true }))) return false;
        toast(prev ? "Expense updated" : "Expense saved");
        if (rec.bookingId) {
          const what = `${rec.title || rec.category} — ${rupees(rec.amount)}`;
          if (!prev) await note(rec.bookingId, `Expense added: ${what}${rec.status === "estimate" ? " (estimate)" : ""}`);
          else if (prev.amount !== rec.amount || prev.status !== rec.status) await note(rec.bookingId, `Expense ${what} (was ${rupees(prev.amount)}, ${prev.status})`);
        }
        return true;
      },

      async deleteExpense(e: Expense) {
        if (!(await remove("expenses", e.id))) return false;
        toast("Expense removed");
        if (e.bookingId) await note(e.bookingId, `Expense removed: ${e.title || e.category} — ${rupees(e.amount)}`);
        return true;
      },

      findClient,

      /** Saves a client and refreshes the name/phone snapshot on their events (except `skip`, just saved by the caller). */
      async saveClient(c: Client, skip = "") {
        if (!(await put("clients", c, { quiet: true }))) return false;
        // Keep the snapshot on each event in step, so receipts, agreements and the customer's
        // tracking page show the current name and phone.
        for (const b of Object.values(db.bookings)) {
          if (b.clientId !== c.id || b.id === skip) continue;
          // Merge, never replace: keep anything else on the event's snapshot, and keep an address
          // typed on the event when the client record has none.
          const customer = { ...b.customer, name: c.name, phone: c.phone, address: c.address || b.customer.address || "" };
          if (b.customer.name === customer.name && b.customer.phone === customer.phone && (b.customer.address || "") === customer.address) continue;
          await put("bookings", { ...structuredClone(b), customer }, { quiet: true });
        }
        toast("Client saved");
        return true;
      },

      /** Finds a matching client or creates one. Returns the client, or null if saving failed. */
      async ensureClient(name: string, phone: string, extra: Partial<Client> = {}): Promise<Client | null> {
        const found = findClient(name, phone);
        if (found) return found;
        const c: Client = { id: newId(), name: name.trim(), phone: phone.trim(), email: "", address: "", notes: "", createdAt: new Date().toISOString(), ...extra };
        return (await put("clients", c, { quiet: true })) ? c : null;
      },

      /** Turns a draft into a real event: it starts counting in business totals. */
      async confirmDraft(b: Booking) {
        const ok = await update(b, (x) => void (x.draft = false), true);
        if (ok) {
          toast("Event confirmed");
          await note(b.id, "Draft confirmed as an event");
        }
        return ok;
      },

      /** Remembers when the estimate was given and for how much, so a later change stands out. */
      async markQuoted(b: Booking) {
        const total = bookingTotal(b);
        if (b.agreement.quotedTotal === total && b.agreement.quotedAt?.slice(0, 10) === new Date().toISOString().slice(0, 10)) return;
        if (await update(b, (x) => void (x.agreement = { ...x.agreement, quotedAt: new Date().toISOString(), quotedTotal: total }), true)) await note(b.id, `Quote given: about ${rupees(total)}`);
      },

      async sendMessage(b: Booking, vendorId: string, text: string) {
        const t = text.trim();
        if (!t) return false;
        return put("messages", { id: newId(), bookingId: b.id, vendorId, side: "team", text: t, by: me, at: new Date().toISOString(), readAt: "" }, { quiet: true });
      },

      async markRead(msgs: Message[]) {
        const readAt = new Date().toISOString();
        await Promise.all(msgs.filter((m) => m.side === "guest" && !m.readAt).map((m) => put("messages", { ...m, readAt }, { quiet: true })));
      },

      /** Gives a vendor their private page for this event. */
      async addVendorLink(b: Booking, vendorId: string, token: string) {
        if (Object.values(db.links).some((l) => l.bookingId === b.id && l.vendorId === vendorId)) return true;
        const ok = await put("links", { id: newId(), bookingId: b.id, vendorId, token, reply: "", repliedAt: "", repliedDates: [], openedAt: "" }, { quiet: true });
        if (ok) await note(b.id, `Job link made for ${db.vendors[vendorId]?.name || "vendor"}`);
        return ok;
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
        // Saving a cancelled booking releases all its halls.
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
