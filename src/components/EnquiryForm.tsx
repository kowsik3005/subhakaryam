import { CheckCircle2, Clock, Copy, Instagram, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { useState, type FormEvent } from "react";
import { BUSINESS, CONTACTS, FUNCTIONS, HALL_CHOICES, PACKAGES, SERVICE_GROUPS, SOURCES, instagramUrl, telUrl, whatsappUrl } from "../content/site";
import { enquiryMessage, enquirySchema, type Enquiry } from "../lib/enquiry";
import { Diamond } from "./Brand";
import { Reveal } from "./Reveal";
import { CatalogueButton } from "./Sections";

/** One person to reach, with Call and WhatsApp buttons. */
function ContactRow({ label, name, phone, digits }: { label: string; name: string; phone: string; digits: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-line bg-surface p-4">
      <div className="min-w-0 flex-1">
        <span className="block font-caps text-[10px] font-semibold tracking-[0.3em] text-gold-deep">{label.toUpperCase()}</span>
        <span className="mt-0.5 block font-semibold">
          {name} · <span className="whitespace-nowrap">{phone}</span>
        </span>
      </div>
      <div className="flex gap-2">
        <a href={telUrl(phone)} aria-label={`Call ${name} on ${phone}`} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-night px-4 text-sm font-bold text-gold-light transition hover:-translate-y-0.5">
          <Phone className="h-4 w-4" /> Call
        </a>
        <a href={whatsappUrl(`Namaskaram ${name}, I would like to plan a function with ${BUSINESS.name}.`, digits)} target="_blank" rel="noopener" aria-label={`WhatsApp ${name} on ${phone}`} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1f8f4e] px-4 text-sm font-bold text-white transition hover:-translate-y-0.5">
          <MessageCircle className="h-4 w-4" /> WhatsApp
        </a>
      </div>
    </div>
  );
}

type State = { kind: "idle" } | { kind: "sending" } | { kind: "done"; msg: string; stored: boolean };

