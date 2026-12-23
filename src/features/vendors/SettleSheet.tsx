import { useState } from "react";
import { useOps } from "../../data/ops";
import { useStore } from "../../data/store";
import { MODES } from "../../domain/constants";
import { amountWords, fmtShort, rupees, today } from "../../domain/format";
import { eventName } from "../../domain/jobs";
import { spreadPayment, type PayeeDues } from "../../domain/ledger";
import { newId } from "../../domain/planning";
import type { PaymentMode } from "../../domain/types";
import { Button, Field, Input, Select, Sheet } from "../../ui/kit";

/** One payment to a vendor or hall, shared over the events we owe them for. */
export function SettleSheet({ dues, onClose }: { dues: PayeeDues; onClose: () => void }) {
  const { canMoney } = useStore();
  const ops = useOps();
  // Bills as they were when the form opened: our own saves must not reshuffle the split half way.
  const [rows] = useState(() => dues.rows.map((r) => ({ ...r, payId: newId() })));
  const [off, setOff] = useState<string[]>([]);
  const chosen = rows.filter((r) => !off.includes(r.key));
  const total = chosen.reduce((s, r) => s + Math.round(r.amount * 100), 0) / 100;
  const [typed, setTyped] = useState<number | null>(null);
  const [f, setF] = useState({ date: today(), mode: "UPI" as PaymentMode, ref: "" });
  const [busy, setBusy] = useState(false);
  const amount = typed ?? total;
  const { parts, left } = spreadPayment(chosen, amount);
  const share = (key: string) => parts.find((p) => p.row.key === key)?.amount || 0;

  async function save() {
    if (busy || !parts.length || left > 0) return;
    setBusy(true);
    await ops.payAcross(parts.map((p) => ({ row: p.row, amount: p.amount, id: rows.find((r) => r.key === p.row.key)!.payId })), f);
    onClose();
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={`Pay ${dues.name}`}
      sub={`${rows.length} event${rows.length === 1 ? "" : "s"} · ${rupees(dues.amount)} to pay in all`}
      footer={
        <>
          <Button variant="line" onClick={onClose}>Close</Button>
          <Button className="flex-1" disabled={!canMoney || busy || !parts.length || left > 0} onClick={save}>{busy ? "Saving…" : `Save ${rupees(amount)}`}</Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4">
        <Field label="Amount paid (₹)" hint={amountWords(amount)}>
          <Input type="number" min={1} inputMode="decimal" value={amount || ""} onChange={(e) => setTyped(Number(e.target.value))} className="tabular text-lg font-semibold" />
        </Field>
        {left > 0 && <p role="alert" className="rounded-lg bg-warn-soft px-3.5 py-2.5 text-sm text-warn">{rupees(left)} more than these bills. To pay extra, record it on one event.</p>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date"><Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value || today() })} /></Field>
          <Field label="Mode">
            <Select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value as PaymentMode })}>
              {MODES.map((m) => <option key={m}>{m}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Reference (optional)"><Input value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} /></Field>
        <div role="group" aria-label="Which events this pays for">
          <p className="mb-1.5 text-sm font-semibold">Which events this pays for</p>
          <div className="divide-y divide-line rounded-lg border border-line">
            {rows.map((r) => (
              <label key={r.key} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                <input type="checkbox" className="h-5 w-5" checked={!off.includes(r.key)} onChange={(e) => { setOff(e.target.checked ? off.filter((k) => k !== r.key) : [...off, r.key]); setTyped(null); }} />
                <span className="min-w-0 flex-1">
                  <b className="block truncate font-medium">{r.b ? eventName(r.b) : r.services}</b>
                  <span className="block truncate text-xs text-mute">{[r.services, r.due ? `due ${fmtShort(r.due)}` : ""].filter(Boolean).join(" · ")}</span>
                </span>
                <span className="tabular text-right"><b className="block font-semibold">{rupees(share(r.key))}</b><span className="text-xs text-mute">of {rupees(r.amount)}</span></span>
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-mute">The bill due first is paid first. Each event gets its own payment entry, so its profit stays right.</p>
        </div>
      </div>
    </Sheet>
  );
}
