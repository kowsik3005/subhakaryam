# Nandan Events — System Architecture

Nandan Events plans family functions in Kavali (weddings, birthdays, housewarmings…). The platform is
two independently deployed web applications over one shared database.

| | Customer site | Management desk |
|---|---|---|
| Git branch | `customer` | `desk` |
| Audience | Public, families, customers | Founders and staff only |
| Purpose | Marketing site, enquiry form, private event-tracking page | Bookings, vendors, halls, money, agreements, receipts |
| Auth | None (tracking uses an unguessable token) | Supabase magic-link email + team allow-list |
| Indexing | Public pages indexed, `/track/*` `noindex` | Whole app `noindex` |
| Vercel project | `nandan-events` | `nandan-events-desk` |

---

## 1. High-level design (HLD)

```mermaid
flowchart LR
  subgraph Browser
    C[Customer site<br/>React SPA]
    D[Management desk<br/>React SPA]
  end
  subgraph Vercel
    CF[Node.js functions<br/>/api/enquiries<br/>/api/track/:token<br/>/api/health]
    DF[Node.js function<br/>/api/health]
    CS[(CDN: static assets)]
    DS[(CDN: static assets)]
  end
  subgraph Supabase
    PG[(Postgres<br/>+ Row-level security)]
    AU[Auth<br/>magic link]
    RT[Realtime]
  end
  C -- HTML/JS --> CS
  C -- JSON --> CF
  CF -- DATABASE_URL (pg) --> PG
  D -- HTML/JS --> DS
  D -- anon key + user JWT --> PG
  D --> AU
  RT -- live changes --> D
```

### Why this shape

* **Two apps, two blast radii.** The public site never ships desk code, desk routes or the
  desk's Supabase client. A bug or a leaked bundle on the public site exposes nothing internal.
* **Customer site → Node API → database.** The public browser holds **no database
  credentials at all**. Writes (enquiries) and reads (tracking) go through Vercel Node.js
  functions that validate input with Zod, rate-limit per IP, and connect to Postgres as
  `nandan_api`, a login that can call exactly two functions and read no tables.
* **Desk → database directly, guarded by RLS.** Team members are authenticated users; every
  table has row-level security allowing access only when the JWT email is in `team_members`.
  Talking to Postgres directly keeps the desk fast and gives live multi-user sync through
  Supabase Realtime, without an extra server tier to run.
* **Postgres enforces the business rules that matter most**: one hold per hall per date
  (primary key), positive payment amounts, unique receipt numbers and booking codes,
  foreign keys between bookings, payments, vendors and halls, and an append-only audit log.

### Non-functional properties

| Concern | How it is handled |
|---|---|
| Security | RLS on every table; anon role revoked; database credentials only in server env; strict CSP, HSTS, `X-Frame-Options: DENY`; tracking view hides costs, margins, vendor phones and notes; honeypot + rate limit on enquiries |
| Privacy | Tracking links are 144-bit random tokens, `noindex`, `Referrer-Policy: no-referrer`, and close automatically when the event is finished or cancelled |
| Performance | Static SPA on Vercel's CDN with immutable hashed assets; route-level code splitting; jsPDF (≈350 KB) loaded only when a PDF is made; Supabase client split into its own chunk |
| Availability | Stateless functions; Supabase managed Postgres with daily backups; `/api/health` on both apps for uptime monitoring |
| Offline / demo | With no Supabase keys, both apps run fully in demo mode so the UI can be reviewed safely |
| Auditability | Triggers write every insert/update/delete on bookings and payments to `audit_log` with the acting email |
| Accessibility | Semantic landmarks, labelled controls, focus-visible rings, keyboard-closable dialogs, `prefers-reduced-motion` honoured, light and dark themes |

---

## 2. Low-level design (LLD)

### 2.1 Data model

