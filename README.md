# Nandan Events — Customer website

Public website for Nandan Events (Kavali) and the private event-tracking page customers receive.

**Stack:** React 18 · TypeScript · Vite · Tailwind CSS · Node.js serverless functions (Vercel) · Supabase Postgres · Zod

The management desk lives on the [`desk`](../../tree/desk) branch and deploys separately.
Full design: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Pages and API

| Route | What |
|---|---|
| `/` | Marketing site: functions, process, packages, hall finder, enquiry form, FAQ |
| `/track/:token` | Customer's private, live view of their event (`/track/demo` shows a sample) |
| `/t/?k=…` | Old-style links, redirected to `/track/…` |
| `POST /api/enquiries` | Stores a validated, rate-limited enquiry for the team |
| `GET /api/track/:token` | Customer-safe booking view from `get_tracking()` |
| `GET /api/health` | Health probe |

## Run locally

```bash
npm install
cp .env.example .env.local   # optional; without keys the site runs in demo mode
npm run dev                  # http://localhost:5173 — UI and /api together
npm run check                # typecheck + tests + production build
```

## Deploy (Vercel)

Project settings: framework **Vite**, production branch **customer**. Environment variables:

| Name | Scope |
|---|---|
| `DATABASE_URL` | Server, **Sensitive**: pooler string for the `nandan_api` login |
| `MIGRATIONS_DATABASE_URL` | Optional, **Sensitive**: admin string; build applies pending migrations |
| `TEAM_EMAILS` | Optional: emails synced into the team list when migrations run |
| `VITE_BUSINESS_NAME`, `VITE_WHATSAPP`, `VITE_PHONE_DISPLAY`, `VITE_DESK_URL` | Public |

Database schema: `supabase/migrations/`, tracked in `ops.schema_migrations`. When
`MIGRATIONS_DATABASE_URL` is set, each build applies pending files once (`scripts/migrate.mjs`);
otherwise apply them from the Supabase SQL editor. v1 data (`public.docs`) is imported automatically.
