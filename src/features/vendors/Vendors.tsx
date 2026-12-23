import { Building2, CalendarSearch, Plus, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { holdOf, list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { fmtShort, rupees, today } from "../../domain/format";
import { vendorMissing } from "../../domain/catalogue";
import { payeeAccount } from "../../domain/ledger";
import type { Vendor } from "../../domain/types";
import { PageHead } from "../../layout/Shell";
import { Button, Chip, Empty, Input, Pill, Select, cx } from "../../ui/kit";
import { SearchBox, StatStrip, Table, Tabs, useTab } from "../../ui/page";
import { VendorsByService } from "./VendorsByService";
import { HallSheet, VendorSheet } from "./sheets";

const TABS = ["vendors", "services", "halls"] as const;
type Sort = "name" | "owed" | "rating" | "used";

export default function Vendors() {
  const { db, repo, canEdit } = useStore();
  const missing = (v: Vendor) => vendorMissing(v, repo.features.vendorServices);
  const [tab, setTab] = useTab(TABS);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [sort, setSort] = useState<Sort>("name");
  const [edit, setEdit] = useState<{ kind: "vendor" | "hall"; id: string } | null>(null);
  const [on, setOn] = useState(today());

  const vendors = useMemo(() => list(db, "vendors").map((v) => ({ v, a: payeeAccount(db, v.id, "vendor") })), [db]);
  const halls = useMemo(() => list(db, "halls").map((h) => ({ h, a: payeeAccount(db, h.id, "hall") })), [db]);
  const cats = [...new Set(vendors.map((x) => x.v.cat || "Other"))].sort();
  const needle = q.trim().toLowerCase();
  const vRows = vendors
    .filter(({ v }) => (!cat || (v.cat || "Other") === cat) && (!needle || [v.name, v.phone, v.cat, v.area, v.contact].some((x) => (x || "").toLowerCase().includes(needle))))
    .sort((x, y) => (sort === "owed" ? y.a.balance - x.a.balance : sort === "rating" ? (y.v.score || 0) - (x.v.score || 0) : sort === "used" ? y.a.events.length - x.a.events.length : 0) || x.v.name.localeCompare(y.v.name));
  const hRows = halls.filter(({ h }) => !needle || [h.name, h.area, h.contact, h.phone].some((x) => (x || "").toLowerCase().includes(needle))).sort((x, y) => x.h.area.localeCompare(y.h.area) || x.h.name.localeCompare(y.h.name));
  const all = [...vendors.map((x) => x.a), ...halls.map((x) => x.a)];
  const owed = all.reduce((s, a) => s + Math.round(a.balance * 100), 0) / 100;
  const paid = all.reduce((s, a) => s + Math.round(a.paid * 100), 0) / 100;

  return (
    <div className="animate-in">
      <PageHead
        title="Vendors"
        sub={`${vendors.length} vendors · ${halls.length} halls`}
        action={
          canEdit && (
            <Button onClick={() => setEdit({ kind: tab === "halls" ? "hall" : "vendor", id: "" })}>
              <Plus /> Add {tab === "halls" ? "hall" : "vendor"}
            </Button>
          )
        }
      />
      <div className="px-4 sm:px-6">
        <StatStrip
          items={[
            { label: "Paid to vendors and halls", value: paid, sub: "all confirmed events" },
            { label: "Still to pay", value: owed, tone: owed > 0 ? "warn" : undefined, sub: `${all.filter((a) => a.balance > 0).length} with a balance` },
            { label: "Booked for upcoming events", value: `${all.filter((a) => a.upcoming > 0).length}`, sub: "vendors and halls" },
          ]}
        />
      </div>
      <Tabs
        label="Vendor sections"
        value={tab}
        onChange={setTab}
        tabs={[
          ["vendors", `Vendors (${vendors.length})`],
          ["services", "Who does what"],
          ["halls", `Halls (${halls.length})`],
        ]}
      />
      {tab !== "services" && <div className="flex flex-wrap items-center gap-2 px-4 pt-4 sm:px-6">
        <SearchBox className="min-w-[200px] flex-1" value={q} onChange={setQ} placeholder={tab === "halls" ? "Search halls or areas" : "Search name, phone, category"} />
        {tab === "vendors" && (
          <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort vendors" className="w-auto">
            <option value="name">Name A–Z</option>
            <option value="owed">Most owed</option>
            <option value="rating">Highest rated</option>
            <option value="used">Most used</option>
          </Select>
        )}
      </div>}

      {tab === "services" ? (
        <VendorsByService />
      ) : tab === "vendors" ? (
        <>
          {cats.length > 1 && (
            <div className="flex gap-1.5 overflow-x-auto px-4 pt-3 sm:px-6">
              <Chip active={!cat} onClick={() => setCat("")}>
                All
              </Chip>
              {cats.map((c) => (
                <Chip key={c} active={cat === c} onClick={() => setCat(cat === c ? "" : c)}>
                  {c}
                </Chip>
              ))}
            </div>
          )}
          <div className="px-4 pb-8 pt-3 sm:px-6">
            {!vRows.length ? (
              <Empty>{vendors.length ? "No vendors match." : "Add the vendors you work with: decorators, photographers, caterers, sound, transport…"}</Empty>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-2 md:hidden">
                  {vRows.map(({ v, a }) => (
                    <Link key={v.id} to={`/vendor/${v.id}`} className="card flex min-w-0 items-center gap-3 p-3.5">
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-[15px] font-semibold">{v.name}</b>
                        <span className="block truncate text-[13px] text-soft">
                          {v.cat || "Other"}
                          {v.phone ? ` · ${v.phone}` : ""} · {a.events.length} event{a.events.length === 1 ? "" : "s"}
                        </span>
                      </span>
                      {a.balance > 0 ? <Pill tone="warn">owe {rupees(a.balance)}</Pill> : a.upcoming > 0 ? <Pill tone="info">{a.upcoming} upcoming</Pill> : null}
                    </Link>
                  ))}
                </div>
                <div className="card hidden overflow-hidden md:block">
                  <Table head={["Vendor", "Category", "Contact", "Rating", "Events", "Agreed", "Paid", "Balance"]} right={[3, 4, 5, 6, 7]}>
                    {vRows.map(({ v, a }) => (
                      <tr key={v.id} className="border-b border-line last:border-0 hover:bg-raised/60">
                        <td className="px-3 py-2.5">
                          <Link to={`/vendor/${v.id}`} className="font-medium hover:underline">
                            {v.name}
                          </Link>
                          {v.backup && <Pill className="ml-1.5">Backup</Pill>}
                          {v.area && <span className="block text-xs text-mute">{v.area}</span>}
                          {missing(v).length > 0 && canEdit && (
                            <button type="button" className="block text-left text-xs text-warn hover:underline" onClick={() => setEdit({ kind: "vendor", id: v.id })}>
                              Add {missing(v).join(", ")}
                            </button>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-soft">{v.cat || "Other"}</td>
                        <td className="px-3 py-2.5 text-soft">
                          {v.contact && <span className="block">{v.contact}</span>}
                          {v.phone || "—"}
                        </td>
                        <td className="tabular px-3 py-2.5 text-right">{v.score ? <span className="inline-flex items-center gap-1"><Star className="h-3 w-3 text-mute" />{v.score}</span> : "—"}</td>
                        <td className="tabular px-3 py-2.5 text-right">
                          {a.events.length}
                          {a.upcoming > 0 && <span className="block text-xs text-mute">{a.upcoming} upcoming</span>}
                        </td>
                        <td className="tabular px-3 py-2.5 text-right">{rupees(a.agreed)}</td>
                        <td className="tabular px-3 py-2.5 text-right">{rupees(a.paid)}</td>
                        <td className={cx("tabular px-3 py-2.5 text-right font-medium", a.balance > 0 && "text-warn")}>{a.balance > 0 ? rupees(a.balance) : a.overpaid > 0 ? <span className="text-info">+{rupees(a.overpaid)} extra</span> : "—"}</td>
                      </tr>
                    ))}
                  </Table>
                </div>
              </>
            )}
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 gap-3 px-4 pb-8 pt-3 sm:px-6 md:grid-cols-2">
          <div className="card flex flex-wrap items-center gap-3 p-4 md:col-span-2">
            <CalendarSearch className="h-5 w-5 text-soft" />
            <b className="text-sm font-medium">Which halls are free on</b>
            <Input type="date" value={on} onChange={(e) => setOn(e.target.value)} className="w-auto" aria-label="Date to check" />
            <span className="text-sm text-soft">
              {halls.filter(({ h }) => !holdOf(db, h.id, on)).length} of {halls.length} free
            </span>
          </div>
          {!hRows.length && (
            <div className="md:col-span-2">
              <Empty>{halls.length ? "No halls match." : "Add the halls you work with."}</Empty>
            </div>
          )}
          {hRows.map(({ h, a }) => {
            const hold = on ? holdOf(db, h.id, on) : undefined;
            const who = hold ? db.bookings[hold.bookingId] : undefined;
            return (
              <Link key={h.id} to={`/vendor/${h.id}`} className="card flex min-w-0 items-start gap-3 p-4 transition hover:shadow-pop">
                <span className="grid h-10 w-10 flex-none place-items-center rounded-lg bg-raised text-soft">
                  <Building2 className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start gap-2">
                    <b className="min-w-0 flex-1 truncate font-semibold">{h.name}</b>
                    <Pill tone={hold ? (hold.state === "booked" ? "bad" : "warn") : "ok"}>{hold ? (hold.state === "booked" ? "Booked" : "Held") : "Free"}</Pill>
                  </span>
                  <span className="block text-sm text-soft">
                    {[h.area, h.capacity ? `up to ${h.capacity}` : "", h.ac, /^\d+$/.test(h.rent.trim()) ? `${rupees(Number(h.rent))} rent` : h.rent].filter(Boolean).join(" · ")}
                  </span>
                  {who && <span className="mt-1 block text-xs text-soft">On {fmtShort(on)}: {who.customer?.name} ({who.code})</span>}
                  <span className="mt-1 block text-xs text-mute">
                    {a.events.length} event{a.events.length === 1 ? "" : "s"}
                    {a.balance > 0 && <span className="text-warn"> · owe {rupees(a.balance)}</span>}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      )}
      {edit?.kind === "vendor" && <VendorSheet id={edit.id} onClose={() => setEdit(null)} />}
      {edit?.kind === "hall" && <HallSheet id={edit.id} onClose={() => setEdit(null)} />}
    </div>
  );
}
