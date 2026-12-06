import {
  BarChart3,
  CalendarDays,
  ChevronsLeft,
  ChevronsRight,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Package,
  Plus,
  Settings,
  Store,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useStore } from "../data/store";
import { ROLE_INFO } from "../domain/constants";
import { QuickProvider, useQuick } from "../features/quick/QuickActions";
import { Sheet, cx } from "../ui/kit";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  /** Other paths that belong to this section (detail pages, old URLs). */
  also?: string[];
}

export const NAV: NavItem[] = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/events", label: "Events", icon: CalendarDays, also: ["/event/", "/new"] },
  { to: "/clients", label: "Clients", icon: Users, also: ["/client/", "/enquiries"] },
  { to: "/vendors", label: "Vendors", icon: Store, also: ["/vendor/", "/people"] },
  { to: "/services", label: "Services & Packages", icon: Package },
  { to: "/finance", label: "Finance", icon: Wallet, also: ["/money"] },
  { to: "/tasks", label: "Tasks & Operations", icon: ListChecks },
  { to: "/reports", label: "Reports", icon: BarChart3 },
  { to: "/settings", label: "Settings", icon: Settings },
];
const MOBILE_MAIN = ["/", "/events", "/finance"];

const inSection = (n: NavItem, path: string) => (n.end ? path === n.to : path.startsWith(n.to)) || !!n.also?.some((a) => path.startsWith(a));
const nav = (to: string) => NAV.find((x) => x.to === to)!;

function Mark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cx("flex-none", className)} aria-hidden="true">
      <rect width="40" height="40" rx="10" fill="rgb(var(--brand))" />
      <path d="M20 8.5c3.6 5.4 3.6 9 0 12.6-3.6-3.6-3.6-7.2 0-12.6z" fill="#f4b400" />
      <path d="M11.5 25.5h17l-1.9 5h-13.2z" fill="#f4b400" />
    </svg>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <QuickProvider>
      <Frame>{children}</Frame>
    </QuickProvider>
  );
}

function readCollapsed() {
  try {
    return localStorage.getItem("ne-nav-collapsed") === "1";
  } catch {
    return false;
  }
}

