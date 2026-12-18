import { Download, KeyRound, LogOut, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { useToast } from "../../ui/toast";
import { downloadBackup } from "../../lib/backup";
import { useStore } from "../../data/store";
import { ROLE_INFO } from "../../domain/constants";
import type { Role, TeamMember } from "../../domain/types";
import { PageHead } from "../../layout/Shell";
import { Button, Card, ConfirmButton, Field, Input, Pill, Select, Sheet, Textarea, cx } from "../../ui/kit";

export default function SettingsPage() {
  const { db, repo, me, setMe, saveSettings, canMoney, isOwner, role } = useStore();
  const toast = useToast();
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
                <Input value={s.name} disabled={!canMoney} onChange={(e) => setS({ ...s, name: e.target.value })} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Phone">
                  <Input value={s.phone} disabled={!canMoney} onChange={(e) => setS({ ...s, phone: e.target.value })} />
                </Field>
                <Field label="Email">
                  <Input value={s.email} disabled={!canMoney} onChange={(e) => setS({ ...s, email: e.target.value })} />
                </Field>
              </div>
              <Field label="Address">
                <Input value={s.address} disabled={!canMoney} onChange={(e) => setS({ ...s, address: e.target.value })} />
              </Field>
              <Field label="Your name on this device" hint="Shown on notes and receipts you record.">
                <Input value={name} placeholder="e.g. Kowsik" onChange={(e) => setName(e.target.value)} />
              </Field>
            </div>
          </Card>
          <Card title="Agreement terms">
            <div className="grid grid-cols-1 gap-3">
              <Field label="Standard terms">
                <Textarea className="min-h-48" value={s.terms} disabled={!canMoney} onChange={(e) => setS({ ...s, terms: e.target.value })} />
              </Field>
              <Field label="Cancellation policy" hint="Have an advocate check these before using them.">
                <Textarea className="min-h-32" value={s.cancel} disabled={!canMoney} onChange={(e) => setS({ ...s, cancel: e.target.value })} />
              </Field>
            </div>
          </Card>
          {!canMoney && <p className="text-sm text-soft">Only owners and managers can change business details and terms. Your name is saved on this device.</p>}
          <Button
            size="lg"
            onClick={() => {
              setMe(name.trim());
              if (canMoney) saveSettings({ ...db.settings, ...s, packages: db.settings.packages });
              else toast("Your name is saved");
            }}
          >
            {canMoney ? "Save settings" : "Save my name"}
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
            <p className="mb-1 text-sm">
              Your role: <b className="font-semibold">{ROLE_INFO[role].label}</b> <span className="text-soft">— {ROLE_INFO[role].hint}</span>
            </p>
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
              <div className="grid grid-cols-1 gap-2">
                <p className="text-sm text-soft">Reset first downloads a backup and keeps a copy in this browser.</p>
                <ConfirmButton
                  variant="line"
                  size="md"
                  label="Reset demo data"
                  confirmLabel="Tap again to reset"
                  onConfirm={() => {
                    downloadBackup(db, repo.mode);
                    setTimeout(() => repo.reset?.(), 400);
                  }}
                />
              </div>
            )}
          </Card>
          <Card title="Backup">
            <p className="mb-3 text-sm text-soft">
              Download every event, client, payment, expense, vendor and enquiry as one file. Keep it somewhere safe, such as Google Drive. Downloading never changes your data.
            </p>
            <Button variant="line" onClick={() => { downloadBackup(db, repo.mode); toast("Backup downloaded"); }}>
              <Download /> Download full backup
            </Button>
          </Card>
          <TeamCard onInvite={isOwner ? () => setInviteOpen(true) : undefined} />
        </div>
      </div>
      {inviteOpen && <InviteSheet onClose={() => setInviteOpen(false)} />}
      {pwOpen && <PasswordSheet onClose={() => setPwOpen(false)} />}
    </div>
  );
}

const ROLES: Role[] = ["owner", "manager", "staff", "viewer"];

