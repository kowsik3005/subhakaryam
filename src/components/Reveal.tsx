import type { CSSProperties, ReactNode } from "react";
import { useInView } from "../lib/motion";

export type RevealFx = "up" | "left" | "right" | "zoom" | "blur" | "clip";

/** Animates content in the first time it scrolls into view. */
export function Reveal({
  children,
  delay = 0,
  fx = "up",
  className = "",
  style,
}: {
  children: ReactNode;
  delay?: number;
  fx?: RevealFx;
  className?: string;
  style?: CSSProperties;
}) {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} data-fx={fx} className={`reveal ${inView ? "is-in" : ""} ${className}`} style={{ transitionDelay: `${delay}ms`, ...style }}>
      {children}
    </div>
  );
}

/** Splits a line into words that rise one after another. */
export function Words({ text, start = 0, step = 70, className = "" }: { text: string; start?: number; step?: number; className?: string }) {
  return (
    <>
      {text.split(" ").map((w, i) => (
        <span key={i} className={`word ${className}`}>
          <span style={{ animationDelay: `calc(var(--intro, 0s) + ${start + i * step}ms)` }}>{w}</span>
          {"\u00a0"}
        </span>
      ))}
    </>
  );
}
