import { Mail } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { Repository } from "../../data/repository";
import { Button, Input } from "../../ui/kit";

export function Login({ repo }: { repo: Repository }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [err, setErr] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr("Enter a valid email.");
    setErr("");
    setState("sending");
    const r = await repo.signIn(email.trim().toLowerCase());
    if (r.error) {
      setErr(r.error);
      setState("idle");
    } else setState("sent");
  }
  return (
    <Center>
      <div className="card w-full max-w-sm animate-in p-7">
        <div className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand">
          <Mail />
        </div>
        <h1 className="text-2xl font-extrabold">Nandan Events Desk</h1>
        {state === "sent" ? (
          <p className="mt-2 text-soft">
            We sent a login link to <b className="text-ink">{email}</b>. Open it on this device to continue.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-2 grid gap-3">
            <p className="text-soft">Enter your email and we will send you a login link. Only the team's emails can open the desk.</p>
            <Input type="email" autoComplete="email" inputMode="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email" />
            {err && <p className="text-sm font-semibold text-bad">{err}</p>}
            <Button size="lg" disabled={state === "sending"}>
              {state === "sending" ? "Sending…" : "Send login link"}
            </Button>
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
        <h1 className="text-xl font-extrabold">This email is not on the team list</h1>
        <p className="mt-2 text-soft">Ask an owner to add your email to the team_members table in Supabase, then sign in again.</p>
        <Button className="mt-5" variant="line" onClick={() => repo.signOut().then(() => location.reload())}>
          Sign out
        </Button>
      </div>
    </Center>
  );
}
