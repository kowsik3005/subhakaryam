import { KeyRound, Mail } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { Repository } from "../../data/repository";
import { Button, Input } from "../../ui/kit";

const emailOk = (e: string) => /^\S+@\S+\.\S+$/.test(e);

export function Login({ repo }: { repo: Repository }) {
  const [mode, setMode] = useState<"password" | "link">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [linkSent, setLinkSent] = useState(false);

  async function submitPassword(e: FormEvent) {
    e.preventDefault();
    if (!emailOk(email)) return setErr("Enter a valid email.");
    if (!password) return setErr("Enter your password.");
    setErr("");
    setBusy(true);
    const r = await repo.signInWithPassword(email.trim().toLowerCase(), password);
    setBusy(false);
    if (r.error) setErr(r.error);
    // On success, the auth state change updates the app itself; nothing else to do here.
  }

  async function submitLink(e: FormEvent) {
    e.preventDefault();
    if (!emailOk(email)) return setErr("Enter a valid email.");
    setErr("");
    setBusy(true);
    const r = await repo.signIn(email.trim().toLowerCase());
    setBusy(false);
    if (r.error) setErr(r.error);
    else setLinkSent(true);
  }

  return (
    <Center>
      <div className="card w-full max-w-sm animate-in p-7">
        <div className="mb-5 grid grid-cols-1 h-14 w-14 place-items-center rounded-xl bg-brand-soft text-brand">
          {mode === "password" ? <KeyRound /> : <Mail />}
        </div>
        <h1 className="text-2xl font-semibold">Nandan Events Desk</h1>

        {mode === "password" ? (
          <form onSubmit={submitPassword} className="mt-2 grid grid-cols-1 gap-3">
            <p className="text-soft">Sign in with the email and password an owner set up for you.</p>
            <Input type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" />
            <Input type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} aria-label="Password" />
            {err && <p className="text-sm font-semibold text-bad">{err}</p>}
            <Button size="lg" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </Button>
            <button
              type="button"
              className="text-sm font-semibold text-brand-ink"
              onClick={() => {
                setMode("link");
                setErr("");
              }}
            >
              Email me a login link instead
            </button>
          </form>
        ) : linkSent ? (
          <p className="mt-2 text-soft">
            We sent a login link to <b className="text-ink">{email}</b>. Open it on this device to continue.
          </p>
        ) : (
          <form onSubmit={submitLink} className="mt-2 grid grid-cols-1 gap-3">
            <p className="text-soft">Enter your email and we will send you a login link. Only the team's emails can open the desk.</p>
            <Input type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" />
            {err && <p className="text-sm font-semibold text-bad">{err}</p>}
            <Button size="lg" disabled={busy}>
              {busy ? "Sending…" : "Send login link"}
            </Button>
            <button
              type="button"
              className="text-sm font-semibold text-brand-ink"
              onClick={() => {
                setMode("password");
                setErr("");
              }}
            >
              Sign in with a password instead
            </button>
          </form>
        )}
      </div>
    </Center>
  );
}

export function Center({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen items-center justify-center p-4">{children}</div>;
}

export function NotOnTeam({ repo }: { repo: Repository }) {
  return (
    <Center>
      <div className="card max-w-sm p-7">
        <h1 className="text-xl font-semibold">This email is not on the team list</h1>
        <p className="mt-2 text-soft">Ask an owner to add your email to the team_members table in Supabase, then sign in again.</p>
        <Button className="mt-5" variant="line" onClick={() => repo.signOut().then(() => location.reload())}>
          Sign out
        </Button>
      </div>
    </Center>
  );
}
