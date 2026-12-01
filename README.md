# Nandan Events — Management desk

The internal app the founders use to run every booking: enquiry → plan → agreement → advance →
team → preparation → event day → settlement.

**Stack:** React 18 · TypeScript · Vite · Tailwind CSS · Supabase (Postgres, Auth, Realtime, RLS) · jsPDF · Node.js health function on Vercel

The public website lives on the [`customer`](../../tree/customer) branch and deploys separately.
Full design: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Features

- **Today**: what needs you now, overdue payments, coming events, key numbers
- **Events**: search and filter; each event shows an 8-step journey and the single next step
- **Event page**: services and vendor assignment with availability checks, hall holds, payment
  plan, receipts, vendor payouts and margin, agreement PDF + WhatsApp summary, checklist,
  day plan PDF, customer tracking link, notes
- **New booking** wizard with packages and price list; can start from a website enquiry
- **Enquiries** inbox fed live from the customer website
- **Money**: month totals, six-month chart, CSV export
- **People**: vendors (scores, backups, dues) and halls
- **Settings**: business details, agreement terms, price list, packages
- Live sync between team members, optimistic updates with rollback, light and dark themes, phone and desktop layouts

## Run locally

```bash
npm install
cp .env.example .env.local   # leave keys empty for demo mode
npm run dev                  # http://localhost:5173
npm run check                # typecheck + tests + production build
```

## Deploy (Vercel)

Project settings: framework **Vite**, production branch **desk**. Environment variables:
`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_CUSTOMER_SITE_URL`.

The database schema is applied automatically by the customer project's build (see its
`DATABASE_URL` and `TEAM_EMAILS`). In Supabase, add the desk URL under Authentication → URL
configuration so login links open the desk.
