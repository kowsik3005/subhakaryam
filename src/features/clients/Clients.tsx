import { Link2, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { fmtShort, rupees } from "../../domain/format";
import { clientAccount, clientBookings } from "../../domain/ledger";
import { newId } from "../../domain/planning";
import type { Client } from "../../domain/types";
import { PageHead } from "../../layout/Shell";
import { Button, Empty, Pill, Select, cx } from "../../ui/kit";
import { SearchBox, StatStrip, Table, Tabs, useTab } from "../../ui/page";
import { useToast } from "../../ui/toast";
import { EnquiryList } from "../enquiries/Enquiries";
import { ClientSheet } from "./ClientSheet";

const TABS = ["clients", "enquiries"] as const;
type Sort = "recent" | "name" | "value" | "owed";
const digits = (p: string) => (p || "").replace(/\D/g, "").slice(-10);

export default function Clients() {
  const { db, canEdit, put } = useStore();
  const toast = useToast();
  const [tab, setTab] = useTab(TABS);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("recent");
  const [add, setAdd] = useState(false);
  const [linking, setLinking] = useState(false);

  const rows = useMemo(() => list(db, "clients").map((c) => clientAccount(db, c)), [db]);
  const openEnq = list(db, "enquiries").filter((e) => e.status === "new").length;
  // Older events saved before clients existed, with no matching client record.
  const unlinked = useMemo(() => {
    const linked = new Set(list(db, "clients").flatMap((c) => clientBookings(db, c).map((b) => b.id)));
    return list(db, "bookings").filter((b) => !linked.has(b.id) && b.customer?.name);
  }, [db]);
  const needle = q.trim().toLowerCase();
  const shown = rows
    .filter((r) => !needle || [r.client.name, r.client.phone, r.client.email, r.client.address].some((x) => (x || "").toLowerCase().includes(needle)))
    .sort((a, b) => (sort === "name" ? a.client.name.localeCompare(b.client.name) : sort === "value" ? b.contract - a.contract : sort === "owed" ? b.outstanding - a.outstanding : (b.nextDate || b.lastDate || b.client.createdAt).localeCompare(a.nextDate || a.lastDate || a.client.createdAt)));
  const total = (f: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + Math.round(f(r) * 100), 0) / 100;

  /** Creates (or reuses) a client for each unlinked event and links it. Same phone = same client. */
  async function linkAll() {
    setLinking(true);
    const made = new Map<string, Client>();
    let n = 0;
    for (const b of unlinked) {
      const d = digits(b.customer.phone);
      const key = d.length >= 6 ? d : `name:${b.customer.name.trim().toLowerCase()}`;
      let c = made.get(key) || list(db, "clients").find((x) => (d.length >= 6 ? digits(x.phone) === d : !x.phone && x.name.trim().toLowerCase() === b.customer.name.trim().toLowerCase()));
      if (!c) {
        c = { id: newId(), name: b.customer.name.trim(), phone: (b.customer.phone || "").trim(), email: "", address: b.customer.address || "", notes: "", createdAt: b.createdAt || new Date().toISOString() };
        if (!(await put("clients", c, { quiet: true }))) break;
      }
      made.set(key, c);
      if (await put("bookings", { ...structuredClone(b), clientId: c.id }, { quiet: true })) n++;
    }
    setLinking(false);
    toast(`${n} event${n === 1 ? "" : "s"} linked to clients`);
  }

  return (
    <div className="animate-in">
      <PageHead
        title="Clients"
        sub={`${rows.length} clients`}
        action={
          canEdit && (
            <Button onClick={() => setAdd(true)}>
              <Plus /> Add client
            </Button>
          )
        }
      />
      <div className="px-4 sm:px-6">
        <StatStrip
          items={[
            { label: "Total business", value: total((r) => r.contract), sub: "confirmed events" },
            { label: "Received", value: total((r) => r.received) },
            { label: "Outstanding", value: total((r) => r.outstanding), tone: total((r) => r.outstanding) > 0 ? "warn" : undefined, sub: `${rows.filter((r) => r.outstanding > 0).length} clients owe` },
            { label: "Repeat clients", value: `${rows.filter((r) => r.events.filter((e) => !e.b.draft).length > 1).length}`, sub: "more than one event" },
          ]}
        />
      </div>
      <Tabs
        label="Client sections"
        value={tab}
        onChange={setTab}
        tabs={[
          ["clients", "Clients"],
          [
            "enquiries",
            <>
              Enquiries {openEnq > 0 && <span className="rounded-full bg-brand px-1.5 text-[11px] font-semibold leading-[18px] text-onbrand">{openEnq}</span>}
            </>,
          ],
        ]}
      />
      {tab === "enquiries" ? (
        <EnquiryList />
      ) : (
        <div className="px-4 pb-8 pt-4 sm:px-6">
          {canEdit && unlinked.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-raised px-3.5 py-2.5 text-sm">
              <Link2 className="h-4 w-4 text-soft" />
              <span className="min-w-0 flex-1">{unlinked.length} older event{unlinked.length === 1 ? " isn't" : "s aren't"} linked to a client yet.</span>
              <Button size="sm" variant="line" disabled={linking} onClick={linkAll}>
                {linking ? "Linking…" : "Link them"}
              </Button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <SearchBox className="min-w-[200px] flex-1" value={q} onChange={setQ} placeholder="Search name, phone, email" />
            <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort clients" className="w-auto">
              <option value="recent">Recent activity</option>
              <option value="name">Name A–Z</option>
              <option value="value">Highest value</option>
              <option value="owed">Most outstanding</option>
            </Select>
          </div>
          <div className="mt-3">
            {!shown.length ? (
              <Empty>{rows.length ? "No clients match." : "Clients are added automatically when you create an event, or add one here."}</Empty>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-2 md:hidden">
                  {shown.map((r) => (
                    <Link key={r.client.id} to={`/client/${r.client.id}`} className="card flex min-w-0 items-center gap-3 p-3.5">
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-[15px] font-semibold">{r.client.name}</b>
                        <span className="block truncate text-[13px] text-soft">
                          {r.client.phone || "No phone"} · {r.events.length} event{r.events.length === 1 ? "" : "s"}
                        </span>
                      </span>
                      <span className="text-right">
                        <b className="tabular block text-sm font-semibold">{rupees(r.contract)}</b>
                        {r.outstanding > 0 && <span className="tabular block text-xs text-warn">{rupees(r.outstanding)} due</span>}
                      </span>
                    </Link>
                  ))}
                </div>
                <div className="card hidden overflow-hidden md:block">
                  <Table head={["Client", "Phone", "Events", "Next / last event", "Total value", "Received", "Outstanding"]} right={[2, 4, 5, 6]}>
                    {shown.map((r) => (
                      <tr key={r.client.id} className="border-b border-line last:border-0 hover:bg-raised/60">
                        <td className="px-3 py-2.5">
                          <Link to={`/client/${r.client.id}`} className="font-medium hover:underline">
                            {r.client.name}
                          </Link>
                          {r.client.email && <span className="block text-xs text-mute">{r.client.email}</span>}
                        </td>
                        <td className="px-3 py-2.5 text-soft">{r.client.phone || "—"}</td>
                        <td className="tabular px-3 py-2.5 text-right">{r.events.length}</td>
                        <td className="px-3 py-2.5 text-soft">{r.nextDate ? <Pill tone="info">Next {fmtShort(r.nextDate)}</Pill> : r.lastDate ? `Last ${fmtShort(r.lastDate)}` : "—"}</td>
                        <td className="tabular px-3 py-2.5 text-right">{rupees(r.contract)}</td>
                        <td className="tabular px-3 py-2.5 text-right">{rupees(r.received)}</td>
                        <td className={cx("tabular px-3 py-2.5 text-right font-medium", r.outstanding > 0 && "text-warn")}>{r.outstanding > 0 ? rupees(r.outstanding) : "—"}</td>
                      </tr>
                    ))}
                  </Table>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {add && <ClientSheet id="" onClose={() => setAdd(false)} />}
    </div>
  );
}