```mermaid
erDiagram
  team_members { text email PK; text name; text role }
  business_settings { smallint id PK; text name; text phone; text terms; text cancellation; jsonb packages }
  halls { uuid id PK; text name; text area; int capacity; text hall_type }
  vendors { uuid id PK; text name; text category; numeric rate; int score; bool is_backup }
  catalogue_items { uuid id PK; text name; text category; numeric rate }
  bookings { uuid id PK; text code UK; text status; date event_date; uuid hall_id FK; jsonb customer; jsonb items; jsonb schedule; jsonb tasks; jsonb runsheet; text track_token UK }
  payments { uuid id PK; uuid booking_id FK; numeric amount; date paid_on; text receipt_no UK }
  vendor_payments { uuid id PK; uuid booking_id FK; uuid vendor_id FK; uuid hall_id FK; numeric amount }
  booking_notes { uuid id PK; uuid booking_id FK; text body; text author }
  hall_holds { uuid hall_id PK; date hold_date PK; text state; uuid booking_id FK }
  enquiries { uuid id PK; text name; text phone; date event_date; text status }
  audit_log { bigint id PK; text table_name; text action; text actor; jsonb old_row; jsonb new_row }

  halls ||--o{ bookings : "venue"
  halls ||--o{ hall_holds : "calendar"
  bookings ||--o{ hall_holds : "holds"
  bookings ||--o{ payments : "received"
  bookings ||--o{ vendor_payments : "paid out"
  vendors ||--o{ vendor_payments : "to"
  halls ||--o{ vendor_payments : "to"
  bookings ||--o{ booking_notes : "activity"
```

**Event → functions → services.** A booking (the event) holds a list of functions (Haldi,
Mehendi, Reception…), each with its own date, time and guest count. Every line item belongs to
one function (or "Whole event") and carries its customer price, our cost and who delivers it.

**A hall is a service.** A line item with category `Hall` carries a `hallId`. Whenever a booking is
saved, the desk derives the hall calendar from these lines (`desiredHolds`): one `hall_holds` row per
hall per function date, `held` until the hall manager confirms, then `booked`. New halls are
booked, moved functions move their hall, removed or cancelled ones are released, and the save is
refused if another event already holds that hall that day (also enforced by the table's primary
key). Hall payouts are recorded in `vendor_payments.hall_id`.

**Booking is an aggregate root.** Its line items, payment schedule, programme, checklist and day
plan are JSONB inside the row: they are always read and written together with the booking and
never queried on their own. Money that actually moved (payments, vendor payments) and the hall
calendar are separate tables because they need their own constraints, indexes and audit trail.

Migration: `supabase/migrations/20261201000000_init.sql` (idempotent; safe to re-run).

### 2.2 Customer site (`customer` branch)

```
api/                      Vercel Node.js functions
  enquiries.ts            POST: validate (Zod) → rate-limit → insert via Postgres (server-side)
  track/[token].ts        GET: token format check → rpc get_tracking → customer-safe JSON
  health.ts               GET: liveness + whether the database is configured
  _lib/                   http helpers, rate limiter, Postgres pool, demo data
scripts/migrate.mjs       Applies supabase/migrations once each at build time; syncs TEAM_EMAILS
src/
  content/site.ts         All copy and business details (env-overridable)
  components/             Hero (animated mandapam SVG), sections, enquiry form, chrome
  pages/Home.tsx          Marketing one-pager
  pages/Track.tsx         Live event page (polls every 60 s while visible)
  lib/enquiry.ts          Zod schema shared by browser and server: one contract
  lib/tracking.ts         Derives progress, balance and instalment states
  domain/                 Types, money maths, formatting (shared with the desk)
```

**Enquiry sequence**

```mermaid
sequenceDiagram
  participant B as Browser
  participant F as /api/enquiries (Node)
  participant P as Postgres
  B->>B: Zod validate (instant field errors)
  B->>F: POST JSON
  F->>F: rate limit 5 / 10 min / IP, Zod validate, honeypot
  F->>P: submit_enquiry() as nandan_api
  P-->>F: id
  F-->>B: 201 {stored: true}
  B->>B: Show confirmation + prefilled WhatsApp message
  Note over P: Realtime pushes the row to the desk's Enquiries inbox
```

