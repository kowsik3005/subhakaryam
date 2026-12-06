import { KeyRound, LogOut, RotateCcw, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";
import { useToast } from "../../ui/toast";
import { useStore } from "../../data/store";
import { PageHead } from "../../layout/Shell";
import { Button, Card, Field, Input, Sheet, Textarea } from "../../ui/kit";

export default function SettingsPage() {
  const { db, repo, me, setMe, saveSettings } = useStore();
  const [s, setS] = useState(db.settings);
  const [name, setName] = useState(me);
  const [pwOpen, setPwOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);

  return (
    <div className="animate-in">
      <PageHead title="Settings" sub="Shown on agreements, receipts and tracking pages." />
      <div className="grid grid-cols-1 gap-4 px-4 pt-3 sm:px-6 lg:grid-cols-2">
        <div className="grid grid-cols-1 content-start gap-4">
          <Card title="Business">
            <div className="grid grid-cols-1 gap-3">
              <Field label="Business name">
                <Input value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Phone">
                  <Input value={s.phone} onChange={(e) => setS({ ...s, phone: e.target.value })} />
                </Field>
                <Field label="Email">
                  <Input value={s.email} onChange={(e) => setS({ ...s, email: e.target.value })} />
                </Field>
              </div>
              <Field label="Address">
                <Input value={s.address} onChange={(e) => setS({ ...s, address: e.target.value })} />
              </Field>
              <Field label="Your name on this device" hint="Shown on notes and receipts you record.">
                <Input value={name} placeholder="e.g. Kowsik" onChange={(e) => setName(e.target.value)} />
              </Field>
            </div>
          </Card>
          <Card title="Agreement terms">
            <div className="grid grid-cols-1 gap-3">
              <Field label="Standard terms">
                <Textarea className="min-h-48" value={s.terms} onChange={(e) => setS({ ...s, terms: e.target.value })} />
              </Field>
              <Field label="Cancellation policy" hint="Have an advocate check these before using them.">
                <Textarea className="min-h-32" value={s.cancel} onChange={(e) => setS({ ...s, cancel: e.target.value })} />
              </Field>
            </div>
          </Card>
          <Button
            size="lg"
            onClick={() => {
              setMe(name.trim());
              saveSettings({ ...db.settings, ...s, packages: db.settings.packages });
            }}
          >
            Save settings
          </Button>
        </div>

        <div className="grid grid-cols-1 content-start gap-4">
          <Card title="Services and packages">
            <p className="mb-3 text-sm text-soft">Your price list and packages now live in their own section.</p>
            <Link to="/services" className="text-sm font-medium underline">
              Open Services &amp; Packages
            </Link>
          </Card>
          <Card title="Account">
            <p className="mb-3 text-sm text-soft">{repo.mode === "live" ? "Connected to the live database. Changes sync to the whole team." : "Demo mode. Add Supabase keys to go live."}</p>
            {repo.mode === "live" ? (
              <div className="grid grid-cols-1 gap-2">
                <Button variant="line" onClick={() => setPwOpen(true)}>
                  <KeyRound /> Change password
                </Button>
                <Button variant="line" onClick={() => repo.signOut().then(() => location.reload())}>
                  <LogOut /> Sign out
                </Button>
              </div>
            ) : (
              <Button variant="line" onClick={() => repo.reset?.()}>
                <RotateCcw /> Reset demo data
              </Button>
            )}
          </Card>
          {repo.mode === "live" && (
            <Card title="Team">
              <p className="mb-3 text-sm text-soft">Add a founder or staff member by email. They get a one-time link to sign in and set their own password. There's no public sign-up page — this is the only way a new account is created.</p>
              <Button variant="line" onClick={() => setInviteOpen(true)}>
                <UserPlus /> Invite a team member
              </Button>
            </Card>
          )}
        </div>
      </div>
      {inviteOpen && <InviteSheet onClose={() => setInviteOpen(false)} />}
      {pwOpen && <PasswordSheet onClose={() => setPwOpen(false)} />}
    </div>
  );
}

function PasswordSheet({ onClose }: { onClose: () => void }) {
  const { repo } = useStore();
  const toast = useToast();
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    if (p1.length < 8) return setErr("Use at least 8 characters.");
    if (p1 !== p2) return setErr("The two passwords don't match.");
    setErr("");
    setBusy(true);
    const r = await repo.changePassword(p1);
    setBusy(false);
    if (r.error) return setErr(r.error);
    toast("Password changed");
    onClose();
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title="Change password"
      footer={
        <>
          <Button variant="line" onClick={onClose}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={save} disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4">
        <Field label="New password">
          <Input type="password" autoComplete="new-password" value={p1} onChange={(e) => setP1(e.target.value)} />
        </Field>
        <Field label="Confirm new password">
          <Input type="password" autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)} />
        </Field>
        {err && <p className="text-sm font-semibold text-bad">{err}</p>}
      </div>
    </Sheet>
  );
}

function InviteSheet({ onClose }: { onClose: () => void }) {
  const { repo } = useStore();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"owner" | "manager" | "staff">("owner");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function send() {
    if (!/^\S+@\S+\.\S+$/.test(email)) return setErr("Enter a valid email.");
    setErr("");
    setBusy(true);
    const r = await repo.inviteTeamMember(email.trim().toLowerCase(), role);
    setBusy(false);
    if (r.error) return setErr(r.error);
    toast(r.resent ? `Login link resent to ${email.trim()}` : `Invite sent to ${email.trim()}`);
    onClose();
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title="Invite a team member"
      sub="They'll get an email with a link to sign in and set their own password."
      footer={
        <>
          <Button variant="line" onClick={onClose}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={send} disabled={busy}>
            {busy ? "Sending…" : "Send invite"}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4">
        <Field label="Email">
          <Input type="email" autoComplete="email" inputMode="email" placeholder="founder@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Role">
          <select className="input" value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
            <option value="owner">Owner (founder)</option>
            <option value="manager">Manager</option>
            <option value="staff">Staff</option>
          </select>
        </Field>
        {err && <p className="text-sm font-semibold text-bad">{err}</p>}
      </div>
    </Sheet>
  );
}
