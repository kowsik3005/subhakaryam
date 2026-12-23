import { CheckCircle2, FileText, MessageCircle, Pencil } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useOps } from "../../data/ops";
import { useStore } from "../../data/store";
import { fmtDate, rupees, waLink } from "../../domain/format";
import { bookingTotal } from "../../domain/money";
import { byFunction, estimateRange, quoteText } from "../../domain/quote";
import type { Booking } from "../../domain/types";
import { quotePdf } from "../../pdf/pdf";
import { Button, LinkButton, cx } from "../../ui/kit";
import { useToast } from "../../ui/toast";

/** Shown on an event that is still a quote: give the estimate, change it, or confirm the event. */
export function QuoteCard({ b, onConfirmed }: { b: Booking; onConfirmed: () => void }) {
  const { db, canEdit } = useStore();
  const ops = useOps();
  const toast = useToast();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const total = bookingTotal(b);
  const [lo, hi] = estimateRange(total);
  const q = b.agreement;
  const changed = !!q.quotedAt && q.quotedTotal !== total;
  return (
    <section className="rounded-xl border border-gold/60 bg-surface p-4 shadow-card">
      <span className="text-xs font-medium uppercase tracking-wide text-mute">Quote, not confirmed yet</span>
      <b className="tabular mt-0.5 block font-display text-[26px] font-semibold leading-tight">About {rupees(total)}</b>
      <span className="tabular block text-[13px] text-soft">{total ? `Between ${rupees(lo)} and ${rupees(hi)}, depending on final choices` : "Add services to get an estimate"}</span>
      {byFunction(b).length > 1 && (
        <ul className="tabular mt-3 grid gap-1 border-t border-line pt-2 text-sm">
          {byFunction(b).map((g) => (
            <li key={g.name} className="flex justify-between gap-3"><span className="text-soft">{g.name} ({g.items.length})</span><b className="font-medium">{rupees(g.total)}</b></li>
          ))}
        </ul>
      )}
      {q.quotedAt && (
        <p className={cx("mt-3 rounded-lg px-3 py-2 text-[13px]", changed ? "bg-warn-soft text-warn" : "bg-raised text-soft")}>
          {changed ? `The client has ${rupees(q.quotedTotal)} from ${fmtDate(q.quotedAt)}. It is ${rupees(total)} now, so send it again.` : `Given to the client on ${fmtDate(q.quotedAt)}.`}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {canEdit && <Button variant="line" onClick={() => nav(`/new?edit=${b.id}`)}><Pencil /> Change services</Button>}
        <Button variant="line" disabled={!total} onClick={() => quotePdf(db, b).then(() => (canEdit ? ops.markQuoted(b) : undefined), () => toast("PDF could not be made", true))}><FileText /> Quote PDF</Button>
        {!!total && <LinkButton variant="success" target="_blank" rel="noopener" href={waLink(b.customer.phone, quoteText(b, db.settings))} onClick={() => canEdit && ops.markQuoted(b)}><MessageCircle /> Send on WhatsApp</LinkButton>}
      </div>
      {canEdit && (
        <div className="mt-3 border-t border-line pt-3">
          <Button
            wide
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const ok = await ops.confirmDraft(b);
              setBusy(false);
              if (ok) onConfirmed();
            }}
          >
            <CheckCircle2 /> Client agreed: confirm the event
          </Button>
          <p className="mt-1.5 text-xs text-mute">This opens the client's tracking link. Until then the event isn't counted in your totals.</p>
        </div>
      )}
    </section>
  );
}
