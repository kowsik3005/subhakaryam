import { useState } from "react";
import { useStore } from "../../data/store";
import { SUGGEST_EVENTS } from "../../domain/constants";
import { newId } from "../../domain/planning";
import type { Enquiry } from "../../domain/types";
import { Button, Chip, DataList, Field, Input, Sheet, Textarea } from "../../ui/kit";

/** Where an enquiry the team types in came from. The website's own form uses "website". */
export const ENQUIRY_SOURCES = ["Phone call", "WhatsApp", "Instagram", "Walk-in", "Friend or family", "Other"];

/** Add an enquiry that came by phone, WhatsApp, Instagram or in person, so none is forgotten. */
export function EnquirySheet({ onClose }: { onClose: () => void }) {
  const { put, canEdit } = useStore();
  const [f, setF] = useState({ name: "", phone: "", source: "Phone call", eventType: "", eventDate: "", guests: 0, area: "", needs: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (x: Partial<typeof f>) => setF({ ...f, ...x });

  async function save() {
    const phone = f.phone.trim();
    if (!f.name.trim()) return setErr("Add the person's name.");
    if (phone.replace(/\D/g, "").length < 6) return setErr("Add a phone number so you can call them back.");
    setErr("");
    setBusy(true);
    const e: Enquiry = {
      id: newId(),
      name: f.name.trim().slice(0, 120),
      phone: phone.slice(0, 20),
      eventType: f.eventType.trim(),
      eventDate: f.eventDate,
      guests: f.guests || 0,
      area: f.area.trim(),
      needs: f.needs.trim().slice(0, 2000),
      status: "new",
      createdAt: new Date().toISOString(),
      source: f.source,
    };
    const ok = await put("enquiries", e);
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="New enquiry"
      sub="Someone asked by phone, WhatsApp, Instagram or in person"
      footer={
        <>
          <Button variant="ghost" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={save} disabled={busy || !canEdit}>
            {busy ? "Saving…" : "Save enquiry"}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Name">
            <Input autoFocus value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Who asked" />
          </Field>
          <Field label="Phone">
            <Input type="tel" inputMode="tel" value={f.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="10-digit mobile" />
          </Field>
        </div>
        <Field group label="How did they reach us?">
          <div className="flex flex-wrap gap-1.5">
            {ENQUIRY_SOURCES.map((s) => (
              <Chip key={s} active={f.source === s} onClick={() => set({ source: s })}>
                {s}
              </Chip>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_150px_100px]">
          <Field label="Function">
            <Input list="enq-types" value={f.eventType} onChange={(e) => set({ eventType: e.target.value })} placeholder="e.g. Wedding" />
            <DataList id="enq-types" options={SUGGEST_EVENTS} />
          </Field>
          <Field label="Date (if known)">
            <Input type="date" value={f.eventDate} onChange={(e) => set({ eventDate: e.target.value })} />
          </Field>
          <Field label="Guests">
            <Input type="number" min={0} inputMode="numeric" value={f.guests || ""} onChange={(e) => set({ guests: Number(e.target.value) })} />
          </Field>
        </div>
        <Field label="Area or venue">
          <Input value={f.area} onChange={(e) => set({ area: e.target.value })} placeholder="Town, hall or home" />
        </Field>
        <Field label="What they need">
          <Textarea value={f.needs} onChange={(e) => set({ needs: e.target.value })} placeholder="Decoration, catering, budget, anything they said" />
        </Field>
        {err && <p className="text-sm font-semibold text-bad">{err}</p>}
      </div>
    </Sheet>
  );
}
