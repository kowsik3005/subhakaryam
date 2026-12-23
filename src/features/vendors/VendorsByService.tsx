import { useState } from "react";
import { Link } from "react-router-dom";
import { list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { SERVICE_GROUPS, SERVICES, vendorFit } from "../../domain/catalogue";
import { Chip, Pill, cx } from "../../ui/kit";

/** Catalogue services in groups, each with the vendors who do it. Shows where we have nobody. */
export function VendorsByService() {
  const { db, repo } = useStore();
  const [group, setGroup] = useState("");
  const vendors = list(db, "vendors").sort((a, b) => Number(a.backup) - Number(b.backup) || b.score - a.score);
  const exact = repo.features.vendorServices;
  // Halls have their own tab; free services need nobody.
  const groups = SERVICE_GROUPS.filter((g) => g.id !== "hall" && (!group || g.id === group));
  const chip = (v: (typeof vendors)[number], sure: boolean) => (
    <Link key={v.id} to={`/vendor/${v.id}`} className={cx("rounded-full border px-2.5 py-1 text-[12.5px] font-medium hover:border-gold", sure ? "border-ok/40 bg-ok-soft text-ok" : "border-line bg-surface text-soft")}>
      {v.name}{v.backup ? " (backup)" : ""}
    </Link>
  );
  return (
    <div className="px-4 pb-8 pt-4 sm:px-6">
      <p className="mb-3 text-sm text-soft">{exact ? "Green vendors are marked as giving that service. Grey ones are in the same trade: open them to tick what they do." : "Vendors in the same trade as each service."}</p>
      <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
        <Chip active={!group} onClick={() => setGroup("")}>All</Chip>
        {SERVICE_GROUPS.filter((g) => g.id !== "hall").map((g) => <Chip key={g.id} active={group === g.id} onClick={() => setGroup(group === g.id ? "" : g.id)}>{g.title}</Chip>)}
      </div>
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
        {groups.map((g) => (
          <section key={g.id} className="card min-w-0 p-4">
            <h2 className="mb-1 text-[15px] font-semibold">{g.title}</h2>
            {SERVICES.filter((s) => s.group === g.id && s.prices[1] > 0).map((s) => {
              const sure = vendors.filter((v) => vendorFit(v, s.id, s.cat) === 2);
              const maybe = vendors.filter((v) => vendorFit(v, s.id, s.cat) === 1);
              return (
                <div key={s.id} className="grid gap-1.5 border-t border-line py-2.5 sm:grid-cols-[180px_1fr] sm:items-center">
                  <span className="text-sm">{s.name}</span>
                  <span className="flex flex-wrap gap-1.5">
                    {sure.map((v) => chip(v, true))}
                    {maybe.map((v) => chip(v, false))}
                    {!sure.length && !maybe.length && <Pill tone="warn">No vendor yet</Pill>}
                  </span>
                </div>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}
