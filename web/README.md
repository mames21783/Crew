# Cuadrix app (the real one)

The production version of Cuadrix, the Spanish-first app for landscaping and cleaning crews. The clickable demo still lives at the top of this repository; this `web/` folder is the real app with logins and a database.

**Milestone 1 (this version):** sign in with a one-time code, set up the business, and add, search, edit and delete customers. Spanish by default with an English switch. Each owner only ever sees their own business.

The full plan (13 milestones, all three phases) is in the project's build plan doc.

## How it's built

| Piece | Tool |
| --- | --- |
| App and pages | Next.js 16 (TypeScript, React), styled with Tailwind |
| Database and logins | Supabase (Postgres with row-level security) |
| Hosting | Vercel |

- Brand name, tagline and color: `src/config/brand.ts` (and `--color-brand` in `src/app/globals.css`).
- Every word on screen, in Spanish and English: `src/lib/dictionary.ts`.
- Database tables and access rules: `supabase/migrations/`.
- Sign-in email (bilingual, with the code): `supabase/templates/login-code.html`.

## One-time setup (Michael)

> **Since Dec 20 2026, database updates run by themselves when a pull request is merged** (see `supabase/auto/README.md`). The "run this in SQL Editor" steps below are history; skip them.
>
> **The live database, photos and files are backed up every night.** Setup and how to restore: `supabase/backup/README.md`.

### 1. Supabase (database and logins), free

1. Go to supabase.com and sign up with your GitHub account.
2. Click **New project**. Name it `cuadrix`, choose a strong database password (save it in your password manager), pick a region, and click **Create**. The app's server must run in the same part of the country as the database, or every screen waits on cross-country trips: `web/vercel.json` sets `regions` to `pdx1` (Oregon) because Cuadrix's databases are in **West US (Oregon)**. If you pick another region, change `regions` to match (East US = `iad1`).
3. When it's ready, open **SQL Editor** → **New query**. Open `web/supabase/migrations/0001_foundation.sql` on GitHub, copy all of it, paste it in, and click **Run**. You should see "Success". Then do the same for each later file in that folder, in number order (`0002_estimates.sql`, and so on). Run each file once.
4. Open **Authentication** → **Emails** → **Templates**. For both **Confirm signup** and **Magic Link**: set the subject to `Tu código de Cuadrix / Your Cuadrix code`, replace the message with the contents of `web/supabase/templates/login-code.html`, and save.
5. Open **Project Settings** → **API Keys**. Keep this tab open: you need the **Project URL** and the **Publishable key** in the next step.

### 2. Vercel (hosting), free while building

1. Go to vercel.com and sign up with your GitHub account.
2. Click **Add New** → **Project**, and import the `crew` repository.
3. Set **Root Directory** to `web`.
4. Under **Environment Variables**, add:
   - `NEXT_PUBLIC_SUPABASE_URL` = the Project URL from Supabase
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = the Publishable key from Supabase
   - `NEXT_PUBLIC_LOGIN_METHODS` = `email`
5. Click **Deploy**. Copy the web address Vercel gives you (like `cuadrix-xxxx.vercel.app`).

### 3. Connect the two

1. Back in Supabase, open **Authentication** → **URL Configuration**.
2. Set **Site URL** to your Vercel address, for example `https://cuadrix-xxxx.vercel.app`.
3. Under **Redirect URLs**, add `https://cuadrix-xxxx.vercel.app/auth/callback`.

Then open the Vercel address on your phone, sign in with your email, and tap **Share → Add to Home Screen**.

### 4. Stripe (card and bank payments)

Owners get paid straight into their own bank account. Each owner connects their own Stripe account from the **Cobros** tab; Stripe charges its normal fee to the owner (2.9% + 30¢ per card, 0.8% up to $5 per bank payment), Cuadrix adds 0.5% on card payments, and Cuadrix pays no monthly Connect fees. Start in **test mode**: no real money moves.

