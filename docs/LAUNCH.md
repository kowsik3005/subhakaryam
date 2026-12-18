# Nandan Events: launch playbook

## A. Go-live setup (about 20 minutes, in Chrome)
1. **Supabase** → New project → SQL Editor → paste `sql/setup.sql` (add Mano Sravya's email in section 1 first) → Run.
2. Supabase → Authentication → URL Configuration → Site URL = your Vercel address; add `https://<your-site>/desk/` to Redirect URLs.
3. Supabase → Project Settings → API → copy Project URL + anon/publishable key into `config.js` → commit to `main` → Vercel redeploys.
4. Open `/desk/`, sign in with the email link, check the 3 sample-free screens load. Submit a test enquiry on the website; it must appear on Today.
5. Set real prices: Desk → Settings → Services.

## B. 20 Dec event checklist (use Desk → New booking, then Checklist)
- [ ] Final guest count to every vendor · [ ] Venue walkthrough, power, permissions
- [ ] All vendors confirmed in writing, with a backup for each critical one
- [ ] Day plan printed, one copy per vendor · [ ] Decoration setup times agreed
- [ ] Sound/lights test · [ ] Catering quantity, serving staff, water
- [ ] Photographer shot list · [ ] Cash for last-minute costs, every spend noted
- [ ] Emergency kit (tape, scissors, extension board, first aid, pins)
- [ ] Balance collected from client, receipt issued · [ ] Photos/video for Instagram all day
- [ ] After: thank vendors, settle accounts, ask the client for a testimonial

## C. Instagram (new account)
- Switch to a Professional account, category "Event Planner". Bio: `Weddings · Engagements · Family Functions | Your Celebration, Our Responsibility | Free planning call ↓` + website link + WhatsApp button.
- Highlights: Our Work · Services · Reviews · Behind the Scenes.
- Post every 2 days for 30 days: intro reel, 20 Dec behind-the-scenes, vendor spotlight, event-day stories, highlights reel, testimonial, "what we plan" carousel (12 services), budget tips, before/after décor, FAQ reels, "free planning call" offer.
- Reply to every comment and DM within 2 hours; tag the location and vendors; use 5-8 local hashtags.
- When the handle is final, set `instagram` in `config.js`.

## D. Run the business
- **Every enquiry** goes through Desk Today: reply within 2 hours, quote within 24 hours, follow up on day 2 and day 5.
- **Quote** = vendor costs + your coordination fee + 10% contingency + 20 to 30% margin. No date is held without an advance.
- **Weekly (30 min):** enquiries won/lost, payments due, vendor dues, next 3 events' checklists.
- **Growth:** collect 3 testimonials, build 2 to 3 vendors per category, partner with halls, photographers and florists for referrals, then add paid Instagram ads before wedding season.
- **Business basics:** separate business bank account, written agreement for every booking, GST/registration as advised by your accountant.

## Filling in the website (config.js)
Everything below is in `config.js`, under `business`. Each section stays hidden until you fill it in.
- **city / areas:** your home city and the places you cover. Shown at the top of the site and given to Google.
- **instagram:** your handle without @. Adds the Instagram link in the contact area, footer and gallery.
- **packages:** set `from` to a starting price in rupees for each package. With 0 the site shows "Custom quote".
- **gallery:** put your own event photos in `assets/gallery/` (JPG, about 1200 px wide) and list them with a short caption.
- **testimonials:** a line or two from happy families, only with their permission.

## Using the desk day to day
- **Enquiries:** every website enquiry lands under New. Add phone, Instagram and walk-in enquiries with "Add enquiry". Move each one along: Contacted, Quote sent, Booked or Lost, and set the next follow-up date. Today shows who to follow up.
- **Calendar:** events, hall holds, enquiry dates and follow-ups by month. Tap a free date to start a booking on it.
- **Money > Profit per event:** billed amount, vendor costs and other costs for each event. Record transport, staff food and similar costs with "Other cost" on the event page.
