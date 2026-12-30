# Click-through before merge

`e2e/click-through.mjs` acts like a painter on an iPhone: signs in, sets up the business, adds two fake customers, writes a note, makes a voice estimate and a manual one, sends the link, accepts it as the customer, asks for a 50% deposit, marks it paid with Zelle, bills the rest, follows up from Para hoy (estimate and invoice), and opens customer history, Tu negocio, Cobros, settings, prices, plan, Ayuda, privacy, the English switch and sign-out. It fails a step on any crash, server error, React hydration mismatch or missing text, and saves a full-page screenshot of every step in `e2e/shots/`.

Run it before merging any change to the app:

```bash
cd web
npm ci
bash e2e/run-local.sh        # private local database in Docker (default)
E2E_ONLY="sign-in|onboarding|add-customer|my-step" bash e2e/run-local.sh   # just those steps, to redo one that failed
bash e2e/run-local.sh test   # the cuadrix-test Supabase project (TEST_SUPABASE_* env vars)
```

It ends with "209 of 209 steps passed" in local mode (fewer in test mode, which skips the text/WhatsApp sign-in steps). Midway it also signs in on a laptop-size screen (1440×900) and checks the office view: side menu, the estimates/invoices/customers tables (search, filter, sort), Home's calendar space and month numbers, the two-pane Mensajes, and the Cuadrix HQ side menu. It also checks that the phone still has its bottom tabs and no side menu. Look at the screenshots of the screens you changed.

## How it works

- **Database.** Local mode starts Supabase in Docker and runs every file in `supabase/migrations`, from empty, each time. `supabase/config.jsonc` sets `auto_expose_new_tables: false` so tables get only the permissions our migrations give, like the cloud projects. (With the default, a missing permission works locally and breaks for real owners.) Test mode uses the cuadrix-test project; new migrations must be run there first.
- **Sign-in.** Sign-in is by emailed code, so the script makes a sign-in link with the Supabase admin API and opens `/auth/callback?token_hash=...` — the same page the email link opens.
- **Voice estimates.** `e2e/mock-ai.mjs` stands in for the Claude API with a fixed answer (painting, 2 rooms 12×14, move furniture $150). This tests our side (the request, the calculators, the lines) for free; it does not test how well Claude understands Spanish.
- **WhatsApp inbox.** `e2e/mock-ai.mjs` also stands in for Twilio on port 4020 (every template approved, every message accepted). The test sends an estimate from the Cuadrix number, posts a customer reply signed like Twilio does, checks it shows translated once, answers it, and saves a chat summary to the customer's notes. A reply without Twilio's signature must be refused.
- **Customer translator.** Chromium's fake microphone (a beep) records pieces; `e2e/mock-ai.mjs` also stands in for Deepgram (`/v1/listen`, alternating an English customer line and a Spanish owner line). The test checks both translate and are said out loud (with a stand-in for the phone's voice), that it listens again after talking, Repetir and the voice switch, the list fills the voice box and private notes, and it survives a reload until cleared.
- **Translator from Home.** The same translator on its own screen (`/translator`), without an estimate or a customer: it keeps the conversation when the owner leaves, and its list starts an estimate and leaves the translator empty for the next customer.
- **Translated call.** Same fake microphone and Deepgram stand-in on the call screen, with a stand-in for the device's voice: the owner's line must be said out loud, the customer's must not, and listening must go on after the voice finishes.
- **Translated phone calls (one phone).** The test plays Twilio's part: it answers the owner's and the customer's calls with signed requests and opens both live connections, on port 4040 because `next dev` can't open WebSockets (`src/instrumentation.ts`, only in development with `CALL_RELAY_TEST_PORT`). It checks who is rung first, the notice, both directions of translation in order, that a stranger is refused, that nothing said is kept, the cost, calling back, a missed call, and switching who speaks what. It does not test real voices, real delay, or Vercel's own WebSocket.
- **Listen button.** The customer's estimate and invoice pages, with the same stand-in voice: who it's from, the total and how to accept are said, and Stop stops.
- **Not covered:** the real voice on a real iPhone (check by hand), real card or bank payments (Stripe), the real microphone and real speech, real WhatsApp delivery, texting/email from the owner's own apps.
- Each run makes a new owner (`owner-<random>@cuadrix-test.local`), so runs don't collide. Never point it at the real database or the live app; the script refuses `crew-jet-nine`.
- **Accepting and signing by voice.** The name goes in with one tap, the terms and documents are read out loud, and nothing is signed without the customer's own check mark and initials.

## Lesson pictures

The picture lessons (`/learn`, `src/config/lessons.ts`) show real screens of a demo business, in `public/guide/`. After changing a screen that a lesson shows, make them again and look at them:

```bash
bash e2e/run-local.sh pictures
```

## Adding a step

Add a `await step("name", async () => { ... })` block in `click-through.mjs`. Helpers: `go(path)`, `see(text)` (waits for visible text, any case), `tap(/button name/)`, `link(/link name/)`.

**"Port 3000 is already in use"**: a server from an earlier run is still up (before Dec 20 2026 the script left `next-server` running, so the next run quietly tested old code and settings). Run `pkill -f 'next dev'; pkill -f next-server; pkill -f e2e/mock-ai.mjs` and run again.
