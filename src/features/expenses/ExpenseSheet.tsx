import { useState } from "react";
import { useOps } from "../../data/ops";
import { activeBookings } from "../../data/selectors";
import { useStore } from "../../data/store";
import { EXPENSE_CATEGORIES, EXPENSE_STATUS, MODES, OVERHEAD_CATEGORIES } from "../../domain/constants";
import { amountWords, fmtShort, rupees, today } from "../../domain/format";
import { newId } from "../../domain/planning";
import type { Expense, ExpenseStatus, PaymentMode } from "../../domain/types";
import { Button, Chip, ConfirmButton, DataList, Field, Input, Select, Sheet, Textarea } from "../../ui/kit";
import { useToast } from "../../ui/toast";

const STATUSES: ExpenseStatus[] = ["paid", "unpaid", "estimate"];

/**
 * Add or correct an expense: transport, fuel, food, labour, materials… Anything we pay a
 * vendor booked on the event goes through "Pay vendor" instead, so it is counted once.
 * bookingId "" means a general business expense (rent, salaries…).
 */
export function ExpenseSheet({ expense, bookingId = "", onClose, onPayVendor }: { expense?: Expense; bookingId?: string; onClose: () => void; onPayVendor?: (bookingId: string) => void }) {
  const { db, canMoney } = useStore();
  const ops = useOps();
  const toast = useToast();
  const isEdit = !!expense;
  const [f, setF] = useState<Omit<Expense, "by" | "at">>(() =>
    expense
      ? { ...expense }
      : { id: newId(), bookingId, title: "", category: "Transportation", amount: 0, date: today(), paidTo: "", mode: "UPI" as PaymentMode, description: "", status: "paid" as ExpenseStatus },
  );
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Expense>) => setF((x) => ({ ...x, ...p }));
  const events = activeBookings(db).filter((b) => !b.draft || b.id === f.bookingId);
  const ev = f.bookingId ? db.bookings[f.bookingId] : undefined;
  if (ev && !events.some((b) => b.id === ev.id)) events.unshift(ev);
  const cats = f.bookingId ? EXPENSE_CATEGORIES : [...EXPENSE_CATEGORIES.slice(0, -2), ...OVERHEAD_CATEGORIES, "Miscellaneous", "Other"];
  // A vendor on this event whose name was typed as "paid to": that bill belongs on the vendor.
  const vendorMatch =
    ev && f.paidTo.trim().length > 2
      ? ev.items.map((i) => db.vendors[i.vendorId]).find((v) => v && v.name.toLowerCase().includes(f.paidTo.trim().toLowerCase()))
      : undefined;

  async function save() {
    if (!(f.amount > 0)) return toast("Enter the amount.", true);
    if (!f.title.trim() && !f.category) return toast("Give the expense a name.", true);
    setBusy(true);
    const ok = await ops.saveExpense({ ...f, title: f.title.trim() || f.category, paidTo: f.paidTo.trim(), description: f.description.trim(), date: f.date || today() });
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={isEdit ? "Edit expense" : "Add expense"}
      sub={ev ? `${ev.customer.name} · ${ev.type}${ev.date ? ` · ${fmtShort(ev.date)}` : ""}` : "General business expense"}
      footer={
        <>
          {isEdit && canMoney && <ConfirmButton label="Delete" confirmLabel="Tap to delete" size="md" onConfirm={async () => (await ops.deleteExpense(expense)) && onClose()} />}
          <Button variant="line" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy || !canMoney}>
            {busy ? "Saving…" : isEdit ? "Save changes" : "Add expense"}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4">
        {!canMoney && <p className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">Your role can view expenses but not change them.</p>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_160px]">
          <Field label="What was it for">
            <Input autoFocus={!isEdit} value={f.title} placeholder="e.g. Tempo for return gifts" onChange={(e) => set({ title: e.target.value })} />
          </Field>
          <Field label="Amount (₹)" hint={amountWords(f.amount)}>
            <Input type="number" min={1} inputMode="decimal" value={f.amount || ""} onChange={(e) => set({ amount: Number(e.target.value) })} className="tabular font-semibold" />
          </Field>
        </div>
        <Field group label="Category">
          <div className="flex flex-wrap gap-1.5">
            {cats.map((c) => (
              <Chip key={c} active={f.category === c} onClick={() => set({ category: c })}>
                {c}
              </Chip>
            ))}
          </div>
        </Field>
        <Field group label="Status">
          <div className="grid grid-cols-3 gap-1.5">
            {STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={f.status === s}
                onClick={() => set({ status: s })}
                className={`rounded-lg border px-2 py-2 text-left transition ${f.status === s ? "border-ink bg-ink text-bg" : "border-line hover:bg-raised"}`}
              >
                <span className="block text-[13px] font-semibold">{EXPENSE_STATUS[s].label}</span>
                <span className={`block text-[11px] leading-tight ${f.status === s ? "opacity-75" : "text-mute"}`}>{EXPENSE_STATUS[s].hint}</span>
              </button>
            ))}
          </div>
        </Field>
        <Field label="Event">
          <Select value={f.bookingId} onChange={(e) => set({ bookingId: e.target.value })}>
            <option value="">General business expense (no event)</option>
            {events.map((b) => (
              <option key={b.id} value={b.id}>
                {b.customer.name} · {b.type}
                {b.date ? ` · ${fmtShort(b.date)}` : ""}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date">
            <Input type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} />
          </Field>
          <Field label="Paid by">
            <Select value={f.mode} onChange={(e) => set({ mode: e.target.value as PaymentMode })}>
              {MODES.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Paid to (optional)">
          <Input value={f.paidTo} list="exp-payees" placeholder="Driver, shop, person" onChange={(e) => set({ paidTo: e.target.value })} />
          <DataList id="exp-payees" options={[...new Set(Object.values(db.expenses).map((x) => x.paidTo).filter(Boolean))]} />
        </Field>
        {vendorMatch && ev && (
          <div className="rounded-lg border border-warn/30 bg-warn-soft px-3 py-2.5 text-sm text-warn">
            <b>{vendorMatch.name}</b> is a vendor on this event. A payment against their bill should be recorded as a vendor payment, so it isn't counted twice.
            {onPayVendor && (
              <button type="button" className="ml-1 font-semibold underline" onClick={() => onPayVendor(ev.id)}>
                Pay vendor instead
              </button>
            )}
            <span className="mt-1 block text-xs opacity-80">Extra costs outside their agreed price (like transport for their goods) are fine as an expense.</span>
          </div>
        )}
        <Field label="Notes (optional)">
          <Textarea className="min-h-16" value={f.description} onChange={(e) => set({ description: e.target.value })} />
        </Field>
        {isEdit && expense.by && (
          <p className="text-xs text-mute">
            Added by {expense.by}
            {expense.at ? ` on ${fmtShort(expense.at.slice(0, 10))}` : ""} · {rupees(expense.amount)}
          </p>
        )}
      </div>
    </Sheet>
  );
}
