# Cuadrix roadmap

The plan for the real app (`web/`). Each step ships as small pull requests that
Michael reviews and merges. The order can change after owner interviews.

## Done

- Sign-in with an emailed 6-digit code, the business profile, and customers.
- Estimates: lines, totals, a customer link to accept, sharing by text and email, and bilingual customer text.
- Trade packs: calculators that turn measurements into priced materials, with each business's own prices.
- 29 trades to choose from, each with quick-add lines.
- Sending estimates by WhatsApp, text or email from the owner's own phone (no account needed).
- A calculator for every trade on the list (measured materials, or flat-rate price lists for plumbing, electrical, HVAC, pools, irrigation and handyman).

## Before launch

1. ~~The rest of the trade calculators.~~ Done. Anything else goes through the custom job path (step 6).
2. **Bilingual documents.** The owner works in Spanish, and Claude writes polished English for the customer's estimate and invoice. *Needs: the Claude API key.*
3. **Invoices and getting paid.** Deposits, card and bank payments, and automatic payment reminders. *Needs: a Stripe account (cards 2.9% + 30¢; Connect may add about $2 a month per active business).*
4. **Automatic messages by WhatsApp and text.** Each customer has a preferred channel (WhatsApp, text or email), chosen by the owner or by the customer. Payment reminders, appointment reminders and review requests go out automatically on that channel.
   - WhatsApp: Cuadrix becomes a Meta "Tech Provider". Each owner connects their own WhatsApp Business number in a few taps (they can keep using the WhatsApp Business app on the same number), and messages come from the owner's number. Automatic messages use templates that Meta approves. Meta bills each owner directly: in the US about $0.0034 per reminder (utility) and about $0.025 per marketing message (Oct 2026 rates); replies within 24 hours of a customer's message are free. *Needs: a Meta business portfolio for Ames Capital Group, Meta business verification (a website is required), and Meta app review (two short screen recordings).*
   - Text: through a texting service such as Twilio, with US carrier registration (10DLC). *Confirm prices before signup.*
5. **Change orders.** Add-on work that the customer signs on their phone.
6. **AI estimates and walkthrough recording.** The owner describes the job in Spanish (or records the walkthrough), and Claude fills in the calculator or drafts custom lines plus a checklist of what the customer asked for. *Needs: the Claude API key and a speech-to-text service (Deepgram suggested); confirm the price first.*
7. **Photos on estimates and jobs.** The owner takes or attaches photos while estimating, for example the old fence, the damage or the measurements. The photos carry over to the job, where before and after photos are added, and stay filed on the customer for reference and disputes. The owner chooses which photos the customer sees on the estimate. *No new account at first (Supabase's free storage). Likely needs Supabase's $25/month plan once in real use.*
8. **Material shopping list** from the calculator, to text or email to the store. Home Depot and Lowe's don't offer apps a way to fill a cart.
9. **Crew time clock** with location, exported for payroll (QuickBooks or Gusto).
10. **Profit per job** (quoted against actual spend), then the **local price check**: a warning in Spanish when an estimate is far below typical prices for that job in the customer's ZIP code. At first this uses published regional cost data. Later it uses anonymized Cuadrix averages, shown only once enough businesses in the area contribute.
11. **Reviews.** An automatic review request after payment, plus Google reviews in the app with Spanish translations and Claude-drafted English replies. *Needs: Google Business Profile API access. The applying company needs its own Business Profile, verified for at least 60 days and with a website, so start early.*
12. **Paperwork reminders** for license, insurance and permit expirations, and 1099 totals for subcontractors.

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
