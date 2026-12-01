/**
 * Self-diagnosing panel for "stuck loading" reports we can't reproduce ourselves. It works by
 * plain DOM manipulation (not React), catches global JS errors, and probes network reachability,
 * then renders everything as visible text — so a phone screenshot is enough to see the real cause.
 * Safe to leave in: it stays invisible unless something is actually wrong or taking too long.
 */
const lines: string[] = [];
let panel: HTMLPreElement | null = null;

function show() {
  if (!panel) {
    panel = document.createElement("pre");
    panel.id = "diagnostics";
    panel.style.cssText =
      "position:fixed;inset:0;margin:0;padding:16px;background:#1a0e0e;color:#fde7e7;font:12px/1.5 monospace;white-space:pre-wrap;overflow:auto;z-index:2147483647;display:none";
    document.body.appendChild(panel);
  }
  panel.style.display = "block";
  panel.textContent = lines.join("\n");
}

function log(label: string, detail: string) {
  lines.push(`[${new Date().toISOString().slice(11, 19)}] ${label}: ${detail}`);
  if (panel?.style.display === "block") show();
}

window.addEventListener("error", (e) => {
  log("JS error", e.error?.stack || e.message || String(e));
  show();
});
window.addEventListener("unhandledrejection", (e) => {
  const r = e.reason as { message?: string; stack?: string } | undefined;
  log("Unhandled promise rejection", r?.stack || r?.message || String(e.reason));
  show();
});

export function startDiagnostics(supabaseUrl: string) {
  log("boot", `${location.href} · ${navigator.userAgent}`);

  fetch("/api/health")
    .then((r) => r.text().then((t) => log("GET /api/health", `${r.status} ${t.slice(0, 200)}`)))
    .catch((e) => log("GET /api/health FAILED", (e as Error).message));

  if (supabaseUrl) {
    fetch(`${supabaseUrl}/auth/v1/health`)
      .then((r) => log("Reach Supabase auth", `${r.status}`))
      .catch((e) => log("Reach Supabase auth FAILED", (e as Error).message));
  }

  // However the app is doing, let the person see these results after a short wait.
  setTimeout(show, 9000);
}
