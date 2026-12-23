import {
  BarChart3,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  ChevronsLeft,
  ChevronsRight,
  LayoutDashboard,
  ListChecks,
  MessagesSquare,
  Sun,
  LogOut,
  Menu,
  Package,
  Plus,
  Search,
  Settings,
  Store,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useStore } from "../data/store";
import { isUnread, unreadTotal } from "../domain/chat";
import { ROLE_INFO } from "../domain/constants";
import { QuickProvider, useQuick } from "../features/quick/QuickActions";
import { Sheet, cx } from "../ui/kit";
import { useToast } from "../ui/toast";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  /** Other paths that belong to this section (detail pages, old URLs). */
  also?: string[];
}

/** The places used every day. */
export const NAV: NavItem[] = [
  { to: "/", label: "Today", icon: Sun, end: true },
  { to: "/events", label: "Events", icon: CalendarDays, also: ["/event/", "/new"] },
  { to: "/work", label: "Work plan", icon: ClipboardList },
  { to: "/messages", label: "Messages", icon: MessagesSquare },
  { to: "/enquiries", label: "Enquiries", icon: UserPlus },
  { to: "/calendar", label: "Calendar", icon: CalendarRange },
  { to: "/finance", label: "Money", icon: Wallet, also: ["/money"] },
  { to: "/vendors", label: "Vendors", icon: Store, also: ["/vendor/", "/people"] },
];
/** Everything else, one step away. */
export const MORE: NavItem[] = [
  { to: "/clients", label: "Clients", icon: Users, also: ["/client/"] },
  { to: "/tasks", label: "All tasks", icon: ListChecks },
  { to: "/services", label: "Services & packages", icon: Package },
  { to: "/reports", label: "Reports", icon: BarChart3 },
  { to: "/overview", label: "Business overview", icon: LayoutDashboard },
  { to: "/settings", label: "Settings", icon: Settings },
];
const EVERY = [...NAV, ...MORE];
const MOBILE_MAIN = ["/", "/events", "/finance"];

const inSection = (n: NavItem, path: string) => (n.end ? path === n.to : path.startsWith(n.to)) || !!n.also?.some((a) => path.startsWith(a));
const nav = (to: string) => EVERY.find((x) => x.to === to)!;

