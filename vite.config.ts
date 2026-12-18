import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { BUSINESS, FAQ, FUNCTIONS } from "./src/content/site";
import { cleanUrl, headTags, robots, sitemap, type SeoInput } from "./src/lib/seo";

/**
 * Search-engine setup, built from the business details at build time: canonical address, Google
 * structured data (local business, services, FAQ), sitemap.xml and robots.txt. The site address
 * comes from VITE_SITE_URL, or from Vercel's production domain when that is not set.
 */
function seo(): Plugin {
  const input = (): SeoInput => {
    const e = process.env;
    const insta = (e.VITE_INSTAGRAM || BUSINESS.instagram).trim().replace(/^@/, "");
    return {
      siteUrl: cleanUrl(e.VITE_SITE_URL || e.VERCEL_PROJECT_PRODUCTION_URL || ""),
      name: e.VITE_BUSINESS_NAME || "Nandan Events",
      description: "Weddings, engagements, birthdays, seemantham, housewarmings and every family function in Kavali and around Nellore, planned by one trusted team: decor, makeup, mehendi, photography, DJ and halls.",
      phone: e.VITE_PHONE_DISPLAY || BUSINESS.phoneDisplay,
      instagramUrl: insta ? `https://www.instagram.com/${encodeURIComponent(insta)}/` : "",
      town: "Kavali",
      region: "SPSR Nellore district",
      postalCode: "524201",
      services: FUNCTIONS,
      faq: FAQ,
      built: new Date().toISOString().slice(0, 10),
    };
  };
  return {
    name: "nandan-seo",
    transformIndexHtml(html) {
      return html.replace("<!--seo-->", headTags(input()));
    },
    generateBundle() {
      const i = input();
      this.emitFile({ type: "asset", fileName: "robots.txt", source: robots(i) });
      const map = sitemap(i);
      if (map) this.emitFile({ type: "asset", fileName: "sitemap.xml", source: map });
    },
  };
}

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
    plugins: [react(), vercelApiDev(), seo()],
    build: { target: "es2020", sourcemap: false },
    test: { environment: "node", include: ["src/**/*.test.ts", "api/**/*.test.ts"] },
  } as never;
});
