import { X } from "lucide-react";
import { forwardRef, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { createPortal } from "react-dom";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");
export { cx };

type Variant = "primary" | "dark" | "line" | "ghost" | "success" | "gold" | "danger";
const VARIANT: Record<Variant, string> = {
  primary: "bg-brand text-onbrand hover:brightness-110 shadow-[0_1px_2px_rgba(60,40,10,.18)]",
  dark: "bg-ink text-bg hover:opacity-90",
  line: "border border-line bg-surface text-ink shadow-[0_1px_1px_rgba(0,0,0,.03)] hover:bg-raised",
  ghost: "text-soft hover:bg-raised hover:text-ink",
  success: "bg-ok text-white hover:brightness-110",
  gold: "bg-gold text-onbrand hover:brightness-110",
  danger: "text-bad hover:bg-bad-soft",
};

export const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg"; wide?: boolean }>(
  ({ variant = "primary", size = "md", wide, className, ...p }, ref) => (
    <button
      ref={ref}
      {...p}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition active:scale-[.98] disabled:pointer-events-none disabled:opacity-50 [&_svg]:h-4 [&_svg]:w-4",
        size === "sm" ? "min-h-8 px-2.5 text-[13px]" : size === "lg" ? "min-h-12 px-5 text-[15px]" : "min-h-10 px-3.5 text-sm",
        wide && "w-full",
        VARIANT[variant],
        className,
      )}
    />
  ),
);

export function LinkButton({ variant = "primary", size = "md", wide, className, ...p }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: Variant; size?: "sm" | "md"; wide?: boolean }) {
  return (
    <a
      {...p}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-lg font-semibold no-underline transition active:scale-[.98] [&_svg]:h-4 [&_svg]:w-4",
        size === "sm" ? "min-h-8 px-2.5 text-[13px]" : "min-h-10 px-3.5 text-sm",
        wide && "w-full",
        VARIANT[variant],
        className,
      )}
    />
  );
}

