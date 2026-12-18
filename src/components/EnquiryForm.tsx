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

  const err = (k: string) => errors[k] && <span className="text-xs font-semibold text-kumkum dark:text-accent">{errors[k]}</span>;

  return (
    <section id="contact" className="band">
      <div className="wrap grid items-start gap-12 lg:grid-cols-[.9fr_1.1fr]">
        <Reveal>
          <p className="kicker">Check a date</p>
          <h2 className="h2">Tell us about your function</h2>
          <p className="lead mt-5">Share the details and we reply on WhatsApp within two hours, between 9 am and 9 pm.</p>
          <div className="mt-8 grid gap-5">
            <div className="flex gap-4">
              <span className="grid h-12 w-12 flex-none place-items-center rounded-2xl bg-tint text-accent">
                <MessageCircle className="h-5 w-5" />
              </span>
              <div>
                <b>WhatsApp</b>
                <br />
                <a className="text-soft hover:underline" href={`https://wa.me/${BUSINESS.whatsapp}`}>
                  {BUSINESS.phoneDisplay}
                </a>
              </div>
            </div>
            <div className="flex gap-4">
              <span className="grid h-12 w-12 flex-none place-items-center rounded-2xl bg-tint text-accent">
                <MapPin className="h-5 w-5" />
              </span>
              <div>
                <b>We serve</b>
                <br />
                <span className="text-soft">
                  {BUSINESS.town} and nearby towns, {BUSINESS.region}
                </span>
              </div>
            </div>
            {BUSINESS.instagram && (
              <div className="flex gap-4">
                <span className="grid h-12 w-12 flex-none place-items-center rounded-2xl bg-tint text-accent">
                  <Instagram className="h-5 w-5" />
                </span>
                <div>
                  <b>See our work</b>
                  <br />
                  <a className="text-soft hover:underline" href={instagramUrl()} target="_blank" rel="noopener">
                    @{BUSINESS.instagram} on Instagram
                  </a>
                </div>
              </div>
            )}
          </div>
        </Reveal>

        <Reveal delay={100}>
          {state.kind === "done" ? (
            <div className="card p-6 shadow-soft sm:p-8" aria-live="polite">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-8 w-8 text-leaf dark:text-leaf-400" />
                <h3 className="font-display text-2xl">{state.stored ? "We have your request" : "Your message is ready"}</h3>
              </div>
              <p className="mt-2 text-soft">
                {state.stored ? "Our team has been notified. To reach us even faster, send it on WhatsApp too." : "Send it to us on WhatsApp and we will reply shortly."}
              </p>
              <pre className="mt-5 whitespace-pre-wrap rounded-2xl border-[1.5px] border-dashed border-leaf/50 bg-tint p-4 font-sans text-sm">{state.msg}</pre>
              <div className="mt-5 flex flex-wrap gap-3">
                <a className="btn-primary" target="_blank" rel="noopener" href={`https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(state.msg)}`}>
                  <MessageCircle className="h-4 w-4" /> Open WhatsApp
                </a>
                <button
                  type="button"
                  className="btn-ghost"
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
            <form onSubmit={submit} noValidate className="card grid gap-4 p-6 shadow-soft sm:grid-cols-2 sm:p-8">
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
              <button className="btn-primary sm:col-span-2" disabled={state.kind === "sending"}>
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
