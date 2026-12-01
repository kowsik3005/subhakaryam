import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Serves the Vercel functions in /api during `npm run dev`, so the whole site (UI and Node API)
 * runs locally with one command. On Vercel the same files run as serverless functions.
 */
function vercelApiDev(): Plugin {
  return {
    name: "vercel-api-dev",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/api/")) return next();
        const url = new URL(req.url, "http://localhost");
        const parts = url.pathname.replace(/^\/api\//, "").split("/").filter(Boolean);
        if (!parts.length || parts.some((p) => p.startsWith("_"))) return next();
        let file = resolve("api", ...parts) + ".ts";
        const query: Record<string, string> = Object.fromEntries(url.searchParams);
        if (!existsSync(file) && parts.length === 2) {
          file = resolve("api", parts[0], "[token].ts");
          query.token = decodeURIComponent(parts[1]);
        }
        if (!existsSync(file)) return next();
        let raw = "";
        for await (const c of req) raw += c;
        let body: unknown;
        try {
          body = raw ? JSON.parse(raw) : undefined;
        } catch {
          body = raw;
        }
        const vreq = Object.assign(req, { query, body });
        const vres = Object.assign(res, {
          status(code: number) {
            res.statusCode = code;
            return vres;
          },
          send(b: string) {
            res.end(b);
            return vres;
          },
        });
        try {
          const mod = await server.ssrLoadModule(file);
          await mod.default(vreq, vres);
        } catch (e) {
          server.config.logger.error(String(e));
          res.statusCode = 500;
          res.end(JSON.stringify({ error: "dev_handler_failed" }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return {
    plugins: [react(), vercelApiDev()],
    build: { target: "es2020", sourcemap: false },
    test: { environment: "node", include: ["src/**/*.test.ts", "api/**/*.test.ts"] },
  } as never;
});
