import { Link } from "react-router-dom";
import { Monogram } from "../components/Brand";

export default function NotFound() {
  return (
    <div className="grain relative flex min-h-screen flex-col items-center justify-center gap-5 overflow-hidden bg-night px-6 text-center text-cream">
      <div aria-hidden className="absolute left-1/2 top-1/3 h-80 w-80 -translate-x-1/2 rounded-full bg-gold/25 blur-[100px]" />
      <Monogram eager className="relative h-28 w-auto animate-float" />
      <p className="text-foil relative font-display text-7xl font-semibold">404</p>
      <h1 className="relative font-display text-3xl">This page is not here</h1>
      <Link to="/" className="btn-gold relative">
        Go to the home page
      </Link>
    </div>
  );
}