export function Mark({ className = "h-9 w-9" }: { className?: string }) {
  return <img src="/icon-192.png" alt="" width={36} height={36} className={cx("flex-none rounded-lg bg-cream object-cover ring-1 ring-gold/40", className)} />;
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
  const toast = useToast();
  const loc = useLocation();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [more, setMore] = useState(false);
  const newEnq = Object.values(db.enquiries).filter((e) => e.status === "new").length;
  const chat = repo.features.chat;
  const ALL = EVERY.filter((n) => chat || n.to !== "/messages");
  const unread = chat ? unreadTotal(db) : 0;
  const inWizard = loc.pathname.startsWith("/new");
  useEffect(() => setMore(false), [loc.pathname]);
  // Say so when someone writes while the desk is open, unless their chat is already on screen.
  const known = useRef(new Set(Object.keys(db.messages)));
  useEffect(() => {
    for (const m of Object.values(db.messages)) {
      if (known.current.has(m.id)) continue;
      known.current.add(m.id);
      const b = db.bookings[m.bookingId];
      if (isUnread(m) && b && !loc.pathname.startsWith("/messages")) toast(`New message from ${m.vendorId ? db.vendors[m.vendorId]?.name || "a vendor" : b.customer.name || "a client"}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.messages]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        quick.search();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [quick]);
  const toggle = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem("ne-nav-collapsed", c ? "0" : "1");
      } catch {
        /* per-browser convenience only */
      }
      return !c;
    });
  const badge = (to: string) => (to === "/enquiries" ? newEnq : to === "/messages" ? unread : 0);
  const who = member?.name || me || member?.email || "";

  return (
    <div className={cx("min-h-screen transition-[padding] duration-200", collapsed ? "lg:pl-16" : "lg:pl-60")}>
      {repo.mode === "demo" && (
        <div className="sticky top-0 z-30 flex items-center justify-center gap-3 bg-gold px-4 py-1.5 text-center text-[13px] font-semibold text-onbrand">
          Demo mode: data is saved only in this browser.
          <Link to="/settings" className="underline underline-offset-2">
            Download a backup
          </Link>
        </div>
      )}

      <aside className={cx("fixed inset-y-0 left-0 z-20 hidden flex-col bg-side py-4 text-white transition-[width] duration-200 lg:flex", collapsed ? "w-16 px-2.5" : "w-60 px-3")}>
        <div className={cx("mb-5 flex items-center gap-2.5", collapsed ? "justify-center" : "px-1.5")}>
          <Mark />
          {!collapsed && (
            <div className="min-w-0">
              <b className="gold-text block truncate font-display text-[17px] font-semibold leading-tight">{db.settings.name || "Nandan Events"}</b>
              <span className="block text-xs text-white/60">Business desk</span>
            </div>
          )}
        </div>
        <button type="button" onClick={quick.menu} title="Quick add" className={cx(!canEdit && "!hidden", "mb-2 flex min-h-10 items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-gold-light to-gold text-[14px] font-semibold text-[#3a2008] transition hover:brightness-105")}>
          <Plus className="h-4 w-4" />
          {!collapsed && "Quick add"}
        </button>
        <button type="button" onClick={quick.search} title="Search (Ctrl K)" className={cx("mb-4 flex min-h-9 items-center gap-2 rounded-lg border border-white/15 text-sm text-white/70 transition hover:bg-white/10 hover:text-white", collapsed ? "justify-center" : "px-2.5")}>
          <Search className="h-4 w-4" />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">Search</span>
              <kbd className="rounded border border-white/20 px-1 text-[11px] text-white/60">Ctrl K</kbd>
            </>
          )}
        </button>
        <nav className="grid grid-cols-1 gap-0.5" aria-label="Main">
          {NAV.filter((n) => ALL.includes(n)).map((n) => (
            <SideLink key={n.to} n={n} active={inSection(n, loc.pathname)} collapsed={collapsed} count={badge(n.to)} big />
          ))}
          <div className={cx("mb-1 mt-4 text-[11px] font-semibold uppercase tracking-wider text-white/35", collapsed ? "text-center" : "px-2.5")}>{collapsed ? "···" : "More"}</div>
          {MORE.map((n) => (
            <SideLink key={n.to} n={n} active={inSection(n, loc.pathname)} collapsed={collapsed} count={0} />
          ))}
        </nav>
        <div className="mt-auto grid grid-cols-1 gap-1">
          {!collapsed && who && (
            <div className="px-2.5 py-2">
              <b className="block truncate text-[13px] font-semibold">{who}</b>
              <span className="block text-xs text-white/60">
                {ROLE_INFO[role].label}
                {repo.mode === "live" ? " · live" : " · demo"}
              </span>
            </div>
          )}
          <button type="button" onClick={toggle} title={collapsed ? "Expand sidebar" : "Collapse sidebar"} className={cx("flex items-center gap-2.5 rounded-md py-[7px] text-[13px] text-white/60 hover:bg-white/10 hover:text-white", collapsed ? "justify-center" : "px-2.5")}>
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
            <button type="button" onClick={quick.menu} aria-label="Quick add" className="grid h-12 w-12 -translate-y-2 place-items-center rounded-2xl bg-brand text-onbrand shadow-[0_6px_16px_rgba(120,70,0,.35)] ring-4 ring-bg transition active:scale-95">
              <Plus className="h-6 w-6" />
            </button>
          </div>
          <MobileTab n={nav("/finance")} active={inSection(nav("/finance"), loc.pathname)} />
          <button
            type="button"
            onClick={() => setMore(true)}
            className={cx("relative flex flex-col items-center gap-0.5 rounded-lg py-1 text-[11px] font-medium", ALL.some((n) => !MOBILE_MAIN.includes(n.to) && inSection(n, loc.pathname)) ? "text-ink" : "text-mute")}
          >
            <Menu className="h-[22px] w-[22px]" />
            More
            {newEnq + unread > 0 && <span className="absolute right-[calc(50%-18px)] top-0.5 h-2 w-2 rounded-full bg-brand" />}
          </button>
        </nav>
      )}

      <Sheet open={more} onClose={() => setMore(false)} title="Menu" sub={who ? `${who} · ${ROLE_INFO[role].label}` : undefined}>
        <div className="grid grid-cols-1 gap-1 pb-2">
          <button type="button" onClick={() => { setMore(false); quick.search(); }} className="flex items-center gap-3 rounded-lg border border-line px-3 py-3 text-left text-[15px] font-medium hover:bg-raised">
            <Search className="h-5 w-5 text-mute" /> Search events, clients, vendors
          </button>
          {ALL.filter((n) => !MOBILE_MAIN.includes(n.to)).map((n) => (
            <NavLink key={n.to} to={n.to} className={cx("flex items-center gap-3 rounded-lg px-3 py-3 text-[15px] font-medium", inSection(n, loc.pathname) ? "bg-raised" : "hover:bg-raised")}>
              <n.icon className="h-5 w-5 text-mute" />
              <span className="flex-1">{n.label}</span>
              {badge(n.to) > 0 && <span className="rounded bg-brand px-1.5 text-xs font-semibold text-onbrand">{badge(n.to)} new</span>}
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

function SideLink({ n, active, collapsed, count, big }: { n: NavItem; active: boolean; collapsed: boolean; count: number; big?: boolean }) {
  return (
    <NavLink
      to={n.to}
      end={n.end}
      title={collapsed ? n.label : undefined}
      className={cx(
        "relative flex items-center gap-3 rounded-lg font-medium transition",
        big ? "py-2.5 text-[15px]" : "py-[7px] text-[13.5px]",
        collapsed ? "justify-center px-0" : "px-3",
        active ? "bg-white/[.13] text-white" : big ? "text-white/80 hover:bg-white/[.08] hover:text-white" : "text-white/60 hover:bg-white/[.07] hover:text-white",
      )}
    >
      <n.icon className={cx("flex-none", big ? "h-[19px] w-[19px]" : "h-[16px] w-[16px]", active ? "text-gold-light" : "text-white/55")} />
      {active && !collapsed && <span className="absolute -left-3 top-2 bottom-2 w-[3px] rounded-r bg-gold-light" />}
      {!collapsed && <span className="flex-1 truncate">{n.label}</span>}
      {count > 0 && (collapsed ? <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-gold-light" /> : <span className="rounded-full bg-gold-light px-2 text-[11px] font-bold leading-5 text-[#3a2008]">{count}</span>)}
    </NavLink>
  );
}

function MobileTab({ n, active }: { n: NavItem; active: boolean }) {
  return (
    <NavLink to={n.to} end={n.end} className={cx("flex flex-col items-center gap-0.5 rounded-lg py-1 text-[11.5px] font-semibold", active ? "text-brand" : "text-mute")}>
      <n.icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.2 : 1.8} />
      {n.label}
    </NavLink>
  );
}

export function PageHead({ kicker, title, sub, action }: { kicker?: ReactNode; title: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <header className="animate-in flex flex-wrap items-end gap-3 px-4 pb-2 pt-6 sm:px-6 lg:pt-8">
      <div className="min-w-0 flex-1">
        {kicker && <p className="text-[13px] font-medium text-mute">{kicker}</p>}
        <h1 className="font-display text-[26px] font-semibold leading-tight tracking-tight sm:text-[30px]">{title}</h1>
        {sub && <p className="mt-1 text-[15px] text-soft">{sub}</p>}
      </div>
      {action && <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:[&>*]:flex-1">{action}</div>}
    </header>
  );
}
