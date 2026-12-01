import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useSearchParams } from "react-router-dom";
import Home from "./pages/Home";

const Track = lazy(() => import("./pages/Track"));
const NotFound = lazy(() => import("./pages/NotFound"));

/** Links sent before v2 look like /t/?k=<token>. */
function LegacyTrack() {
  const [q] = useSearchParams();
  const k = q.get("k");
  return <Navigate to={k ? `/track/${encodeURIComponent(k)}` : "/"} replace />;
}

export default function App() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/track/:token" element={<Track />} />
        <Route path="/t" element={<LegacyTrack />} />
        <Route path="/t/" element={<LegacyTrack />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