export function EnquiryForm() {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const minDate = new Date().toISOString().slice(0, 10);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const picked = form.getAll("svc").map(String);
    const raw = Object.fromEntries(form) as Record<string, string>;
    delete raw.svc;
    // Ticked service groups go at the top of "What you need", so the API and the team see them as before.
    raw.needs = [picked.length ? `Services: ${picked.join(", ")}` : "", (raw.needs || "").trim()].filter(Boolean).join("\n");
    const parsed = enquirySchema.safeParse(raw);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const i of parsed.error.issues) errs[String(i.path[0])] ??= i.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    setState({ kind: "sending" });
    const data: Enquiry = parsed.data;
    let stored = false;
    try {
      const r = await fetch("/api/enquiries", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(raw) });
      stored = r.ok && (await r.json()).stored === true;
    } catch {
      /* The WhatsApp message below still reaches us. */
    }
    setState({ kind: "done", msg: enquiryMessage(data, BUSINESS.name), stored });
  }

  const err = (k: string) => errors[k] && <span className="text-xs font-semibold normal-case tracking-normal text-[#b3261e]">{errors[k]}</span>;

  return (
    <section id="contact" className="band relative overflow-hidden bg-tint/60">
      <div aria-hidden className="absolute -left-40 bottom-0 h-96 w-96 rounded-full bg-gold-light/30 blur-[100px]" />
      <div className="wrap relative grid items-start gap-12 lg:grid-cols-[.85fr_1.15fr]">
        <Reveal fx="left" className="lg:sticky lg:top-28">
          <p className="kicker">Contact us</p>
          <h2 className="h2">Tell us about your function</h2>
          <p className="lead mt-5">Call, WhatsApp or send the form. {BUSINESS.reply}, between 9 am and 9 pm.</p>
          <div className="mt-8 grid gap-3">
            <ContactRow label="Main line" name={BUSINESS.short} phone={BUSINESS.phoneDisplay} digits={BUSINESS.whatsapp} />
            {CONTACTS.map((c) => (
              <ContactRow key={c.name} label="Talk to" name={c.name} phone={c.phoneDisplay} digits={c.digits} />
            ))}
          </div>
          <ul className="mt-6 grid gap-3 text-[15px]">
            <li>
              <a href={`mailto:${BUSINESS.email}`} className="group flex items-center gap-3 transition-colors hover:text-gold-deep">
                <Mail className="h-5 w-5 flex-none text-gold-deep" /> <span className="break-all font-semibold">{BUSINESS.email}</span>
              </a>
            </li>
            {BUSINESS.instagram && (
              <li>
                <a href={instagramUrl()} target="_blank" rel="noopener" className="group flex items-center gap-3 transition-colors hover:text-gold-deep">
                  <Instagram className="h-5 w-5 flex-none text-gold-deep" /> <span className="font-semibold">@{BUSINESS.instagram}</span> <span className="text-soft">on Instagram</span>
                </a>
              </li>
            )}
            <li className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 flex-none text-gold-deep" />
              <span>
                <span className="font-semibold">{BUSINESS.address.join(", ")}</span>
                <span className="block text-soft">{BUSINESS.reach}.</span>
              </span>
            </li>
            <li className="flex items-center gap-3">
              <Clock className="h-5 w-5 flex-none text-gold-deep" /> <span className="font-semibold">{BUSINESS.hours}</span>
            </li>
          </ul>
          <CatalogueButton className="btn-ghost mt-7 text-gold-deep" />
        </Reveal>

        <Reveal delay={120} fx="right">
          {state.kind === "done" ? (
            <div className="card animate-pop p-6 shadow-lift sm:p-9" aria-live="polite">
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-gold-light to-gold-deep text-night shadow-glow"><CheckCircle2 className="h-6 w-6" /></span>
                <h3 className="font-display text-3xl font-semibold">{state.stored ? "We have your request" : "Your message is ready"}</h3>
              </div>
              <p className="mt-2 text-soft">
                {state.stored ? "Our team has been notified. To reach us even faster, send it on WhatsApp too." : "Send it to us on WhatsApp and we will reply shortly."}
              </p>
              <pre className="mt-5 whitespace-pre-wrap rounded-2xl border-[1.5px] border-dashed border-gold/50 bg-tint p-4 font-sans text-sm">{state.msg}</pre>
              <div className="mt-5 flex flex-wrap gap-3">
                <a className="btn-gold" target="_blank" rel="noopener" href={`https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(state.msg)}`}>
                  <MessageCircle className="h-4 w-4" /> Open WhatsApp
                </a>
                <button
                  type="button"
                  className="btn-ghost text-gold-deep"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(state.msg);
                      setCopied(true);
                    } catch {
                      setCopied(false);
                    }
                  }}
                >
                  <Copy className="h-4 w-4" /> {copied ? "Copied" : "Copy message"}
                </button>
                <button type="button" className="btn text-soft hover:text-ink" onClick={() => setState({ kind: "idle" })}>
                  Edit details
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="card relative grid gap-5 p-6 shadow-lift sm:grid-cols-2 sm:p-9">
              <div aria-hidden className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-gold to-transparent" />
              <p className="font-display text-2xl font-semibold sm:col-span-2">Your function details</p>
              <label className="field">
                Your name
                <input className="input" name="name" autoComplete="name" required />
                {err("name")}
              </label>
              <label className="field">
                Phone (WhatsApp)
                <input className="input" name="phone" inputMode="tel" autoComplete="tel" required />
                {err("phone")}
              </label>
              <label className="field">
                Function
                <select className="input" name="eventType" defaultValue={FUNCTIONS[0].title}>
                  {FUNCTIONS.map((f) => (
                    <option key={f.title}>{f.title}</option>
                  ))}
                  <option>Other</option>
                </select>
              </label>
              <label className="field">
                Date
                <input className="input" name="eventDate" type="date" min={minDate} required />
                {err("eventDate")}
              </label>
              <label className="field">
                Guests (approx.)
                <input className="input" name="guests" type="number" min={10} step={10} defaultValue={100} />
                {err("guests")}
              </label>
              <label className="field">
                Place (town or area)
                <input className="input" name="area" placeholder="e.g. Kavali, Musunur" />
              </label>
              <label className="field sm:col-span-2">
                Do you need a hall?
                <select className="input" name="hall" defaultValue={HALL_CHOICES[0]}>
                  {HALL_CHOICES.map((h) => (
                    <option key={h}>{h}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                Package
                <select className="input" name="pack" defaultValue="">
                  <option value="">Not sure yet</option>
                  {PACKAGES.map((p) => (
                    <option key={p.name}>{p.name}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                How did you hear about us?
                <select className="input" name="heard" defaultValue="">
                  <option value="">Choose one</option>
                  {SOURCES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <fieldset className="field sm:col-span-2">
                <legend className="mb-1.5">Services you need (tick any)</legend>
                <div className="flex flex-wrap gap-2">
                  {SERVICE_GROUPS.map((g) => (
                    <label key={g.title} className="cursor-pointer">
                      <input type="checkbox" name="svc" value={g.title} className="peer sr-only" />
                      <span className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-bg px-3.5 text-[13px] font-semibold normal-case tracking-normal text-ink transition peer-checked:border-gold peer-checked:bg-gold/15 peer-checked:text-gold-deep peer-focus-visible:ring-4 peer-focus-visible:ring-gold/25">
                        <Diamond className="h-2.5 w-2.5 text-gold" /> {g.title}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="field sm:col-span-2">
                Anything else you need
                <textarea className="input min-h-28 py-3" name="needs" placeholder="Functions (haldi, mehendi, reception…), purohit, mangala vadyam, wedding cars, menu ideas…" />
              </label>
              <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
              <button className="btn-gold mt-1 sm:col-span-2" disabled={state.kind === "sending"}>
                {state.kind === "sending" ? "Sending…" : "Send my request"}
              </button>
              <p className="text-center text-xs text-soft sm:col-span-2">We use your number only to reply about this function.</p>
            </form>
          )}
        </Reveal>
      </div>
    </section>
  );
}
