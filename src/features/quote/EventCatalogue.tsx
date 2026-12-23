import { useState } from "react";
import { useOps } from "../../data/ops";
import { itemGuests } from "../../domain/planning";
import type { QuoteLine } from "../../domain/quote";
import type { Booking, LineItem } from "../../domain/types";
import { Button, Chip, Sheet } from "../../ui/kit";
import { useToast } from "../../ui/toast";
import { CataloguePicker } from "./CataloguePicker";

/** Adds catalogue services to an event that already exists. Nothing is saved until "Add". */
export function EventCatalogue({ b, onClose }: { b: Booking; onClose: () => void }) {
  const ops = useOps();
  const toast = useToast();
  const [fn, setFn] = useState(b.functions.length ? "" : "Whole event");
  const [lines, setLines] = useState<QuoteLine[]>([]);
  const [busy, setBusy] = useState(false);
  if (!fn)
    return (
      <Sheet open onClose={onClose} title="Which function is this for?">
        <div className="flex flex-wrap gap-2 pb-3">
          {[...b.functions.map((f) => f.name), "Whole event"].map((n) => <Chip key={n} onClick={() => setFn(n)}>{n}</Chip>)}
        </div>
        <Button variant="line" onClick={onClose}>Cancel</Button>
      </Sheet>
    );
  async function done() {
    if (busy) return;
    if (!lines.length) return onClose();
    setBusy(true);
    const ok = await ops.update(b, (x) => void x.items.push(...lines.map((i): LineItem => ({ ...i, vstatus: "unassigned" }))), true);
    setBusy(false);
    if (!ok) return;
    toast(`${lines.length} service${lines.length === 1 ? "" : "s"} added`);
    onClose();
  }
  return <CataloguePicker fn={fn} eventType={b.type} guests={itemGuests(b, { fn })} lines={lines} onChange={setLines} onClose={onClose} onDone={done} doneLabel={lines.length ? `Add ${lines.length}` : "Close"} busy={busy} />;
}
