# Nandan Events

- `/` public website (services, enquiry form → saved to the desk + WhatsApp)
- `/desk/` management desk (founders sign in by email link): enquiries, events, payments, vendors, agreements, receipts
- `/t/?k=...` customer tracking page (no login, closes when the event is finished)
- `config.js` business details (WhatsApp, email, Instagram) and the Supabase URL + public anon key
- `sql/setup.sql` run once in Supabase SQL Editor (safe to re-run)

## One-time setup
1. Supabase: create a project. SQL Editor → paste `sql/setup.sql` → Run (first add every founder's login email in section 1).
2. Supabase → Authentication → URL Configuration: set Site URL to your Vercel address and add `https://YOUR-SITE/desk/` to Redirect URLs.
3. Supabase → Project Settings → API: copy the Project URL and the anon / publishable key into `config.js`.
4. Set `instagram` in `config.js` once the handle is final. Commit → Vercel redeploys automatically.