1. Sign up at stripe.com with your Ames Capital Group email. Business name: Ames Capital Group LLC; public name: Cuadrix. Leave **Test mode** on (top right).
2. Open **Connect** (left menu, or search "Connect") → **Get started**. Choose **Platform** (your users get paid directly). If it asks who pays fees and who covers losses, choose **the connected account pays Stripe fees** and **Stripe** for losses.
3. **Settings → Connect → Payment methods**: make sure **Cards** and **ACH Direct Debit** are on for connected accounts.
4. **Developers → API keys**: copy the **Secret key** (starts with `sk_test_`). In Vercel → Project → Settings → Environment Variables add `STRIPE_SECRET_KEY` with it.
5. **Developers → Webhooks → Add destination**: choose **Connected accounts**, select the events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `account.updated`, and set the URL to `https://YOUR-VERCEL-ADDRESS/api/stripe/webhook`. After saving, copy the **Signing secret** (`whsec_...`) into Vercel as `STRIPE_WEBHOOK_SECRET`.
6. In Supabase → **Project Settings → API Keys → Secret keys**, tap the eye icon to reveal the full secret key (`sb_secret_...`), copy it and paste it into Vercel as `SUPABASE_SECRET_KEY`.
7. In Supabase → SQL Editor, run `web/supabase/migrations/0006_invoices.sql` once.
   Then run `web/supabase/migrations/0008_deposits.sql` once (deposits: bill part of a job up front, then the rest). Run it **before** the app update that uses it goes live.
8. In Vercel → **Deployments**, open the latest one → **⋯ → Redeploy**.

To try it: accept an estimate, tap **Crear factura y cobrar**, go to **Cobros → Conectar mi banco** and fill in Stripe's test form (it has buttons to fill test data), then open the invoice link and pay with card `4242 4242 4242 4242`, any future date and any 3 digits. For bank, pick "Test Institution" in Stripe's bank list.

**Going live** later: finish Stripe's account activation, switch Test mode off, and repeat steps 4 and 5 with the live keys (`sk_live_...`, new `whsec_...`). Owners connected in test mode connect again in live mode.

### 5. Your founder dashboard (Cuadrix HQ) and monthly plans

A private area at `/founder` where you see every owner, their plan, what they've done, the money, what AI and voice cost you, support messages, your own bills and to-dos. Only the email addresses you list can open it; for everyone else it's "page not found".

1. In Vercel → Environment Variables add `FOUNDER_EMAILS` with the email you sign in to Cuadrix with (several: separate with commas).
2. Make sure `SUPABASE_SECRET_KEY` is set (step 4.6).
3. In Supabase → SQL Editor, run `web/supabase/migrations/0007_founder.sql` once (after 0006).
4. For monthly plans, in Stripe (same account as step 4) → **Developers → Webhooks → Add destination**: choose **Your account** (not connected accounts), select `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed` and `invoice.paid`, URL `https://YOUR-VERCEL-ADDRESS/api/stripe/billing`. Copy its **Signing secret** into Vercel as `STRIPE_BILLING_WEBHOOK_SECRET`.
5. In Stripe → **Settings → Billing → Customer portal**, click **Save** once (turns on the page where owners change their card, see receipts or cancel).
6. Redeploy. Then open the app → **Ajustes → Cuadrix HQ (founder)**, or go to `/founder`.

**Admin mode (helping an owner):** in Cuadrix HQ → Owners → pick an owner → **Open their app**. Run `web/supabase/migrations/0009_support_access.sql` once first. You see their app as they do and can fix their trades, prices, customers and draft estimates. Their money, bank, plan and personal details stay locked, and nothing can be sent to their customers. Every screen and change is logged, and the owner sees the list in Ajustes → Ayuda. Tap **Exit** on the black bar to leave; it also turns off after 4 hours.

Plans stay **closed** until you turn on **Owners can buy a paid plan** in Cuadrix HQ → Settings. The pilot promise is "never charged": nobody pays until they choose a plan themselves. The Stripe prices (Solo $39, Cuadrilla $99, Empresa $199) are made automatically the first time someone picks a plan. The first 1,000 owners to pay get a founding-member number and keep their price for 3 years (then increases are capped at 3% a year).

**About email limits:** Supabase's built-in email sender only allows a few sign-in emails an hour. That's fine for testing. Before pilot owners join, we'll connect a proper email sender (milestone 6).

**Codes by text or WhatsApp:** owners pick on the sign-in screen how they get their code: **Correo**, **Texto** or **WhatsApp**. Texts and WhatsApp go through **Twilio Verify** (about 5¢ per successful sign-in plus about 1¢ for the message). Verify sends from Twilio's own registered numbers, so it does not need A2P 10DLC.

