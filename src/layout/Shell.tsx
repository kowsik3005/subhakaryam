import { CalendarDays, Coins, Home, Inbox, Plus, Settings, Users } from "lucide-react";
import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useStore } from "../data/store";
import { cx } from "../ui/kit";

const NAV = [
  { to: "/", label: "Today", icon: Home, end: true },
  { to: "/events", label: "Events", icon: CalendarDays },
  { to: "/enquiries", label: "Enquiries", icon: Inbox },
  { to: "/money", label: "Money", icon: Coins },
  { to: "/people", label: "People", icon: Users },
  { to: "/settings", label: "Settings", icon: Settings },
];
const MOBILE = ["/", "/events", "+", "/money", "/people"];

function Mark() {
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden="true">
      <circle cx="20" cy="20" r="19" fill="#b3122e" />
      <path d="M20 8c4 6 4 10 0 14-4-4-4-8 0-14z" fill="#f4b400" />
      <path d="M11 26h18l-2 5H13z" fill="#f4b400" />
    </svg>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { repo, db } = useStore();
  const loc = useLocation();
  const newEnq = Object.values(db.enquiries).filter((e) => e.status === "new").length;
  const inWizard = loc.pathname.startsWith("/new");
  return (
    <div className="min-h-screen lg:pl-64">
      {repo.mode === "demo" && (
        <div className="sticky top-0 z-30 flex items-center justify-center gap-3 bg-gold px-4 py-1.5 text-center text-[13px] font-bold text-[#22140f] lg:ml-0">
          Demo mode: data is saved only in this browser.
          <button className="underline underline-offset-2" onClick={() => repo.reset?.()}>
            Reset demo
          </button>
        </div>
      )}

      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-line bg-surface px-4 py-6 lg:flex">
        <div className="mb-8 flex items-center gap-3 px-2">
          <Mark />
          <div>
            <b className="block font-display text-xl leading-none">Nandan Events</b>
            <span className="text-xs font-semibold text-soft">Management desk</span>
          </div>
        </div>
        <NavLink to="/new" className="mb-6 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-bold text-white shadow-[0_6px_16px_-6px_rgb(var(--brand)/.6)] transition hover:brightness-110">
          <Plus className="h-4 w-4" /> New booking
        </NavLink>
        <nav className="grid gap-1" aria-label="Main">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cx("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition", isActive || (to === "/events" && loc.pathname.startsWith("/event/")) ? "bg-brand-soft text-brand-ink" : "text-soft hover:bg-raised hover:text-ink")
              }
            >
              <Icon className="h-[18px] w-[18px]" />
              <span className="flex-1">{label}</span>
              {to === "/enquiries" && newEnq > 0 && <span className="rounded-full bg-brand px-2 text-xs font-bold text-white">{newEnq}</span>}
            </NavLink>
          ))}
        </nav>
        <p className="mt-auto px-2 text-xs text-mute">{repo.mode === "live" ? "Live · changes sync between the team" : "Demo data"}</p>
      </aside>

      <main className={cx("mx-auto max-w-6xl pb-28 lg:pb-12", inWizard && "pb-32")}>{children}</main>

      {!inWizard && (
        <nav className="fixed inset-x-0 bottom-0 z-30 flex h-[calc(72px+env(safe-area-inset-bottom))] items-start justify-around border-t border-line bg-surface/95 px-2 pb-[env(safe-area-inset-bottom)] pt-2 backdrop-blur lg:hidden" aria-label="Main">
          {MOBILE.map((to) => {
            if (to === "+")
              return (
                <NavLink key="+" to="/new" aria-label="New booking" className="-mt-6 grid h-14 w-14 place-items-center rounded-2xl bg-brand text-white shadow-[0_8px_20px_rgb(var(--brand)/.4)]">
                  <Plus className="h-7 w-7" />
                </NavLink>
              );
            const n = NAV.find((x) => x.to === to)!;
            return (
              <NavLink
                key={to}
                to={to}
                end={n.end}
                className={({ isActive }) => cx("flex min-w-14 flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[11.5px] font-semibold", isActive || (to === "/events" && loc.pathname.startsWith("/event/")) ? "text-brand" : "text-soft")}
              >
                <n.icon className="h-6 w-6" />
                {n.label}
              </NavLink>
            );
          })}
        </nav>
      )}
    </div>
  );
}

export function PageHead({ kicker, title, sub, action }: { kicker?: ReactNode; title: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end gap-3 px-4 pb-2 pt-6 sm:px-6 lg:pt-10">
      <div className="min-w-0 flex-1">
        {kicker && <p className="text-sm font-semibold text-soft">{kicker}</p>}
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight sm:text-[32px]">{title}</h1>
        {sub && <p className="mt-1 text-soft">{sub}</p>}
      </div>
      {action}
    </header>
  );
}
