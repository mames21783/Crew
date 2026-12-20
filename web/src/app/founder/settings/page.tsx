import { PAID_PLANS, PLANS, PRICE_VERSION } from "@/config/plans";
import { aiConfigured } from "@/lib/ai";
import { getPlatformSettings } from "@/lib/billing";
import { requireFounder } from "@/lib/founder";
import { billingWebhookSecret, paymentsConfigured, stripeTestMode, webhookSecret } from "@/lib/stripe";
import { hasAdminKey } from "@/lib/supabase/admin";
import { voiceConfigured } from "@/lib/voice";
import { saveGoogleReviewsSwitch, saveSettings, submitWhatsAppTemplates } from "../actions";
import { googleConfigured } from "@/lib/google";
import { googleReviewsOpen } from "@/lib/google-reviews";
import { siteOrigin } from "@/lib/origin";
import { templateStates, WHATSAPP_NUMBER, whatsappConfigured } from "@/lib/whatsapp";
import { TEMPLATES } from "@/lib/whatsapp-rules";
import { Notice, usd } from "../ui";

function Check({ ok, label, fix }: { ok: boolean; label: string; fix?: string }) {
  return (
    <li className="flex gap-2 py-1.5 text-sm">
      <span aria-hidden="true">{ok ? "✅" : "⚠️"}</span>
      <span className="min-w-0 flex-1">
        <span className="font-medium">{label}</span>
        {!ok && fix && <span className="block text-xs text-muted">{fix}</span>}
      </span>
    </li>
  );
}

