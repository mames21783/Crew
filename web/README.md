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

### 1. Supabase (database and logins), free

1. Go to supabase.com and sign up with your GitHub account.
2. Click **New project**. Name it `cuadrix`, choose a strong database password (save it in your password manager), pick the region **East US**, and click **Create**.
3. When it's ready, open **SQL Editor** → **New query**. Open `web/supabase/migrations/0001_foundation.sql` on GitHub, copy all of it, paste it in, and click **Run**. You should see "Success". Then do the same for each later file in that folder, in number order (`0002_estimates.sql`, and so on). Run each file once.
4. Open **Authentication** → **Emails** → **Templates**. For both **Confirm signup** and **Magic Link**: set the subject to `Tu código para entrar / Your sign-in code`, replace the message with the contents of `web/supabase/templates/login-code.html`, and save.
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
8. In Vercel → **Deployments**, open the latest one → **⋯ → Redeploy**.

To try it: accept an estimate, tap **Crear factura y cobrar**, go to **Cobros → Conectar mi banco** and fill in Stripe's test form (it has buttons to fill test data), then open the invoice link and pay with card `4242 4242 4242 4242`, any future date and any 3 digits. For bank, pick "Test Institution" in Stripe's bank list.

**Going live** later: finish Stripe's account activation, switch Test mode off, and repeat steps 4 and 5 with the live keys (`sk_live_...`, new `whsec_...`). Owners connected in test mode connect again in live mode.

**About email limits:** Supabase's built-in email sender only allows a few sign-in emails an hour. That's fine for testing. Before pilot owners join, we'll connect a proper email sender (milestone 6).

**About phone sign-in:** signing in with a text-message code works too, but Supabase needs an SMS provider (Twilio Verify, about 5¢ per code). When that's set up, change `NEXT_PUBLIC_LOGIN_METHODS` to `email,phone`.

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

Checks before a pull request: `npm run lint`, `npx tsc --noEmit`, `npm run build`.
