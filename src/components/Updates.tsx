import { useState } from "react";
import type { TrackingUpdate } from "../domain/types";
import { updateLines } from "../lib/updates";

const FIRST = 4;

/** What changed on the event, newest first, in plain words. */
export function Updates({ list }: { list?: TrackingUpdate[] }) {
  const [all, setAll] = useState(false);
  const lines = updateLines(list);
  if (!lines.length) return null;
  const shown = all ? lines : lines.slice(0, FIRST);
  return (
    <section className="card animate-rise p-5 shadow-soft sm:p-6">
      <h2 className="mb-2 text-lg font-extrabold">Latest updates</h2>
      <ul>
        {shown.map((l, i) => (
          <li key={i} className="flex items-baseline gap-3 border-b border-line py-2.5 last:border-0">
            <span className={`h-2.5 w-2.5 flex-none rounded-full ${l.day === "Today" ? "bg-leaf" : "bg-line"}`} />
            <span className="min-w-0 flex-1">
              <b className="block break-words">{l.text}</b>
              {l.detail && <span className="block text-sm text-soft">{l.detail}</span>}
            </span>
            <span className="flex-none text-sm text-soft">{l.day}</span>
          </li>
        ))}
      </ul>
      {lines.length > FIRST && (
        <button type="button" className="mt-1 min-h-11 text-sm font-bold text-kumkum underline-offset-4 hover:underline dark:text-accent" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${lines.length} updates`}
        </button>
      )}
    </section>
  );
}
