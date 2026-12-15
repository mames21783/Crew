# Cuadrix roadmap

The plan for the real app (`web/`). Each step ships as small pull requests that
Michael reviews and merges. The order can change after owner interviews.

## Done

- Sign-in with an emailed 6-digit code, the business profile, and customers.
- Estimates: lines, totals, a customer link to accept, sharing by text and email, and bilingual customer text.
- Trade packs: calculators that turn measurements into priced materials, with each business's own prices.
  - Fence, painting, landscaping, cleaning, concrete, drywall and roofing.
- 29 trades to choose from, each with quick-add lines.

## Before launch

1. **The rest of the trade calculators.**
   - Group 2: pavers and retaining walls, flooring, tile, decks, siding, gutters.
   - Group 3: framing, demolition, junk removal, pressure washing, tree service, masonry and stucco, insulation, windows and doors.
   - Group 4: plumbing, electrical and HVAC (flat-rate price lists), pools, irrigation, handyman.
   - Anything else goes through the custom job path (step 5).
2. **Bilingual documents.** The owner works in Spanish, and Claude writes polished English for the customer's estimate and invoice. *Needs: the Claude API key.*
3. **Invoices and getting paid.** Deposits, card and bank payments, and automatic payment reminders. *Needs: a Stripe account (cards 2.9% + 30¢; Connect may add about $2 a month per active business). Text reminders need a texting service such as Twilio; confirm prices before signup.*
4. **Change orders.** Add-on work that the customer signs on their phone.
5. **AI estimates and walkthrough recording.** The owner describes the job in Spanish (or records the walkthrough), and Claude fills in the calculator or drafts custom lines plus a checklist of what the customer asked for. *Needs: the Claude API key and a speech-to-text service (Deepgram suggested); confirm the price first.*
6. **Before and after photos** on each job. *Likely needs Supabase's $25/month plan once in real use.*
7. **Material shopping list** from the calculator, to text or email to the store. Home Depot and Lowe's don't offer apps a way to fill a cart.
8. **Crew time clock** with location, exported for payroll (QuickBooks or Gusto).
9. **Profit per job** (quoted against actual spend), then the **local price check**: a warning in Spanish when an estimate is far below typical prices for that job in the customer's ZIP code. At first this uses published regional cost data. Later it uses anonymized Cuadrix averages, shown only once enough businesses in the area contribute.
10. **Reviews.** An automatic review request after payment, plus Google reviews in the app with Spanish translations and Claude-drafted English replies. *Needs: Google Business Profile API access. The applying company needs its own Business Profile, verified for at least 60 days and with a website, so start early.*
11. **Paperwork reminders** for license, insurance and permit expirations, and 1099 totals for subcontractors.

The coordinator suggested launching once estimates, all trades, recording, invoices and payments are done, and adding the rest month by month. That is still open to decide.

## After launch (later phases)

Approved for later. These are not being built now.

1. **WhatsApp built in**, for sending estimates, invoices and reminders. *Needs: WhatsApp Business Platform access, which charges per message.*
2. **Voice for everything**, for example "Agenda a María el jueves a las 9".
3. **A simple business website and booking page**, made automatically from the profile, with reviews and photos.
4. **Lead inbox**: Facebook, Google and website messages in one place, with quick replies in English.
5. **Customer financing** on bigger jobs. *Needs: a financing partner.*
6. **Recurring service plans** for lawn, cleaning and pools, with automatic monthly billing (builds on step 3).
7. **Business growth help** in Spanish: LLC setup, insurance, licenses and business credit. This could include referral partners.
8. **Crew safety tips in Spanish** that workers confirm before starting a job.
