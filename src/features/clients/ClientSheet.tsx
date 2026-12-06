import { useState } from "react";
import { Link } from "react-router-dom";
import { useOps } from "../../data/ops";
import { useStore } from "../../data/store";
import { newId } from "../../domain/planning";
import type { Client } from "../../domain/types";
import { Button, Field, Input, Sheet, Textarea } from "../../ui/kit";
import { useToast } from "../../ui/toast";

/**
 * Add or edit a client. Phone numbers are unique (last 10 digits), so the same family is
 * never entered twice; editing also refreshes the name and phone shown on their events.
 */
export function ClientSheet({ id, onClose, onSaved }: { id: string; onClose: () => void; onSaved?: (c: Client) => void }) {
  const { db, canEdit } = useStore();
  const ops = useOps();
  const toast = useToast();
  const [c, setC] = useState<Client>(() => db.clients[id] || { id: newId(), name: "", phone: "", email: "", address: "", notes: "", createdAt: new Date().toISOString() });
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Client>) => setC((x) => ({ ...x, ...p }));
  const digits = c.phone.replace(/\D/g, "").slice(-10);
  const dup = digits.length >= 6 ? Object.values(db.clients).find((x) => x.id !== c.id && x.phone.replace(/\D/g, "").slice(-10) === digits) : undefined;
  const sameName = !dup && c.name.trim().length > 2 ? Object.values(db.clients).find((x) => x.id !== c.id && x.name.trim().toLowerCase() === c.name.trim().toLowerCase()) : undefined;

  async function save() {
    if (!c.name.trim()) return toast("Enter the client's name.", true);
    if (dup) return toast(`${dup.name} already has this phone number.`, true);
    if (c.email && !/^\S+@\S+\.\S+$/.test(c.email.trim())) return toast("That email doesn't look right.", true);
    setBusy(true);
    const rec = { ...c, name: c.name.trim(), phone: c.phone.trim(), email: c.email.trim(), address: c.address.trim(), notes: c.notes.trim() };
    const ok = await ops.saveClient(rec);
    setBusy(false);
    if (ok) {
      onSaved?.(rec);
      onClose();
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={id ? "Edit client" : "Add client"}
      sub={id ? "Changes also update the name and phone on their events and receipts." : undefined}
      footer={
        <>
          <Button variant="line" className="ml-auto" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy || !canEdit || !!dup}>
            {busy ? "Saving…" : "Save client"}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Name">
            <Input autoFocus={!id} value={c.name} placeholder="e.g. Ravi family" onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="Phone (WhatsApp)">
            <Input inputMode="tel" value={c.phone} onChange={(e) => set({ phone: e.target.value })} />
          </Field>
        </div>
        {dup && (
          <p className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad">
            This phone number belongs to{" "}
            <Link to={`/client/${dup.id}`} className="font-semibold underline" onClick={onClose}>
              {dup.name}
            </Link>
            . Open that client instead of adding a duplicate.
          </p>
        )}
        {sameName && <p className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">A client named {sameName.name}{sameName.phone ? ` (${sameName.phone})` : ""} already exists. Make sure this is a different person.</p>}
        <Field label="Email (optional)">
          <Input type="email" inputMode="email" value={c.email} onChange={(e) => set({ email: e.target.value })} />
        </Field>
        <Field label="Address (optional)">
          <Input value={c.address} onChange={(e) => set({ address: e.target.value })} />
        </Field>
        <Field label="Notes (optional)" hint="Preferences, family members, how they found us…">
          <Textarea className="min-h-16" value={c.notes} onChange={(e) => set({ notes: e.target.value })} />
        </Field>
      </div>
    </Sheet>
  );
}