function Frame({ children }: { children: ReactNode }) {
  const { repo, db, member, role, me, canEdit } = useStore();
  const quick = useQuick();
  const loc = useLocation();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [more, setMore] = useState(false);
  const newEnq = Object.values(db.enquiries).filter((e) => e.status === "new").length;
  const inWizard = loc.pathname.startsWith("/new");
  useEffect(() => setMore(false), [loc.pathname]);
  const toggle = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem("ne-nav-collapsed", c ? "0" : "1");
      } catch {
        /* per-browser convenience only */
      }
      return !c;
    });
  const badge = (to: string) => (to === "/clients" ? newEnq : 0);
  const who = member?.name || me || member?.email || "";

  return (
    <div className={cx("min-h-screen transition-[padding] duration-200", collapsed ? "lg:pl-16" : "lg:pl-60")}>
      {repo.mode === "demo" && (
        <div className="sticky top-0 z-30 flex items-center justify-center gap-3 bg-gold px-4 py-1.5 text-center text-[13px] font-semibold text-[#22140f]">
          Demo mode: data is saved only in this browser.
          <button className="underline underline-offset-2" onClick={() => repo.reset?.()}>
            Reset demo
          </button>
        </div>
      )}

      <aside className={cx("fixed inset-y-0 left-0 z-20 hidden flex-col border-r border-line bg-surface py-4 transition-[width] duration-200 lg:flex", collapsed ? "w-16 px-2.5" : "w-60 px-3")}>
        <div className={cx("mb-5 flex items-center gap-2.5", collapsed ? "justify-center" : "px-1.5")}>
          <Mark />
          {!collapsed && (
            <div className="min-w-0">
              <b className="block truncate text-[15px] font-semibold leading-tight tracking-tight">{db.settings.name || "Nandan Events"}</b>
              <span className="block text-xs text-mute">Business desk</span>
            </div>
          )}
        </div>
        <button type="button" onClick={quick.menu} title="Quick add" className={cx(!canEdit && "!hidden", "mb-4 flex min-h-9 items-center justify-center gap-2 rounded-lg bg-ink text-sm font-semibold text-bg transition hover:opacity-90")}>
          <Plus className="h-4 w-4" />
          {!collapsed && "Quick add"}
        </button>
        <nav className="grid grid-cols-1 gap-0.5" aria-label="Main">
          {NAV.map((n) => {
            const active = inSection(n, loc.pathname);
            const count = badge(n.to);
            return (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                title={collapsed ? n.label : undefined}
                className={cx(
                  "relative flex items-center gap-2.5 rounded-md py-[7px] text-[13.5px] font-medium transition",
                  collapsed ? "justify-center px-0" : "px-2.5",
                  active ? "bg-raised text-ink" : "text-soft hover:bg-raised/70 hover:text-ink",
                )}
              >
                <n.icon className={cx("h-[17px] w-[17px] flex-none", active ? "text-ink" : "text-mute")} />
                {!collapsed && <span className="flex-1 truncate">{n.label}</span>}
                {count > 0 && (collapsed ? <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand" /> : <span className="rounded bg-brand px-1.5 text-[11px] font-semibold text-white">{count}</span>)}
              </NavLink>
            );
          })}
        </nav>
        <div className="mt-auto grid grid-cols-1 gap-1">
          {!collapsed && who && (
            <div className="px-2.5 py-2">
              <b className="block truncate text-[13px] font-semibold">{who}</b>
              <span className="block text-xs text-mute">
                {ROLE_INFO[role].label}
                {repo.mode === "live" ? " · live" : " · demo"}
              </span>
            </div>
          )}
          <button type="button" onClick={toggle} title={collapsed ? "Expand sidebar" : "Collapse sidebar"} className={cx("flex items-center gap-2.5 rounded-md py-[7px] text-[13px] text-mute hover:bg-raised hover:text-ink", collapsed ? "justify-center" : "px-2.5")}>
            {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
            {!collapsed && "Collapse"}
          </button>
        </div>
      </aside>

      <main className={cx("mx-auto max-w-6xl pb-28 lg:pb-12", inWizard && "pb-32")}>{children}</main>

      {!inWizard && (
        <nav className="fixed inset-x-0 bottom-0 z-30 grid h-[calc(64px+env(safe-area-inset-bottom))] grid-cols-5 items-start border-t border-line bg-surface/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1.5 backdrop-blur lg:hidden" aria-label="Main">
          <MobileTab n={nav("/")} active={inSection(nav("/"), loc.pathname)} />
          <MobileTab n={nav("/events")} active={inSection(nav("/events"), loc.pathname)} />
          <div className="flex justify-center">
            <button type="button" onClick={quick.menu} aria-label="Quick add" className="grid grid-cols-1 h-11 w-11 place-items-center rounded-xl bg-ink text-bg shadow-[0_4px_12px_rgba(0,0,0,.18)]">
              <Plus className="h-6 w-6" />
            </button>
          </div>
          <MobileTab n={nav("/finance")} active={inSection(nav("/finance"), loc.pathname)} />
          <button
            type="button"
            onClick={() => setMore(true)}
            className={cx("relative flex flex-col items-center gap-0.5 rounded-lg py-1 text-[11px] font-medium", NAV.some((n) => !MOBILE_MAIN.includes(n.to) && inSection(n, loc.pathname)) ? "text-ink" : "text-mute")}
          >
            <Menu className="h-[22px] w-[22px]" />
            More
            {newEnq > 0 && <span className="absolute right-[calc(50%-18px)] top-0.5 h-2 w-2 rounded-full bg-brand" />}
          </button>
        </nav>
      )}

      <Sheet open={more} onClose={() => setMore(false)} title="Menu" sub={who ? `${who} · ${ROLE_INFO[role].label}` : undefined}>
        <div className="grid grid-cols-1 gap-1 pb-2">
          {NAV.filter((n) => !MOBILE_MAIN.includes(n.to)).map((n) => (
            <NavLink key={n.to} to={n.to} className={cx("flex items-center gap-3 rounded-lg px-3 py-3 text-[15px] font-medium", inSection(n, loc.pathname) ? "bg-raised" : "hover:bg-raised")}>
              <n.icon className="h-5 w-5 text-mute" />
              <span className="flex-1">{n.label}</span>
              {badge(n.to) > 0 && <span className="rounded bg-brand px-1.5 text-xs font-semibold text-white">{badge(n.to)} new</span>}
            </NavLink>
          ))}
          {repo.mode === "live" && (
            <button type="button" onClick={() => repo.signOut().then(() => location.reload())} className="mt-2 flex items-center gap-3 rounded-lg px-3 py-3 text-left text-[15px] text-soft hover:bg-raised">
              <LogOut className="h-5 w-5" /> Sign out
            </button>
          )}
        </div>
      </Sheet>
    </div>
  );
}

function MobileTab({ n, active }: { n: NavItem; active: boolean }) {
  return (
    <NavLink to={n.to} end={n.end} className={cx("flex flex-col items-center gap-0.5 rounded-lg py-1 text-[11px] font-medium", active ? "text-ink" : "text-mute")}>
      <n.icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.2 : 1.8} />
      {n.label}
    </NavLink>
  );
}

export function PageHead({ kicker, title, sub, action }: { kicker?: ReactNode; title: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end gap-3 px-4 pb-2 pt-6 sm:px-6 lg:pt-8">
      <div className="min-w-0 flex-1">
        {kicker && <p className="text-[13px] font-medium text-mute">{kicker}</p>}
        <h1 className="text-[24px] font-semibold leading-tight tracking-tight sm:text-[26px]">{title}</h1>
        {sub && <p className="mt-1 text-[15px] text-soft">{sub}</p>}
      </div>
      {action && <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:[&>*]:flex-1">{action}</div>}
    </header>
  );
}