export function Card({ title, action, children, className, id }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cx("card p-4 sm:p-5", id && "scroll-mt-28", className)}>
      {(title || action) && (
        <header className="mb-3 flex items-center gap-2">
          {title && <h3 className="flex min-w-0 flex-1 items-center gap-2 text-[15px] font-semibold tracking-tight [&>span]:min-w-0 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:text-mute">{title}</h3>}
          {action && <div className="flex flex-none gap-2">{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export type PillTone = "ok" | "warn" | "bad" | "mute" | "info" | "brand";
const PILL: Record<PillTone, string> = {
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  mute: "bg-raised text-soft",
  info: "bg-info-soft text-info",
  brand: "bg-brand-soft text-brand-ink",
};
export function Pill({ tone = "mute", children, className }: { tone?: PillTone; children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium", PILL[tone], className)}>{children}</span>;
}

export function Dot({ tone }: { tone: PillTone }) {
  const c = { ok: "bg-ok", warn: "bg-warn", bad: "bg-bad", mute: "bg-mute", info: "bg-info", brand: "bg-brand" }[tone];
  return <span className={cx("h-2.5 w-2.5 flex-none rounded-full", c)} />;
}

export function Progress({ value, tone = "brand", className }: { value: number; tone?: "brand" | "ok"; className?: string }) {
  return (
    <div className={cx("h-1.5 overflow-hidden rounded-full bg-line", className)}>
      <div className={cx("h-full rounded-full transition-[width] duration-700", tone === "ok" ? "bg-ok" : "bg-brand")} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-soft">{children}</div>;
}

/**
 * A labelled form control. Use `group` when the children are several buttons (chips): a
 * <label> would swallow their names, so it renders a labelled group instead.
 */
export function Field({ label, hint, children, className, group }: { label: string; hint?: string; children: ReactNode; className?: string; group?: boolean }) {
  if (group)
    return (
      <div role="group" aria-label={label} className={cx("label", className)}>
        <span>{label}</span>
        {children}
        {hint && <span className="text-xs font-normal text-mute">{hint}</span>}
      </div>
    );
  return (
    <label className={cx("label", className)}>
      {label}
      {children}
      {hint && <span className="text-xs font-normal text-mute">{hint}</span>}
    </label>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => <input ref={ref} {...p} className={cx("input", className)} />);
export const Select = ({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={cx("input pr-8", className)} />;
export const Textarea = ({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={cx("input min-h-24 py-2.5", className)} />;

const NEW_CAT = "__new__";
/** A real dropdown of categories (works on every phone), plus "Type a new category…" for anything else. */
export function CategoryPicker({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  const opts = [...new Set(options.map((o) => o.trim()).filter(Boolean))];
  const [typing, setTyping] = useState(false);
  const custom = typing || (!!value && !opts.includes(value));
  return (
    <span className="grid grid-cols-1 gap-2">
      <Select
        aria-label="Category"
        value={custom ? NEW_CAT : value}
        onChange={(e) => {
          if (e.target.value === NEW_CAT) {
            setTyping(true);
            onChange("");
          } else {
            setTyping(false);
            onChange(e.target.value);
          }
        }}
      >
        <option value="" disabled>
          Choose a category
        </option>
        {opts.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
        <option value={NEW_CAT}>+ Type a new category…</option>
      </Select>
      {custom && <Input autoFocus={typing} value={value} placeholder="New category name" aria-label="New category name" onChange={(e) => onChange(e.target.value)} />}
    </span>
  );
}

export function DataList({ id, options }: { id: string; options: string[] }) {
  return (
    <datalist id={id}>
      {options.map((o) => (
        <option key={o} value={o} />
      ))}
    </datalist>
  );
}

/** Choice row with a radio dot, used for picking halls and vendors. */
export function Option({ selected, disabled, onClick, title, sub, status, statusTone }: { selected: boolean; disabled?: boolean; onClick: () => void; title: ReactNode; sub?: ReactNode; status?: ReactNode; statusTone?: PillTone }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        "flex w-full items-start gap-3 rounded-lg border p-3 text-left transition",
        selected ? "border-brand bg-brand-soft/60" : "border-line bg-surface hover:border-soft",
        disabled && "cursor-not-allowed opacity-55",
      )}
    >
      <span className={cx("mt-0.5 grid h-5 w-5 flex-none place-items-center rounded-full border-2", selected ? "border-brand" : "border-line")}>{selected && <span className="h-2.5 w-2.5 rounded-full bg-brand" />}</span>
      <span className="grid grid-cols-1 min-w-0 flex-1 gap-0.5">
        <b className="text-[15px]">{title}</b>
        {sub && <span className="text-[13px] text-soft">{sub}</span>}
        {status && <span className={cx("text-[13px] font-semibold", statusTone === "bad" ? "text-bad" : statusTone === "warn" ? "text-warn" : "text-ok")}>{status}</span>}
      </span>
    </button>
  );
}

export function Chip({ active, children, onClick }: { active?: boolean; children: ReactNode; onClick?: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx("min-h-8 whitespace-nowrap rounded-full border px-3 text-[13px] font-medium transition", active ? "border-ink bg-ink text-bg" : "border-line bg-surface text-ink hover:bg-raised")}
    >
      {children}
    </button>
  );
}

/**
 * Modal sheet: slides up from the bottom on phones, centred dialog on larger screens.
 * Closes on Escape and backdrop click; focus moves into it and returns afterwards.
 */
export function Sheet({ open, onClose, title, sub, children, footer, wide }: { open: boolean; onClose: () => void; title: ReactNode; sub?: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => ref.current?.querySelector<HTMLElement>("input,select,textarea,button:not([data-x])")?.focus(), 50);
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", key);
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      document.removeEventListener("keydown", key);
      document.body.style.overflow = "";
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex animate-fade items-end justify-center bg-black/40 backdrop-blur-[1px] sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} className={cx("flex max-h-[92vh] w-full animate-sheet flex-col rounded-t-2xl border border-line bg-surface shadow-pop sm:rounded-2xl", wide ? "sm:max-w-2xl" : "sm:max-w-lg")}>
        <header className="flex items-start gap-3 px-5 pb-2 pt-5">
          <div className="flex-1">
            <h2 id={titleId} className="text-lg font-semibold tracking-tight">
              {title}
            </h2>
            {sub && <p className="mt-0.5 text-sm text-soft">{sub}</p>}
          </div>
          <button data-x type="button" onClick={onClose} aria-label="Close" className="grid grid-cols-1 h-8 w-8 place-items-center rounded-md text-soft hover:bg-raised hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 pb-4 pt-2">{children}</div>
        {footer && <footer className="flex gap-2 border-t border-line px-5 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

/** Two-tap confirm for destructive actions, without a blocking dialog. */
export function ConfirmButton({ label, confirmLabel, onConfirm, variant = "ghost", size = "sm" }: { label: string; confirmLabel: string; onConfirm: () => void; variant?: Variant; size?: "sm" | "md" }) {
  const [armed, setArmed] = useStateTimeout();
  return (
    <Button type="button" variant={armed ? "danger" : variant} size={size} onClick={() => (armed ? onConfirm() : setArmed())}>
      {armed ? confirmLabel : label}
    </Button>
  );
}

function useStateTimeout(): [boolean, () => void] {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(() => setOn(false), 3500);
    return () => clearTimeout(t);
  }, [on]);
  return [on, () => setOn(true)];
}