1. Twilio → **Verify** → **Services** → **Create new**. Name it `Cuadrix`, turn on **SMS** (and **WhatsApp** if you want it), save. Copy the **Service SID** (starts with `VA`).
2. For WhatsApp only: Twilio → **Messaging** → **Services** → create one named `Cuadrix codes`, add the WhatsApp sender to it, copy its SID (starts with `MG`). Then in the Verify service → **Verification channels** → **WhatsApp** → **Edit**, pick that Messaging Service, save.
3. Supabase → **Authentication** → **Sign In / Providers** → **Phone**: turn it on, provider **Twilio Verify**, paste the Account SID, Auth Token and the `VA…` Service SID. Keep **Enable phone confirmations** ON (if it's off, a number added in Settings is saved without checking its code). Save.
4. Supabase → **Authentication** → **Emails** → **Change email address**: paste `web/supabase/templates/email-change-code.html` (subject: `Cuadrix: confirma tu correo / Confirm your email`). This lets an owner who started with their cell number add an email in Ajustes.
5. Vercel → **Environment Variables**: set `NEXT_PUBLIC_LOGIN_METHODS` to `email,phone` (or `email,phone,whatsapp` after step 2), then redeploy.

**Robot check on sign-in (Cloudflare Turnstile, free):** stops programs from asking for codes over and over. Keep this order, or nobody can sign in:

1. Cloudflare → **Turnstile** → **Add widget**: hostnames `cuadrix.app` and the Vercel address, mode **Managed**. Copy the Site Key and Secret Key.
2. Vercel → **Environment Variables**: `NEXT_PUBLIC_TURNSTILE_SITE_KEY` = Site Key (Production only), then redeploy and sign in once.
3. Supabase → **Authentication** → **Attack Protection** → **Enable Captcha protection**: Turnstile, paste the Secret Key. Save.

If sign-in ever breaks because of it, turn step 3 off: codes work again right away. Only asking for a code needs the check; typing a code, staying signed in, the demo link and Settings don't.

A cell number and an email are two different accounts unless the owner links them: in **Ajustes → Cómo entras**, an owner who signs in by email can add their cell number (and the other way around). The sign-in screen tells them this.

### 6. "Para hoy" follow-ups

In Supabase → SQL Editor, run `web/supabase/migrations/0010_followups.sql` once. It only adds two columns, so it's safe before or after the app update. Until it's run, the list still shows, but "Listo" and "Escribir" can't hide an item for a few days.

### 7. Customer history

In Supabase → SQL Editor, run `web/supabase/migrations/0011_customer_history.sql` once. It adds "¿Cómo te encontró?" on customers and quick notes. Until it's run, customer pages still show the history, but notes can't be saved.

### 8. Para hoy on unpaid invoices

In Supabase → SQL Editor, run `web/supabase/migrations/0012_invoice_followup_grant.sql` once (one line). It lets **Listo** and **Escribir** hide an unpaid invoice from Para hoy for a few days. Until it's run, they work for estimates but not for invoices. Run it in the **cuadrix-test** project too.

### 9. Pilot agreement signed on the phone

In Supabase → SQL Editor, run `web/supabase/migrations/0014_agreements.sql` once, in the real project and in **cuadrix-test**. Until it's run, the app just doesn't show the agreement card.

Owners see **Firma tu acuerdo de prueba** on Inicio (and **Ajustes → Acuerdo con Cuadrix**). They read it, tap three boxes to initial, sign with their finger (or just their typed name) and tap **Firmar acuerdo**. You counter-sign in **Cuadrix HQ → Agreements**. Both of you can then download the signed PDF, which ends with a signing record (times, IPs, devices and a fingerprint of the exact text). To show your phone number in the agreement, set `contactPhone` in `web/src/config/brand.ts`. Plain-language template, not legal advice.

When you counter-sign, the owner automatically gets a WhatsApp from the Cuadrix number with the link to their signed copy (template `cuadrix_agreement_signed_*`, sent to the business phone). It needs the WhatsApp setup in section 11, including **Send templates to Meta** again so Meta approves this new one. If WhatsApp isn't ready, HQ says so and the owner still sees it signed on Inicio. As a founder you also see a **Counter-sign as Cuadrix (HQ)** button on your own /agreement screen while one is waiting.

### 10. Owner logos

In Supabase → SQL Editor, run `web/supabase/migrations/0015_business_logo.sql` once (in the **cuadrix-test** project too). It adds the logo to each business and a public "logos" storage bucket (PNG, JPG or WebP, 1 MB at most; the phone shrinks pictures to about 600 px first). Until it's run, the app shows the business name with no logo and Ajustes → Tu logo says logos will be ready soon.

Owners add their logo in **Ajustes → Tu logo** (photos or camera). It shows in the top bar of their app and on every customer page (estimates, invoices; new customer pages can use `getPublicLogo` and `<BusinessBrand>`), with a small "via Cuadrix" line at the bottom.

### 11. Translated WhatsApp inbox

Estimates, invoices and messages go from the Cuadrix WhatsApp number (+1 914-647-6987). Customer replies come back into **Mensajes**, translated for the owner, and the owner's answers are translated for the customer. Texting (SMS) works the same way once the 10DLC campaign is approved: see **Texting (SMS)** below.

1. In Supabase → SQL Editor, run `web/supabase/migrations/0016_whatsapp_inbox.sql` once. Run it in the **cuadrix-test** project too.
2. In Twilio Console → **Account Info** (home page), copy the **Account SID** and the **Auth Token**. In Vercel → Settings → Environment Variables add `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` (all environments). Then **Deployments → ⋯ → Redeploy**.
3. In Twilio → **Messaging → Senders → WhatsApp senders** → tap +1 914-647-6987. Under **Webhook URL for incoming messages** paste `https://cuadrix.app/api/twilio/whatsapp` (method POST) and save. Leave the status callback empty: Cuadrix sends it with each message.
4. Open Cuadrix HQ → **Settings** → **WhatsApp inbox** and tap **Send templates to Meta for approval**. Meta must approve these before Cuadrix can write to a customer first (estimates, invoices, a message after 24 hours of silence). It usually takes minutes to a day; the list shows each one's status.

Until a template is approved, sending an estimate by "WhatsApp, traducido" shows a message to use the owner's own WhatsApp instead. Owners also get a WhatsApp alert on the phone number in their business settings when a customer replies (at most every 15 minutes per customer).

#### Texting (SMS)

US carriers only deliver business texts from a number registered for A2P 10DLC (a brand and a campaign in Twilio), and only to people who agreed. So:

- Customers agree on their own estimate or invoice page: **"Text me about this job"** (unchecked to start, with the rates/STOP/HELP wording and links to `/privacy` and `/terms`). That's the opt-in the campaign describes. The owner can't tick it for them. Each yes is saved in `sms_consents` (migration `0053_sms_texting.sql`) with the time, page, IP and browser. A customer who texts the Cuadrix number first also counts as a yes to an answer.
- They get one confirmation text. Every automatic text says "<Business> via Cuadrix" and ends with "Reply STOP to opt out". STOP (Twilio blocks the number itself) is also saved, so reminders skip that number.
- A customer's text arrives in **Mensajes** like a WhatsApp, translated, marked "📱 Texto", and the owner's answer goes back by text. When the customer writes on WhatsApp again, answers go by WhatsApp again.
- Reminders sent by text show in Mensajes too, so the customer's answer lands in the right chat.

To turn it on, after Twilio shows the campaign as **Approved**:

1. Twilio → **Messaging → Services** → the service made for the campaign → **Integration** → **Send a webhook**, Request URL `https://cuadrix.app/api/twilio/sms` (POST). Save.
2. Check that +1 914-647-6987 is in that service's **Sender Pool**.
3. Vercel → Settings → Environment Variables: `TWILIO_SMS_READY` = `1` (Production). Redeploy.

#### Translated phone calls (one phone)

On a customer who speaks the other language: **Llamada con traductor** → **Llamar con traductor**. Cuadrix rings the owner's own cell (the phone in Ajustes) from +1 914-647-6987, they press 1, and Cuadrix calls the customer. Each side talks and hears their own language (Twilio ConversationRelay for the voices, Claude Haiku for the translation). A customer who calls the number back is connected to the owner who was last in touch with them, or picks from a short menu if there are several. If the owner doesn't answer, they get a WhatsApp.

Setup, once:

1. Twilio → **Voice → Settings → Privacy & Security**: accept the **predictive and generative AI/ML features addendum** and save. ConversationRelay doesn't work without it.
2. Twilio → the number **+1 914-647-6987** → **Voice**: "A call comes in" = Webhook `https://cuadrix.app/api/twilio/voice/incoming` (POST), and "Call status changes" = `https://cuadrix.app/api/twilio/voice/status` (POST). Save.

Good to know:

- Every call starts with a notice in the customer's language: who is calling, that a computer turns the call into text to translate it, that it isn't recorded, and that they can hang up. Don't remove it: some states need everyone's consent.
- Nothing that was said is kept. `phone_calls` has who, when and how long; `call_lines` holds each sentence only until it's spoken (migration `0055_translated_calls.sql`).
- It costs about 17¢ a minute (two calls at 1.4¢ and two live translators at 7¢, plus Claude). It counts toward the hidden safety ceiling. Calls stop at 25 minutes.
- The live connection uses Vercel's WebSockets (Fluid compute, on by default) and lasts 5 minutes at a time; Twilio reconnects by itself.

### 12. Customers sign on the phone

In Supabase → SQL Editor, run `web/supabase/migrations/0018_customer_signatures.sql` once (after 0017), in the real project and in **cuadrix-test**.

- **Estimates:** accepting is now signing. The customer checks "I agree to sign electronically" and can draw a signature. You see it on the estimate.
- **Change orders:** on an accepted estimate, tap **Orden de cambio para firmar**, write what changes and the price change. Send the link, or tap **Firmar aquí, en mi teléfono** and hand your phone to the customer. They initial the price change and sign, then you tap **Firmar como negocio**.
- **Your own agreements:** on a customer, tap **Acuerdo para firmar**. It starts from a plain template in the customer's language; fill in the [brackets] (it won't send with blanks). The customer initials each section and signs.
- Both sides can download the signed PDF with its signing record. Plain-language template, not legal advice.

