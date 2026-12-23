import { Copy, FileText, MessageCircle, UserPlus } from "lucide-react";
import { useStore } from "../../data/store";
import { rupees, waLink } from "../../domain/format";
import { bookingTotal } from "../../domain/money";
import type { Booking } from "../../domain/types";
import { trackingUrl } from "../../lib/env";
import { Button, Input, LinkButton, Sheet } from "../../ui/kit";
import { useToast } from "../../ui/toast";

/** Right after the client agrees: the tracking link, then what to do next, in order. */
export function ConfirmedSheet({ b, onClose, onAgreement, onVendors }: { b: Booking; onClose: () => void; onAgreement: () => void; onVendors: () => void }) {
  const { db } = useStore();
  const toast = useToast();
  const link = trackingUrl(b.trackToken);
  const open = b.items.filter((i) => (i.cat === "Hall" ? !i.hallId : !i.vendorId)).length;
  return (
    <Sheet open onClose={onClose} title="Event confirmed" sub={`${b.customer.name} · ${rupees(bookingTotal(b))}`} footer={<Button variant="line" className="flex-1" onClick={onClose}>Close</Button>}>
      <div className="grid gap-5">
        <section className="grid gap-2">
          <h3 className="text-sm font-semibold">1. Send the live tracking link</h3>
          <Input readOnly value={link} aria-label="Tracking link" className="text-xs" onFocus={(e) => e.target.select()} />
          <div className="flex flex-wrap gap-2">
            <LinkButton variant="success" target="_blank" rel="noopener" href={waLink(b.customer.phone, `Namaskaram ${b.customer.name} garu, your ${b.type || "event"} with ${db.settings.name} is confirmed. Follow every step here: ${link}`)}><MessageCircle /> Send on WhatsApp</LinkButton>
            <Button variant="line" onClick={() => navigator.clipboard.writeText(link).then(() => toast("Link copied"), () => toast("Select the link and copy it", true))}><Copy /> Copy</Button>
          </div>
          <p className="text-xs text-mute">They see services, progress and payments. They never see your costs or margins.</p>
        </section>
        <section className="grid gap-2 border-t border-line pt-4">
          <h3 className="text-sm font-semibold">2. Fix the final amounts</h3>
          <Button variant="line" className="justify-self-start" onClick={onAgreement}><FileText /> Prepare the agreement</Button>
        </section>
        <section className="grid gap-2 border-t border-line pt-4">
          <h3 className="text-sm font-semibold">3. Assign vendors</h3>
          <p className="text-sm text-soft">{open ? `${open} service${open === 1 ? "" : "s"} without anyone assigned.` : "Every service has someone assigned."}</p>
          {open > 0 && <Button variant="line" className="justify-self-start" onClick={onVendors}><UserPlus /> Go to vendors</Button>}
        </section>
      </div>
    </Sheet>
  );
}
