import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="font-display text-7xl text-kumkum">404</p>
      <h1 className="font-display text-3xl">This page is not here</h1>
      <Link to="/" className="btn-primary">Go to the home page</Link>
    </div>
  );
}