## For developers

```bash
cd web
npm install
cp .env.example .env.local   # fill in the values
npm run dev                  # http://localhost:3000
```

Local database with the Supabase CLI (needs Docker):

```bash
npx supabase start   # applies supabase/migrations, prints the local URL and publishable key
```

Sign-in emails go to Mailpit at http://127.0.0.1:54324.

Checks before a pull request: `npm run lint`, `npx tsc --noEmit`, `npm run build`, `npm test`, and the phone click-through `bash e2e/run-local.sh` (see [e2e/README.md](e2e/README.md)).

## Demo mode ("Probar demo")

Send an owner `https://YOUR-APP-ADDRESS/demo?negocio=Luis%20Family%20Construction&dueno=Luis` (the names are optional). With no sign-up, they get the real app with their own private sample business: a painting and remodeling company on the Solo plan with customers, estimates, invoices, payments and notes already in it.

- Nothing is really sent: WhatsApp, text and email buttons show what the customer would get.
- Nothing is really charged: on the customer's invoice page, "Pay by card (demo)" and "Pay from my bank (demo)" mark it paid with the normal fees. Connecting a bank, buying a plan and help messages are turned off.
- AI estimates and voice work (they cost real money), up to 40 per demo.
- Opening the link again on the same phone returns to the same demo; add `&nuevo=1` for a fresh one. "Salir" deletes it, and every demo deletes itself after 30 days.
- Demo businesses never show in Cuadrix HQ, except what their AI use cost.
- Needs `SUPABASE_SECRET_KEY` (already set for payments). No new setup file to run.

### 13. Referral rewards

In Supabase → SQL Editor, run `web/supabase/migrations/0019_referrals.sql` once (after 0018), in the real project and in **cuadrix-test**.

- **Owners** refer a friend from **Ajustes → Invita a un amigo y gana**: a form (name, cell, business, trade, notes) or their own share link (`cuadrix.app/r/CODE`, WhatsApp button).
- **You** see every referral in **Cuadrix HQ → Referrals** (badge = new ones), with call/WhatsApp links. Mark them Contacted or Close them.
- When the friend signs up with the same cell or email (or opened the share link), the referral moves to **Joined** by itself. Signed up under another name? Pick their business in the card and tap **Link**.
- The friend's first month is free (a 30-day trial in Stripe Checkout).
- After the friend's **3rd paid month** the referral **counts** and the owner earns credit at the friend's plan price: 1 = 3 months, 3 = 6 months, 5 = 12 months (average price of those referrals), each one after 5 = 2 months. The credit goes on the owner's Stripe customer balance and comes off their next plan bills. Owners who aren't paying yet get it when they pick a plan.
