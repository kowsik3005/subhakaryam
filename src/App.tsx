import { KeyRound } from "lucide-react";
import { lazy, Suspense, useEffect, useState, type FormEvent } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { repo } from "./data";
import type { SessionUser } from "./data/repository";
import { StoreProvider } from "./data/store";
import type { DB, TeamMember } from "./domain/types";
import { Center, Login, NotOnTeam } from "./features/auth/Login";
import { Overview } from "./features/overview/Overview";
import { Shell } from "./layout/Shell";
import { arrivedViaAuthLink } from "./lib/authArrival";
import { Button, Input } from "./ui/kit";
import { ToastProvider } from "./ui/toast";
import { ErrorBoundary } from "./ui/ErrorBoundary";

function PageBoundary({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>;
}

const Today = lazy(() => import("./features/today/Today"));
const EnquiriesPage = lazy(() => import("./features/enquiries/EnquiriesPage"));
const Events = lazy(() => import("./features/events/Events"));
const EventPage = lazy(() => import("./features/event/EventPage"));
const NewBooking = lazy(() => import("./features/newbooking/NewBooking"));
const Finance = lazy(() => import("./features/finance/Finance"));
const Calendar = lazy(() => import("./features/calendar/Calendar"));
const Messages = lazy(() => import("./features/chat/Messages"));
const Work = lazy(() => import("./features/work/Work"));
const Reports = lazy(() => import("./features/reports/Reports"));
const Tasks = lazy(() => import("./features/tasks/Tasks"));
const Vendors = lazy(() => import("./features/vendors/Vendors"));
const VendorPage = lazy(() => import("./features/vendors/VendorPage"));
const Clients = lazy(() => import("./features/clients/Clients"));
const ClientPage = lazy(() => import("./features/clients/ClientPage"));
const Services = lazy(() => import("./features/services/Services"));
const SettingsPage = lazy(() => import("./features/settings/Settings"));

type Boot = { s: "loading" } | { s: "login" } | { s: "notTeam" } | { s: "error"; msg: string } | { s: "setPassword"; db: DB; member: TeamMember | null } | { s: "ready"; db: DB; member: TeamMember | null };

function Spinner() {
  return (
    <Center>
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-line border-t-brand" aria-label="Loading" />
    </Center>
  );
}

export default function App() {
  const [boot, setBoot] = useState<Boot>({ s: "loading" });
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);

  useEffect(() => {
    // A watchdog: if the initial session check never settles (a stalled network request,
    // a browser lock that never releases), show an error instead of spinning forever.
    const timeout = setTimeout(() => setBoot((b) => (b.s === "loading" ? { s: "error", msg: "Could not reach the server. Check your internet connection and try again." } : b)), 12_000);
    repo
      .session()
      .then(setUser)
      .catch((e: unknown) => setBoot({ s: "error", msg: (e as Error).message || "Could not check your sign-in status." }))
      .finally(() => clearTimeout(timeout));
    const unsub = repo.onAuthChange(setUser);
    return () => {
      clearTimeout(timeout);
      unsub();
    };
  }, []);

  useEffect(() => {
    if (user === undefined) return;
    if (!user) return setBoot({ s: "login" });
    let live = true;
    const timeout = setTimeout(() => live && setBoot((b) => (b.s === "loading" ? { s: "error", msg: "Loading your data is taking too long. Check your internet connection and try again." } : b)), 15_000);
    (async () => {
      try {
        if (!(await repo.isTeamMember())) return live && setBoot({ s: "notTeam" });
        const [db, member] = await Promise.all([repo.load(), repo.currentMember().catch(() => null)]);
        // Arrived via an emailed link (invite or login-link): they're in, but have no password
        // yet unless they already set one, so ask for one now instead of leaving them stranded
        // next time with no way in except another email round trip.
        if (live) setBoot({ s: arrivedViaAuthLink ? "setPassword" : "ready", db, member });
      } catch (e) {
        if (live) setBoot({ s: "error", msg: (e as Error).message });
      } finally {
        clearTimeout(timeout);
      }
    })();
    return () => {
      live = false;
      clearTimeout(timeout);
    };
    // A string key, not `user` itself: onAuthStateChange hands back a new user object on every
    // token refresh (about hourly) even when it's still the same person, and re-keying on that
    // object's identity would needlessly reload all the data each time.
  }, [user === undefined ? "?" : user?.email ?? ""]); // eslint-disable-line react-hooks/exhaustive-deps

  return <ToastProvider>{render()}</ToastProvider>;

  function render() {
    switch (boot.s) {
      case "loading":
        return <Spinner />;
      case "login":
        return <Login repo={repo} />;
      case "notTeam":
        return <NotOnTeam repo={repo} />;
      case "error":
        return (
          <Center>
            <div className="card max-w-sm p-7">
              <h1 className="text-xl font-semibold">Could not load data</h1>
              <p className="mt-2 break-words text-sm text-soft">{boot.msg}</p>
              <Button className="mt-5" onClick={() => location.reload()}>
                Try again
              </Button>
            </div>
          </Center>
        );
      case "setPassword":
        return <SetPasswordPrompt onDone={() => setBoot({ s: "ready", db: boot.db, member: boot.member })} />;
      case "ready":
        return (
          <StoreProvider repo={repo} initial={boot.db} member={boot.member}>
            <Shell>
              <PageBoundary>
              <Suspense fallback={<Spinner />}>
                <Routes>
                  <Route path="/" element={<Today />} />
                  <Route path="/overview" element={<Overview />} />
                  <Route path="/events" element={<Events />} />
                  <Route path="/event/:id" element={<EventPage />} />
                  <Route path="/new" element={<NewBooking />} />
                  <Route path="/finance" element={<Finance />} />
                  <Route path="/calendar" element={<Calendar />} />
                  <Route path="/messages" element={<Messages />} />
                  <Route path="/work" element={<Work />} />
                  <Route path="/reports" element={<Reports />} />
                  <Route path="/tasks" element={<Tasks />} />
                  <Route path="/vendors" element={<Vendors />} />
                  <Route path="/vendor/:id" element={<VendorPage />} />
                  <Route path="/clients" element={<Clients />} />
                  <Route path="/client/:id" element={<ClientPage />} />
                  <Route path="/services" element={<Services />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  {/* Old addresses still work. */}
                  <Route path="/enquiries" element={<EnquiriesPage />} />
                  <Route path="/money" element={<Navigate to="/finance" replace />} />
                  <Route path="/people" element={<Navigate to="/vendors" replace />} />
                  <Route path="*" element={<Today />} />
                </Routes>
              </Suspense>
              </PageBoundary>
            </Shell>
          </StoreProvider>
        );
    }
  }
}

/** Shown once, right after a fresh account's first sign-in via an emailed link. */
function SetPasswordPrompt({ onDone }: { onDone: () => void }) {
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (p1.length < 8) return setErr("Use at least 8 characters.");
    if (p1 !== p2) return setErr("The two passwords don't match.");
    setErr("");
    setBusy(true);
    const r = await repo.changePassword(p1);
    setBusy(false);
    if (r.error) return setErr(r.error);
    onDone();
  }
  return (
    <Center>
      <div className="card w-full max-w-sm animate-in p-7">
        <div className="mb-5 grid grid-cols-1 h-14 w-14 place-items-center rounded-xl bg-brand-soft text-brand">
          <KeyRound />
        </div>
        <h1 className="text-2xl font-semibold">Set up your password</h1>
        <form onSubmit={save} className="mt-2 grid grid-cols-1 gap-3">
          <p className="text-soft">You're signed in. Choose a password so you can sign in directly next time, without an email.</p>
          <Input type="password" autoComplete="new-password" placeholder="New password" value={p1} onChange={(e) => setP1(e.target.value)} aria-label="New password" />
          <Input type="password" autoComplete="new-password" placeholder="Confirm password" value={p2} onChange={(e) => setP2(e.target.value)} aria-label="Confirm password" />
          {err && <p className="text-sm font-semibold text-bad">{err}</p>}
          <Button size="lg" disabled={busy}>
            {busy ? "Saving…" : "Set password and continue"}
          </Button>
          <button type="button" className="text-sm font-semibold text-soft" onClick={onDone}>
            Skip for now
          </button>
        </form>
      </div>
    </Center>
  );
}
