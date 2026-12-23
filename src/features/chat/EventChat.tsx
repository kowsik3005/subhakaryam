import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useStore } from "../../data/store";
import { eventThreads, linkOf, linkState, LINK_STATE } from "../../domain/chat";
import type { Booking } from "../../domain/types";
import { Card, Chip, Pill } from "../../ui/kit";
import { ChatBox } from "./ChatBox";
import { JobLinkButton } from "./JobLinkButton";

/** All chats of one event in one place: the client first, then each vendor. */
export function EventChat({ b }: { b: Booking }) {
  const { db } = useStore();
  const [params] = useSearchParams();
  const threads = eventThreads(db, b);
  const [pick, setPick] = useState<string | null>(params.get("chat"));
  const t = threads.find((x) => x.vendorId === pick) || threads.find((x) => x.unread) || threads[0];
  const link = t.vendorId ? linkOf(db, b.id, t.vendorId) : undefined;
  const st = t.vendorId ? LINK_STATE[linkState(b, t.vendorId, link)] : null;
  return (
    <Card>
      <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Choose a chat">
        {threads.map((x) => (
          <Chip key={x.key} active={x.key === t.key} onClick={() => setPick(x.vendorId)}>
            {x.vendorId ? x.name : `Client: ${x.name}`}{x.unread > 0 && ` (${x.unread} new)`}
          </Chip>
        ))}
      </div>
      {st && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Pill tone={st.tone}>{st.label}</Pill>
          <span className="flex-1" />
          <JobLinkButton b={b} vendorId={t.vendorId} />
        </div>
      )}
      <ChatBox key={t.key} t={t} className="[&>[role=log]]:max-h-[360px]" />
    </Card>
  );
}
