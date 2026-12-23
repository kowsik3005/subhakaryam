import { MessageCircle } from "lucide-react";
import { useMemo } from "react";
import { useOps } from "../../data/ops";
import { useStore } from "../../data/store";
import { chatOpen, linkOf } from "../../domain/chat";
import { waLink } from "../../domain/format";
import { newTrackToken } from "../../domain/planning";
import type { Booking } from "../../domain/types";
import { jobUrl } from "../../lib/env";
import { Button, LinkButton } from "../../ui/kit";
import { useToast } from "../../ui/toast";

/**
 * The vendor's private link for this event. The code is made before the tap, so WhatsApp can open
 * straight away while the link is being saved.
 */
export function useJobLink(b: Booking, vendorId: string) {
  const { db, repo } = useStore();
  const ops = useOps();
  // A new code per vendor: the service form can switch vendors while it is open.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fresh = useMemo(newTrackToken, [b.id, vendorId]);
  const has = linkOf(db, b.id, vendorId);
  const on = repo.features.chat && !!vendorId && vendorId !== "self" && !b.draft && b.status === "active";
  return { on, url: on ? jobUrl(has?.token || fresh) : "", save: async () => !on || !!has || ops.addVendorLink(b, vendorId, fresh) };
}

export function JobLinkButton({ b, vendorId, primary }: { b: Booking; vendorId: string; primary?: boolean }) {
  const { db, canEdit } = useStore();
  const toast = useToast();
  const link = useJobLink(b, vendorId);
  const v = db.vendors[vendorId];
  if (!link.on || !canEdit || !v || !chatOpen(b, vendorId)) return null;
  const label = linkOf(db, b.id, vendorId) ? "Send job link again" : "Send job link";
  if (!v.phone)
    return (
      <Button size="sm" variant="line" onClick={async () => { if (await link.save()) navigator.clipboard.writeText(link.url).then(() => toast("Link copied. Add this vendor's phone number to send it on WhatsApp."), () => toast("Could not copy the link", true)); }}>
        Copy job link
      </Button>
    );
  return (
    <LinkButton size="sm" variant={primary ? "success" : "line"} target="_blank" rel="noopener" href={waLink(v.phone, `Namaskaram ${v.name} garu. ${db.settings.name} has work for you. See the date, place and amount, and tap to confirm: ${link.url}`)} onClick={() => void link.save()}>
      <MessageCircle /> {label}
    </LinkButton>
  );
}