/**
 * The team and their roles. Owners can change roles and remove people, with two guards so the
 * business can never be locked out: you can't change or remove yourself, and the last owner
 * can't be demoted or removed. The database enforces owner-only changes as well.
 */
function TeamCard({ onInvite }: { onInvite?: () => void }) {
  const { repo, member, isOwner } = useStore();
  const toast = useToast();
  const [team, setTeam] = useState<TeamMember[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const reload = () =>
    repo
      .listTeam()
      .then(setTeam)
      .catch((e: Error) => setErr(e.message));
  useEffect(() => {
    reload();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const owners = (team || []).filter((m) => m.role === "owner").length;
  const myEmail = (member?.email || "").toLowerCase();

  async function setRole(m: TeamMember, role: Role) {
    if (m.role === role) return;
    if (m.role === "owner" && owners <= 1) return toast("Keep at least one owner. Make someone else an owner first.", true);
    setBusy(m.email);
    const r = await repo.updateMember(m.email, { role });
    setBusy("");
    if (r.error) return toast(r.error, true);
    toast(`${m.name || m.email} is now ${ROLE_INFO[role].label}`);
    reload();
  }
  async function remove(m: TeamMember) {
    if (m.role === "owner" && owners <= 1) return toast("You can't remove the last owner.", true);
    setBusy(m.email);
    const r = await repo.removeMember(m.email);
    setBusy("");
    if (r.error) return toast(r.error, true);
    toast(`${m.name || m.email} removed from the team`);
    reload();
  }

  return (
    <Card
      title="Team"
      action={
        onInvite && (
          <Button variant="line" size="sm" onClick={onInvite}>
            <UserPlus /> Invite
          </Button>
        )
      }
    >
      {err && <p className="text-sm text-bad">{err}</p>}
      {!team && !err && <p className="text-sm text-soft">Loading…</p>}
      {team && (
        <ul className="-mx-4 divide-y divide-line sm:-mx-5">
          {team.map((m) => {
            const me = m.email.toLowerCase() === myEmail;
            const lastOwner = m.role === "owner" && owners <= 1;
            const locked = !isOwner || me || busy === m.email;
            return (
              <li key={m.email} className="flex flex-wrap items-center gap-2 px-4 py-2.5 sm:px-5">
                <span className={cx("min-w-0 flex-1", isOwner && !me && "max-sm:basis-full")}>
                  <b className="block truncate text-sm font-medium">
                    {m.name || m.email.split("@")[0]} {me && <Pill className="ml-1">You</Pill>}
                  </b>
                  <span className="block truncate text-xs text-mute">{m.email}</span>
                </span>
                {isOwner && !me ? (
                  <>
                    <Select aria-label={`Role for ${m.email}`} value={m.role} disabled={locked} onChange={(e) => setRole(m, e.target.value as Role)} className="w-auto min-h-8 py-0 text-[13px]">
                      {ROLES.map((r) => (
                        <option key={r} value={r} disabled={lastOwner && r !== "owner"}>
                          {ROLE_INFO[r].label}
                        </option>
                      ))}
                    </Select>
                    {!lastOwner && <ConfirmButton label="Remove" confirmLabel="Tap to remove" onConfirm={() => remove(m)} />}
                  </>
                ) : (
                  <Pill>{ROLE_INFO[m.role]?.label || m.role}</Pill>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <ul className="mt-3 grid grid-cols-1 gap-1 text-xs text-soft">
        {ROLES.map((r) => (
          <li key={r}>
            <b className="font-medium text-ink">{ROLE_INFO[r].label}:</b> {ROLE_INFO[r].hint}
          </li>
        ))}
      </ul>
      {!isOwner && <p className="mt-2 text-xs text-mute">Only owners can invite people or change roles.</p>}
    </Card>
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
  const [role, setRole] = useState<Role>("manager");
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
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_INFO[r].label} — {ROLE_INFO[r].hint}
              </option>
            ))}
          </select>
        </Field>
        {err && <p className="text-sm font-semibold text-bad">{err}</p>}
      </div>
    </Sheet>
  );
}