**Tracking**: `/track/:token` → `GET /api/track/:token` → `get_tracking(tok)`, a `SECURITY DEFINER`
SQL function that returns only customer-visible fields and returns `expired` once the event is
finished, cancelled or the link is closed. Legacy links (`/t/?k=…`) redirect automatically.

### 2.3 Management desk (`desk` branch)

```
src/
  data/
    repository.ts         Persistence port (interface)
    supabaseRepo.ts       Live adapter: table ↔ record mappers, realtime, safe hall holds
    localRepo.ts          Demo adapter: seeded data in localStorage, multi-tab sync
    store.tsx             React context: optimistic writes with rollback + toasts
    selectors.ts          Pure read helpers (balances, availability, venue names)
    ops.ts                Business operations (record payment, finish event, move hold…)
  domain/
    journey.ts            8-step lifecycle and "next best action" engine
    money.ts              Totals, instalment allocation, vendor dues
    planning.ts           Standard checklist, day-plan generator, booking codes, tokens
  features/               One folder per screen: today, events, event (+ sheets), newbooking,
                          money, people, enquiries, settings, auth
  pdf/pdf.ts              Agreement, receipt and day-plan PDFs (lazy-loaded jsPDF)
  ui/                     Design-system primitives: Button, Card, Sheet, Pill, Field, Toast…
```

**Layering rule:** `features → data/ops → data/store → Repository`; `domain/` is pure TypeScript
with no React or I/O, so it is unit-tested directly (`npm test`).

**Booking lifecycle** (drives the "Your next step" card and the Today inbox):

```mermaid
stateDiagram-v2
  [*] --> Enquiry
  Enquiry --> Plan: customer details
  Plan --> Agreement: date + venue + services
  Agreement --> Advance: agreement sent / signed
  Advance --> Team: first payment
  Team --> Prepare: every service assigned
  Prepare --> EventDay: checklist done
  EventDay --> Settle: event marked done
  Settle --> [*]: balance + vendors settled, link closed
```

**Optimistic writes.** Every change updates the UI immediately, then persists. If Postgres
rejects it (RLS, constraint, network), the store restores the previous record and shows the
reason (for example "That hall is already held for that date").

---

## 3. Environments and deployment

| Variable | App | Scope | Purpose |
|---|---|---|---|
| `DATABASE_URL` | customer | server, **sensitive** | `nandan_api` login: may only call `submit_enquiry()` and `get_tracking()` |
| `MIGRATIONS_DATABASE_URL` | customer | build, **sensitive**, optional | Admin login used only to apply migrations |
| `TEAM_EMAILS` | customer | build, optional | Emails synced into `team_members` when migrations run |
| `VITE_BUSINESS_NAME`, `VITE_WHATSAPP`, `VITE_PHONE_DISPLAY` | customer | public | Contact details on the site |
| `VITE_DESK_URL` | customer | public | Optional "Team login" link in the footer |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | desk | public | Browser client (RLS-protected) |
| `VITE_CUSTOMER_SITE_URL` | desk | public | Base URL of tracking links sent to customers |

Each branch is its own Vercel project with the branch as its production branch. Every push to
the branch deploys to production; pull requests get preview URLs. CI (`.github/workflows/ci.yml`)
runs typecheck, unit tests and a production build on every push.

### Go-live checklist

1. Apply `supabase/migrations/` (SQL editor, or set `MIGRATIONS_DATABASE_URL` and deploy), set a
   password for `nandan_api`, and put its pooler string in the customer project's `DATABASE_URL`.
2. Set the desk's `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Supabase → Authentication → URL configuration: add the desk URL to Site URL and Redirect URLs.
4. Set the environment variables above in both Vercel projects and redeploy.
5. Replace placeholder phone numbers and sample halls (`src/content/site.ts`, desk Settings).
