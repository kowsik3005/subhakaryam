import { KeyRound, LogOut, Plus, RotateCcw, UserPlus } from "lucide-react";
import { useState } from "react";
import { useToast } from "../../ui/toast";
import { list } from "../../data/selectors";
import { useStore } from "../../data/store";
import { DEF_CATS } from "../../domain/constants";
import { rupees } from "../../domain/format";
import { newId } from "../../domain/planning";
import type { CatalogueItem, Package } from "../../domain/types";
import { PageHead } from "../../layout/Shell";
import { Button, Card, ConfirmButton, DataList, Field, Input, Sheet, Textarea } from "../../ui/kit";

export default function SettingsPage() {
  const { db, repo, me, setMe, saveSettings } = useStore();
  const [s, setS] = useState(db.settings);
  const [name, setName] = useState(me);
  const [cat, setCat] = useState<string | null>(null);
  const [pk, setPk] = useState<number | null>(null);
  const [pwOpen, setPwOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const catalogue = list(db, "catalogue").sort((a, b) => a.cat.localeCompare(b.cat));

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
          <Card
            title="Your services and prices"
            action={
              <Button variant="line" size="sm" onClick={() => setCat("")}>
                <Plus /> Add
              </Button>
            }
          >
            {catalogue.map((c) => (
              <button key={c.id} onClick={() => setCat(c.id)} className="flex w-full items-center gap-3 border-b border-line py-2.5 text-left last:border-0 hover:bg-raised/60">
                <span className="flex-1">
                  <b className="text-sm">{c.name}</b>
                  <span className="block text-xs text-soft">{c.cat}</span>
                </span>
                <b className="tabular text-sm">{rupees(c.rate)}</b>
              </button>
            ))}
            {!catalogue.length && <p className="text-sm text-soft">None yet.</p>}
          </Card>
          <Card
            title="Packages"
            action={
              <Button variant="line" size="sm" onClick={() => setPk(-1)}>
                <Plus /> Add
              </Button>
            }
          >
            {db.settings.packages.map((p, i) => (
              <button key={i} onClick={() => setPk(i)} className="block w-full border-b border-line py-2.5 text-left last:border-0 hover:bg-raised/60">
                <b className="text-sm">{p.name}</b>
                <span className="block text-xs text-soft">{p.items.map((id) => db.catalogue[id]?.name).filter(Boolean).join(", ")}</span>
              </button>
            ))}
            {!db.settings.packages.length && <p className="text-sm text-soft">None yet.</p>}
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
      {cat !== null && <CatalogueSheet id={cat} onClose={() => setCat(null)} />}
      {pk !== null && <PackageSheet index={pk} onClose={() => setPk(null)} />}
      {inviteOpen && <InviteSheet onClose={() => setInviteOpen(false)} />}
      {pwOpen && <PasswordSheet onClose={() => setPwOpen(false)} />}
    </div>
  );
}

function CatalogueSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { db, put, remove } = useStore();
  const [c, setC] = useState<CatalogueItem>(() => db.catalogue[id] || { id: newId(), name: "", cat: "", rate: 0 });
  return (
    <Sheet
      open
      onClose={onClose}
      title={id ? "Edit service" : "Add service"}
      footer={
        <>
          {id && <ConfirmButton label="Delete" confirmLabel="Tap to delete" size="md" onConfirm={() => remove("catalogue", id).then((ok) => ok && onClose())} />}
          <Button variant="line" onClick={onClose}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={async () => c.name.trim() && (await put("catalogue", { ...c, name: c.name.trim(), cat: c.cat.trim() || "Other" })) && onClose()}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4">
        <Field label="Service name">
          <Input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} />
        </Field>
        <Field label="Category">
          <Input value={c.cat} list="ccat" onChange={(e) => setC({ ...c, cat: e.target.value })} />
        </Field>
        <Field label="Usual customer price (₹)">
          <Input type="number" min={0} value={c.rate || ""} onChange={(e) => setC({ ...c, rate: Number(e.target.value) })} />
        </Field>
        <DataList id="ccat" options={DEF_CATS} />
      </div>
    </Sheet>
  );
}

function PackageSheet({ index, onClose }: { index: number; onClose: () => void }) {
  const { db, saveSettings } = useStore();
  const [p, setP] = useState<Package>(() => (index >= 0 ? structuredClone(db.settings.packages[index]) : { name: "", items: [] }));
  const save = async (packages: Package[]) => (await saveSettings({ ...db.settings, packages })) && onClose();
  return (
    <Sheet
      open
      onClose={onClose}
      title={index >= 0 ? "Edit package" : "Add package"}
      footer={
        <>
          {index >= 0 && <ConfirmButton label="Delete" confirmLabel="Tap to delete" size="md" onConfirm={() => save(db.settings.packages.filter((_, i) => i !== index))} />}
          <Button variant="line" onClick={onClose}>
            Cancel
          </Button>
          <Button
            className="flex-1"
            onClick={() => {
              const np = { name: p.name.trim() || "Package", items: p.items };
              const l = [...db.settings.packages];
              if (index >= 0) l[index] = np;
              else l.push(np);
              save(l);
            }}
          >
            Save
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3">
        <Field label="Package name">
          <Input value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} />
        </Field>
        <b className="text-sm">Services in this package</b>
        {list(db, "catalogue").map((c) => (
          <label key={c.id} className="flex items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              className="h-5 w-5 accent-[rgb(var(--brand))]"
              checked={p.items.includes(c.id)}
              onChange={(e) => setP({ ...p, items: e.target.checked ? [...p.items, c.id] : p.items.filter((x) => x !== c.id) })}
            />
            <span className="flex-1">{c.name}</span>
            <span className="text-soft">{rupees(c.rate)}</span>
          </label>
        ))}
      </div>
    </Sheet>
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
