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
