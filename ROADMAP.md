# Cuadrix roadmap

The plan for the real app (`web/`). Each step ships as small pull requests that
Michael reviews and merges. The order can change after owner interviews.

## Done

- Sign-in with an emailed one-time code, the business profile, and customers.
- Estimates: lines, totals, a customer link to accept, sharing by text and email, and bilingual customer text.
- Trade packs: calculators that turn measurements into priced materials, with each business's own prices.
- 29 trades to choose from, each with quick-add lines.
- Sending estimates by WhatsApp, text or email from the owner's own phone (no account needed).
- Fence calculator covers 10 fence types: wood panels, wood privacy built on site, picket, vinyl, composite, aluminum, wrought iron, chain link, split rail and farm wire, plus pool gate hardware.
- A calculator for every trade on the list (measured materials, or flat-rate price lists for plumbing, electrical, HVAC, pools, irrigation and handyman).
- A simpler home screen (Estimar, Clientes, Cobrar) and a "what your plan includes" screen.
- AI estimates: the owner says or types the job in Spanish, and Claude picks the calculator, fills in the measurements and adds custom lines (prices come from the owner's own price list, and Claude never invents a price). Voice goes to Deepgram (Nova-3 multilingual, handles Spanish, English and Spanglish, about $0.005 a minute) once its key is added; until then the browser's own dictation is used, with a Spanish/English choice.
- Polished English for English-speaking customers: one tap translates the lines and the message.
- Optional discount at the bottom of an estimate (% or $, at the owner's discretion), taken off before tax.
- Invoices and getting paid: an accepted estimate becomes an invoice in one tap. The customer pays from their link by card or bank (ACH) through each owner's own Stripe account, or the owner marks it paid with cash, check, Zelle or Venmo. Stripe's fee is charged to the owner at cost, Cuadrix adds 0.5% on card payments, and the owner sees what they'll receive before the customer pays.
- **Cuadrix HQ**, the founder's private dashboard (`/founder`): every owner with their plan, activity, money collected and Cuadrix's fees; profit and loss by month (plan revenue, card fees, AI and voice costs logged per request, and Cuadrix's own bills); cost and margin per owner; a support inbox (owners write from Ajustes → Ayuda and see the answer in the app); private notes and to-dos per owner; a home-screen announcement; a CSV export; and a system check of keys and setup files.
- **Monthly plans through Stripe Billing**: owners pick Solo, Cuadrilla or Empresa in Ajustes → Tu plan, pay on Stripe's page, and change their card or cancel in Stripe's portal. The first 1,000 to pay get a founding-member number (price locked for 3 years, then increases capped at 3% a year). Plans stay closed during the free pilot until the founder opens them. The founder can also give an owner a plan for free.
- **Referral rewards** (Dec 20 2026): owners refer friends from Ajustes with a form or share link; referrals land in HQ → Referrals. The friend gets the first month free. After the friend's 3rd paid month the owner earns credit at the friend's plan price (1 = 3 months, 3 = 6, 5 = 12, each after 5 = 2), applied to their Stripe bill.
- Sales tax filled in from the customer's ZIP code: the full county rate in New York (Yonkers and NYC included), the state rate elsewhere with a note when local tax can add more. The owner can change it, with a reminder about NY capital improvements.
- **Para hoy**: Home lists who to message today (unanswered estimates, with "lo vio" when the customer opened it; estimates about to expire; unpaid invoices), with one tap to nudge on WhatsApp in the customer's language.
- **Customer history**: each customer shows paid, owed and jobs won, plus one timeline of estimates, invoices, payments and quick notes, and "¿Cómo te encontró?".
- **Tu negocio** report (from Cobros): collected this month, last month or year, by payment method; owed today; estimates sent, won and close rate; average job; sales tax collected; payment fees; where customers come from.
- **Switch from another app**: Clientes → Importar reads a customer list or price list exported from Jobber, Housecall Pro, QuickBooks, Square, ServiceTitan or others, phone contacts (.vcf), Excel (.xlsx) or CSV. It matches the columns by their headings (English or Spanish), lets the owner fix any column, skips customers they already have, and puts prices into a calculator's own items. The file is read on the phone. Public page `/cambiate` (`/switch` in English, `?de=jobber` names the app) explains how to export from each app. **2 months free when you switch** (Michael, Dec 20 2026): importing customers from a known app (Jobber, Housecall Pro, QuickBooks, Square, ServiceTitan…) records the offer (`0020_switch_offer.sql`), and the first Stripe checkout gets a 60-day trial (beats a referral's 30 days, never added to it). Shown on the plan screen and in HQ.

- **Jobs, schedule and crew** (Dec 20 2026, `0021_jobs_crew.sql`): Agenda (week strip, jobs per day, multi-day jobs) from an accepted estimate, a customer or any day; today's jobs on Home and the laptop calendar. **Tu equipo** (Ajustes or Agenda): the crew roster with role and pay per hour; "Darle la app" makes an invite link (`/unirse/…`) to send by WhatsApp. Crew leads and workers sign in and see only **Mi día** (`/dia`): their own jobs, directions, the customer's phone, notes, and "Empecé" / "Terminé". They never reach prices, money or customers' screens. People with the app follow the plan (Solo 1, Cuadrilla 5, Empresa 15 + $5 each; 15 in the pilot); roster names without the app are free.

## Daily operating system (Dec 17, 2026)

Michael wants Cuadrix to grow into the owner's operating system for the day, with reporting, starting simple so nobody is overwhelmed.

- **Phase 1, before the Jan 5 pilots:** "Para hoy" follow-ups on Home (estimates with no answer after 3 days, "lo vio" when the customer opened it, unpaid invoices after 5 days, estimates about to expire, one tap to nudge on WhatsApp in the customer's language). Then the full customer history with notes and where the customer came from, and a simple "Tu negocio" report (money collected by method, still owed, close rate, sales tax collected).
- **Phase 2, once pilots are comfortable:** jobs and scheduling ("Mi día" on Home), photos and assigning crew to jobs.
- **Phase 3:** automatic WhatsApp messages and the translated inbox, crew time clock, profit per job, reviews.

## Design rule: simple first, more later

Every plan includes everything, so the price is justified. But a crew owner should never feel the app is complicated. Every new feature follows these rules:

- **First day goal:** a new owner sends a voice estimate on WhatsApp in under 5 minutes.
- **Home has three big actions:** Estimar, Clientes and Cobrar. Nothing else competes with them.
- **Features show up when they matter.** For example, "¿Quieres fotos antes y después?" when a job starts, or a review request after a payment. Everything else lives in **Más herramientas**, which shows what each tool does for the owner.
- **Setup is always skippable.** Good defaults come first (prices, trade, language), and the owner can change them later.
- **Test with 5 real owners** before calling a feature done: can they use it without help?

## Pricing (decided)

All-inclusive monthly plans (approved Dec 15, 2026):

| Plan | Price | Users |
| --- | --- | --- |
| Solo | $29/month | 1 |
| Cuadrilla | $79/month | up to 5 |
| Empresa | $159/month | up to 15, then $5 per extra user |

- Everything is included: WhatsApp and text messages, AI, photos and storage. Cuadrix pays those costs, with no per-message or setup fees and no surprise charges.
- **Small, transparent card fee.** Cuadrix adds 0.5% on card payments, on top of Stripe's processing fee (passed through at cost). Both are shown upfront before the customer pays.
- **Price lock.** The first 1,000 paying owners (founding members) keep their price for 3 years; after that, increases are capped at 3% a year and announced ahead of time. Everyone else keeps their signup price for 2 years; after that, increases are capped at 5% a year and announced ahead of time. List prices for new signups may rise about 3% a year.

## Before launch

1. ~~The rest of the trade calculators.~~ Done. Anything else goes through the custom job path (step 6).
2. **Bilingual documents.** ~~Estimates and invoices~~ done (invoice lines carry over the estimate's customer-language text).
3. **Invoices and getting paid.** ~~Invoices, card and bank payments, deposits, automatic payment reminders~~ done. Cuadrix adds a 0.5% fee on card payments; Stripe's processing fee is charged to the owner's own Stripe account at cost, and the owner sees both before sending the invoice. Because owners pay Stripe directly, Cuadrix pays no monthly Connect fee per business. Setup: `web/README.md`, step 4.
4. **Automatic messages by WhatsApp and text.** Each customer has a preferred channel (WhatsApp, text or email), chosen by the owner or by the customer. Payment reminders, appointment reminders and review requests go out automatically on that channel. **Cuadrix pays for all messages. Owners are never billed by Meta, Twilio or anyone else.**
   - How: one Cuadrix account with a messaging provider (Twilio suggested) handles both WhatsApp and text. Each owner connects their own WhatsApp Business number in a few taps, and the number is registered under Cuadrix's account, so messages come from the owner's number but the bill comes to Cuadrix. Automatic WhatsApp messages use templates that Meta approves.
   - Cost to Cuadrix (US, Dec 2026, to confirm before signup): a WhatsApp reminder is about $0.0034 (Meta) + $0.005 (Twilio) ≈ 1¢; a text is about 1¢ plus carrier fees. 100 reminders a month costs Cuadrix roughly $1–2 per owner, small enough to include in the plan price.
   - *Needs: a Twilio account for Cuadrix (with a card), Meta business verification for Ames Capital Group (a website is required), and US carrier registration for texting (10DLC).*
   - Built (Dec 20 2026, `0024_auto_reminders.sql`): Ajustes → Recordatorios automáticos turns on WhatsApp reminders for unanswered estimates, unpaid invoices and tomorrow's visit, sent each morning from the Cuadrix number in the customer's language, never twice. Text and email channels are still to do.
5. ~~**Change orders.**~~ Done (signed on the customer's phone, PR 74).
6. ~~**Walkthrough recording.**~~ Done as the **customer translator** on New estimate: the phone listens to the owner and the customer at the visit, translates each side live (Deepgram + Claude, audio never kept), then lists everything the customer asked for and what's still unclear, and hands it to the estimate builder and the private notes.
7. **Photos on estimates and jobs.** The owner takes or attaches photos while estimating, for example the old fence, the damage or the measurements. The photos carry over to the job, where before and after photos are added, and stay filed on the customer for reference and disputes. The owner chooses which photos the customer sees on the estimate. *No new account at first (Supabase's free storage). Likely needs Supabase's $25/month plan once in real use.*
8. ~~**Material shopping list**~~ Done (Dec 20 2026): from any estimate with materials (and the job, and the crew's Mi día, without prices). Check lines off in the aisle (remembered on the phone), then send the list by WhatsApp, text or email: in English for the store (optionally with the job address for delivery) or in Spanish for the crew. Home Depot and Lowe's don't offer apps a way to fill a cart.
9. ~~**Crew time clock**~~ Done (Dec 20 2026, `0022_time_clock.sql`): crew clock in and out from Mi día (with the phone's location when allowed, tied to the job); the owner sees who's working now, clocks people in or out, adds forgotten hours, sees each person's week with overtime (1.5× after 40 h) and pay, and downloads a payroll CSV for Gusto, QuickBooks or the accountant. Each job shows its hours and labor cost.
10. ~~**Profit per job**~~ Done (Dec 20 2026, `0023_expenses.sql`): job price minus receipts and crew hours, on each job and in Tu negocio. ~~**Price check**~~ first version done: before sending, the owner (never the customer) sees a warning when a line is 20%+ under Cuadrix's typical price for that item, 15%+ under what they usually charge, at $0, or when they win 85%+ of their estimates. **Prices by ZIP code** first version done: typical labor is scaled to local pay for the job's ZIP (customer's address, else where most of the owner's customers are), from government wage data (BLS OEWS May 2025, 368 metro and rural areas, `web/src/lib/area-prices.ts`, rebuilt yearly with `web/scripts/build-area-prices.py`); materials stay at national prices. Later: anonymized Cuadrix averages by area, shown only once enough businesses there contribute.
11. **Reviews.** ~~An automatic review request after payment~~ done (Dec 20 2026, `0025_review_requests.sql`): the morning after a job is finished or an invoice is paid, once per customer, with the owner's Google review link, plus a "Pedir reseña" button on finished jobs. Answering Google reviews in the app is built (Dec 20 2026, `0043_google_reviews.sql`, Settings → Google reviews): the owner connects their Business Profile, reads reviews in Spanish and replies in Spanish; Cuadrix posts the reply in the reviewer's language after one tap. It stays hidden behind the founder's switch (HQ → Settings) until Google approves Cuadrix. Still to do: Claude-suggested replies. *Needs: Google Business Profile API access. The applying company needs its own Business Profile, verified for at least 60 days and with a website, so start early.*
12. ~~**Paperwork reminders**~~ Done (Dec 20 2026, `0026_paperwork.sql`): licenses, insurance and permits with expiration dates (one-tap suggestions for New York trades), WhatsApp warnings to the owner 30 and 7 days before and on expiry (template `cuadrix_owner_paperwork_*_v1`), a Home warning, and 1099 totals per person from the time clock ($2,000 line for 2026 payments), with W-9 tracking and a CSV for the accountant.
13. ~~**Job schedule**~~ Done (Dec 20 2026): Agenda, crew roster and invites, and the crew's own "Mi día".
14. ~~**Expenses and receipts**~~ Done (Dec 20 2026): snap a supply receipt (owner or crew), Cuadrix reads the store and total, and it goes on the job. Feeds profit per job (step 10).
15. ~~**QuickBooks export**~~ Done (Dec 20 2026): customers, invoices, payments (with card fees) and expenses (bank-upload format) as CSV files per year, with the QuickBooks import steps. Ajustes and Cobros link to it.

The coordinator suggested launching once estimates, all trades, recording, invoices and payments are done, and adding the rest month by month. That is still open to decide.

## After launch (later phases)

Approved for later. These are not being built now.

1. **Voice for everything**, for example "Agenda a María el jueves a las 9".
2. **A simple business website and booking page**, made automatically from the profile, with reviews and photos.
3. **Lead inbox**: Facebook, Google and website messages in one place, with quick replies in English.
4. **Customer financing** on bigger jobs. *Needs: a financing partner.*
5. **Recurring service plans** for lawn, cleaning and pools, with automatic monthly billing (builds on step 3).
6. **Business growth help** in Spanish: LLC setup, insurance, licenses and business credit. This could include referral partners.
7. **Crew safety tips in Spanish** that workers confirm before starting a job.
