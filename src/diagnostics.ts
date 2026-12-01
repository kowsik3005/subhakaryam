/**
 * Self-diagnosing panel for "stuck loading" reports we can't reproduce ourselves. It works by
 * plain DOM manipulation (not React), catches global JS errors, and probes network reachability,
 * then renders everything as visible text — so a phone screenshot is enough to see the real cause.
 * It sits above the app's own content, not over it, so whatever the app renders stays visible too.
 */
const lines: string[] = [];
let panel: HTMLPreElement | null = null;

function render() {
  if (!panel) {
    panel = document.createElement("pre");
    panel.id = "diagnostics";
    panel.style.cssText = "margin:0;padding:12px;background:#1a0e0e;color:#fde7e7;font:11px/1.5 monospace;white-space:pre-wrap;word-break:break-word;";
    document.body.prepend(panel);
  }
  panel.textContent = lines.join("\n");
}

function log(label: string, detail: string) {
  lines.push(`[${new Date().toISOString().slice(11, 19)}] ${label}: ${detail}`);
  render();
}

window.addEventListener("error", (e) => log("JS error", e.error?.stack || e.message || String(e)));
window.addEventListener("unhandledrejection", (e) => {
  const r = e.reason as { message?: string; stack?: string } | undefined;
  log("Unhandled promise rejection", r?.stack || r?.message || String(e.reason));
});

export function startDiagnostics(supabaseUrl: string, supabaseAnonKey: string, repoSession: () => Promise<unknown>) {
  log("boot", `${location.href} · ${navigator.userAgent}`);
  render();

  fetch("/api/health")
    .then((r) => r.text().then((t) => log("GET /api/health", `${r.status} ${t.slice(0, 200)}`)))
    .catch((e) => log("GET /api/health FAILED", (e as Error).message));

  if (supabaseUrl) {
    fetch(`${supabaseUrl}/auth/v1/health`, { headers: { apikey: supabaseAnonKey } })
      .then((r) => r.text().then((t) => log("Reach Supabase auth (with key)", `${r.status} ${t.slice(0, 150)}`)))
      .catch((e) => log("Reach Supabase auth FAILED", (e as Error).message));
  }

  log("repo.session()", "calling now...");
  const started = Date.now();
  let settled = false;
  repoSession()
    .then((u) => {
      settled = true;
      log("repo.session() RESOLVED", `after ${Date.now() - started}ms: ${JSON.stringify(u)}`);
    })
    .catch((e) => {
      settled = true;
      log("repo.session() REJECTED", `after ${Date.now() - started}ms: ${(e as Error).message || String(e)}`);
    });
  setTimeout(() => {
    if (!settled) log("repo.session() STILL PENDING", `after ${Date.now() - started}ms — this is the hang`);
  }, 6000);
}
