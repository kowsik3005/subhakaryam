import { lazy, Suspense, useRef } from "react";
import { Navigate, Route, Routes, useLocation, useSearchParams } from "react-router-dom";
import Home from "./pages/Home";

const Track = lazy(() => import("./pages/Track"));
const Job = lazy(() => import("./pages/Job"));
const NotFound = lazy(() => import("./pages/NotFound"));

/** Links sent before v2 look like /t/?k=<token>. */
function LegacyTrack() {
  const [q] = useSearchParams();
  const k = q.get("k");
  return <Navigate to={k ? `/track/${encodeURIComponent(k)}` : "/"} replace />;
}

export default function App() {
  const location = useLocation();
  // The first page shows straight away (the intro curtain covers it); later pages fade in.
  const first = useRef(location.pathname);
  const fade = location.pathname !== first.current;
  return (
    <Suspense fallback={<div className="min-h-screen bg-night" />}>
      {/* Each page fades in when you move between pages. Opacity only, so fixed bars keep working. */}
      <div key={location.pathname} className={fade ? "animate-page" : undefined}>
      <Routes location={location}>
        <Route path="/" element={<Home />} />
        <Route path="/track/:token" element={<Track />} />
        <Route path="/job/:token" element={<Job />} />
        <Route path="/t" element={<LegacyTrack />} />
        <Route path="/t/" element={<LegacyTrack />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      </div>
    </Suspense>
  );
}