export default async function SettingsPage({ searchParams }: PageProps<"/founder/settings">) {
  const { db } = await requireFounder();
  if (!db) return null;
  const { saved, wa, n } = await searchParams;
  const [templates, origin, inboxTable] = await Promise.all([
    templateStates(true).catch(() => new Map()), siteOrigin(),
    db.from("conversations").select("id", { head: true, count: "exact" }),
  ]);
  const settings = await getPlatformSettings();
  const reviewsOpen = await googleReviewsOpen();
  const [invoicesTable, founderTable] = await Promise.all([
    db.from("invoices").select("id", { head: true, count: "exact" }),
    db.from("subscriptions").select("business_id", { head: true, count: "exact" }),
  ]);

  return (
    <main className="grid gap-4 md:grid-cols-2">
      <form action={saveSettings} className="card space-y-4">
        <h2 className="font-bold">Switches</h2>
        {saved === "1" && <Notice tone="good">Saved.</Notice>}
        {saved === "error" && <Notice tone="bad">Couldn&apos;t save. Is 0007_founder.sql run?</Notice>}
        {!settings.ready && <Notice>Run 0007_founder.sql in Supabase to use these.</Notice>}

        <label className="flex items-start gap-3">
          <input type="checkbox" name="billing_open" defaultChecked={settings.billing_open} className="mt-1 h-5 w-5 accent-[var(--color-brand)]" />
          <span>
            <span className="block font-semibold">Owners can buy a paid plan</span>
            <span className="block text-xs text-muted">
              Off during the free pilot (the pilot promise is: never charged). When on, owners see “Choose this plan” in Settings → Your plan
              and pay with Stripe. Nobody is charged until they choose a plan themselves.
            </span>
          </span>
        </label>

        <label className="block">
          <span className="field-label">Founding member spots (price locked 3 years, then max 3% a year)</span>
          <input name="founding_limit" type="number" min={0} max={1000000} defaultValue={settings.founding_limit} className="f-input w-32" />
        </label>

        <label className="block">
          <span className="field-label">Announcement on every owner&apos;s home screen (Spanish)</span>
          <textarea name="announcement_es" maxLength={300} rows={2} defaultValue={settings.announcement_es} className="f-input"
            placeholder="Ej.: Nuevo: ya puedes cobrar con tarjeta desde la app." />
        </label>
        <label className="block">
          <span className="field-label">Same announcement in English (for owners using English)</span>
          <textarea name="announcement_en" maxLength={300} rows={2} defaultValue={settings.announcement_en} className="f-input" />
        </label>
        <p className="text-xs text-muted">Leave both empty to show nothing.</p>
        <button className="f-btn">Save</button>
      </form>

      <div className="space-y-4">
        <form action={saveGoogleReviewsSwitch} className="card space-y-3" data-testid="founder-google-switch">
          <h2 className="font-bold">Google reviews</h2>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="google_reviews_open" defaultChecked={reviewsOpen} className="mt-1 h-5 w-5 accent-[var(--color-brand)]" />
            <span>
              <span className="block font-semibold">Owners can read and answer Google reviews</span>
              <span className="block text-xs text-muted">
                Turn on only after Google approves Cuadrix&apos;s API access (Google Cloud shows 300 requests a minute, not 0).
                While off, only you see Settings → Google reviews, to test with your own profile.
              </span>
            </span>
          </label>
          {!googleConfigured && <Notice>Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Vercel first.</Notice>}
          <button className="f-btn">Save</button>
        </form>
        <section className="card">
          <h2 className="mb-1 font-bold">System check</h2>
          <ul className="divide-y divide-line">
            <Check ok={hasAdminKey} label="Supabase secret key (SUPABASE_SECRET_KEY)" fix="Supabase → Project Settings → API Keys → Secret keys, then add it in Vercel." />
            <Check ok={!invoicesTable.error} label="Invoices setup file (0006_invoices.sql)" fix="Run it in Supabase → SQL Editor." />
            <Check ok={!founderTable.error} label="Founder setup file (0007_founder.sql)" fix="Run it in Supabase → SQL Editor, after 0006." />
            <Check ok={paymentsConfigured} label={`Stripe key${paymentsConfigured ? (stripeTestMode ? " (test mode)" : " (LIVE)") : ""}`} fix="Add STRIPE_SECRET_KEY in Vercel (web/README.md step 4)." />
            <Check ok={Boolean(webhookSecret)} label="Stripe webhook for owners' payments (STRIPE_WEBHOOK_SECRET)" fix="Stripe → Webhooks → endpoint /api/stripe/webhook, events on Connected accounts." />
            <Check ok={Boolean(billingWebhookSecret)} label="Stripe webhook for plans (STRIPE_BILLING_WEBHOOK_SECRET)" fix="Stripe → Webhooks → endpoint /api/stripe/billing, events on Your account (web/README.md step 5)." />
            <Check ok={aiConfigured} label="Claude key (ANTHROPIC_API_KEY)" />
            <Check ok={voiceConfigured} label="Deepgram key (DEEPGRAM_API_KEY)" />
          </ul>
        </section>

        <section className="card">
          <h2 className="mb-1 font-bold">WhatsApp inbox (Twilio)</h2>
          {wa === "ok" && <Notice tone="good">Sent {String(n ?? 0)} template(s) to Meta. Approval usually takes minutes to a day.</Notice>}
          {wa === "error" && <Notice tone="bad">Some templates failed. See the list below and the Vercel logs.</Notice>}
          <ul className="divide-y divide-line">
            <Check ok={whatsappConfigured} label={`Twilio keys (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN) · number ${WHATSAPP_NUMBER}`} fix="Twilio Console → Account Info, then add both in Vercel (web/README.md step 11)." />
            <Check ok={!inboxTable.error} label="Inbox setup file (0016_whatsapp_inbox.sql)" fix="Run it in Supabase → SQL Editor." />
          </ul>
          <p className="mt-2 text-xs text-muted">
            In Twilio → Messaging → Senders → WhatsApp senders → {WHATSAPP_NUMBER}, set the webhook for incoming messages to:
          </p>
          <p className="mt-1 rounded bg-gray-100 px-2 py-1 font-mono text-xs break-all select-all">{origin}/api/twilio/whatsapp</p>
          <h3 className="mt-3 text-sm font-semibold">Message templates (Meta must approve these)</h3>
          <ul className="mt-1 text-xs">
            {TEMPLATES.map((def) => {
              const st = templates.get(def.name);
              const status = st?.status ?? "not sent";
              return (
                <li key={def.name} className="flex justify-between gap-2 py-0.5">
                  <span className="font-mono">{def.name}</span>
                  <span className={status === "approved" ? "text-brand" : status === "rejected" ? "text-red-600" : "text-amber-700"}>
                    {status}{st?.reason ? ` (${st.reason})` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
          {whatsappConfigured && (
            <form action={submitWhatsAppTemplates} className="mt-2">
              <button className="f-btn">Send templates to Meta for approval</button>
            </form>
          )}
          <p className="mt-2 text-xs text-muted">
            Until a template is approved, Cuadrix can only answer customers who wrote in the last 24 hours.
          </p>
        </section>

        <section className="card">
          <h2 className="mb-1 font-bold">Plan prices</h2>
          <ul className="text-sm">
            {PAID_PLANS.map((p) => (
              <li key={p} className="flex justify-between py-0.5"><span>{PLANS[p].en}</span><span className="tabular-nums">{usd(PLANS[p].priceCents)}/mo</span></li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">
            Price list v{PRICE_VERSION}. To change a price for new sign-ups, edit <code>web/src/config/plans.ts</code> and bump PRICE_VERSION.
            Owners already paying keep their price.
          </p>
        </section>

        <section className="card text-sm">
          <h2 className="mb-1 font-bold">Shortcuts</h2>
          <ul className="space-y-1">
            <li><a className="text-brand" target="_blank" rel="noreferrer" href="https://dashboard.stripe.com/">Stripe ↗</a></li>
            <li><a className="text-brand" target="_blank" rel="noreferrer" href="https://supabase.com/dashboard/projects">Supabase ↗</a></li>
            <li><a className="text-brand" target="_blank" rel="noreferrer" href="https://vercel.com/dashboard">Vercel ↗</a></li>
            <li><a className="text-brand" target="_blank" rel="noreferrer" href="https://platform.claude.com/">Claude Console (AI bill) ↗</a></li>
            <li><a className="text-brand" target="_blank" rel="noreferrer" href="https://console.deepgram.com/">Deepgram (voice bill) ↗</a></li>
          </ul>
        </section>
      </div>
    </main>
  );
}
