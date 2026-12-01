import { lazy, Suspense, useEffect, useState } from "react";
import { Route, Routes } from "react-router-dom";
import { repo } from "./data";
import type { SessionUser } from "./data/repository";
import { StoreProvider } from "./data/store";
import type { DB } from "./domain/types";
import { Center, Login, NotOnTeam } from "./features/auth/Login";
import { Today } from "./features/today/Today";
import { Shell } from "./layout/Shell";
import { Button } from "./ui/kit";
import { ToastProvider } from "./ui/toast";

const Events = lazy(() => import("./features/events/Events"));
const EventPage = lazy(() => import("./features/event/EventPage"));
const NewBooking = lazy(() => import("./features/newbooking/NewBooking"));
const Money = lazy(() => import("./features/money/Money"));
const People = lazy(() => import("./features/people/People"));
const SettingsPage = lazy(() => import("./features/settings/Settings"));
const Enquiries = lazy(() => import("./features/enquiries/Enquiries"));

type Boot = { s: "loading" } | { s: "login" } | { s: "notTeam" } | { s: "error"; msg: string } | { s: "ready"; db: DB };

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
        const db = await repo.load();
        if (live) setBoot({ s: "ready", db });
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
              <h1 className="text-xl font-extrabold">Could not load data</h1>
              <p className="mt-2 break-words text-sm text-soft">{boot.msg}</p>
              <Button className="mt-5" onClick={() => location.reload()}>
                Try again
              </Button>
            </div>
          </Center>
        );
      case "ready":
        return (
          <StoreProvider repo={repo} initial={boot.db}>
            <Shell>
              <Suspense fallback={<Spinner />}>
                <Routes>
                  <Route path="/" element={<Today />} />
                  <Route path="/events" element={<Events />} />
                  <Route path="/event/:id" element={<EventPage />} />
                  <Route path="/new" element={<NewBooking />} />
                  <Route path="/money" element={<Money />} />
                  <Route path="/people" element={<People />} />
                  <Route path="/enquiries" element={<Enquiries />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="*" element={<Today />} />
                </Routes>
              </Suspense>
            </Shell>
          </StoreProvider>
        );
    }
  }
}
