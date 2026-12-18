import { CheckCircle2, Copy, Instagram, MapPin, MessageCircle } from "lucide-react";
import { useState, type FormEvent } from "react";
import { BUSINESS, FUNCTIONS, HALL_CHOICES, PACKAGES, SOURCES, instagramUrl } from "../content/site";
import { enquiryMessage, enquirySchema, type Enquiry } from "../lib/enquiry";
import { Reveal } from "./Reveal";

type State = { kind: "idle" } | { kind: "sending" } | { kind: "done"; msg: string; stored: boolean };

export function EnquiryForm() {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const minDate = new Date().toISOString().slice(0, 10);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const raw = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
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
          <p className="kicker">Check a date</p>
          <h2 className="h2">Tell us about your function</h2>
          <p className="lead mt-5">Share the details and we reply on WhatsApp within two hours, between 9 am and 9 pm.</p>
          <div className="mt-9 grid gap-3">
            {[
              { icon: MessageCircle, label: "WhatsApp", value: BUSINESS.phoneDisplay, href: `https://wa.me/${BUSINESS.whatsapp}`, ext: true },
              { icon: MapPin, label: "We serve", value: `${BUSINESS.town} and nearby towns, ${BUSINESS.region}` },
              ...(BUSINESS.instagram ? [{ icon: Instagram, label: "See our work", value: `@${BUSINESS.instagram} on Instagram`, href: instagramUrl(), ext: true }] : []),
            ].map(({ icon: Icon, label, value, href, ext }) => {
              const body = (
                <>
                  <span className="grid h-12 w-12 flex-none place-items-center rounded-2xl bg-night text-gold-light transition-transform duration-500 ease-silk group-hover:-rotate-6 group-hover:scale-105">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block font-caps text-[10px] font-semibold tracking-[0.3em] text-gold-deep">{label.toUpperCase()}</span>
                    <span className="mt-0.5 block font-semibold">{value}</span>
                  </span>
                </>
              );
              return href ? (
                <a key={label} href={href} target={ext ? "_blank" : undefined} rel="noopener" className="group flex items-center gap-4 rounded-2xl p-2 transition-colors hover:bg-surface">
                  {body}
                </a>
              ) : (
                <div key={label} className="group flex items-center gap-4 p-2">
                  {body}
                </div>
              );
            })}
          </div>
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
              <label className="field sm:col-span-2">
                What you need
                <textarea className="input min-h-28 py-3" name="needs" placeholder="Functions (haldi, mehendi, reception…), decoration, photography, food…" />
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
