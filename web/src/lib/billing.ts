import "server-only";
import type Stripe from "stripe";
import { PLANS, PRICE_VERSION, isPaidPlan, type PaidPlan, type PlanKey } from "@/config/plans";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { readDb } from "@/lib/data";
import { paymentsConfigured, stripe } from "@/lib/stripe";
import { trackReferralPayment } from "@/lib/referrals";

// Owners paying Cuadrix for their monthly plan. This uses Cuadrix's own
// Stripe account (Stripe Billing), not the owners' connected accounts.

export const billingConfigured = paymentsConfigured;

export type Subscription = {
  business_id: string;
  plan: PlanKey;
  status: string;
  price_cents: number;
  founding_number: number | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
};

export type PlatformSettings = {
  billing_open: boolean;
  founding_limit: number;
  announcement_es: string;
  announcement_en: string;
};

const DEFAULT_SETTINGS: PlatformSettings = { billing_open: false, founding_limit: 1000, announcement_es: "", announcement_en: "" };

function missingTable(error: { code?: string } | null) {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

/** The founder's switches. Defaults if the setup file (0007) isn't run yet. */
export async function getPlatformSettings(): Promise<PlatformSettings & { ready: boolean }> {
  const supabase = adminClient() ?? (await createClient());
  const { data, error } = await supabase
    .from("platform_settings")
    .select("billing_open, founding_limit, announcement_es, announcement_en")
    .maybeSingle();
  if (error || !data) {
    if (error && !missingTable(error)) console.error("getPlatformSettings failed", error.message);
    return { ...DEFAULT_SETTINGS, ready: false };
  }
  return { ...(data as PlatformSettings), ready: true };
}

/** A business's plan, read with the owner's own rights. Undefined if 0007 isn't run yet. */
export async function getSubscription(businessId: string): Promise<Subscription | null | undefined> {
  const supabase = await readDb();
  const { data, error } = await supabase
    .from("subscriptions")
    .select("business_id, plan, status, price_cents, founding_number, stripe_customer_id, stripe_subscription_id, current_period_end, cancel_at_period_end")
    .eq("business_id", businessId)
    .maybeSingle();
  if (missingTable(error)) return undefined;
  if (error) throw error;
  return (data as Subscription) ?? null;
}

function lookupKey(plan: PaidPlan) {
  return `cuadrix_${plan}_monthly_v${PRICE_VERSION}`;
}

/** The Stripe price for a plan. Made in Stripe the first time it's needed. */
export async function planPrice(plan: PaidPlan): Promise<Stripe.Price> {
  const key = lookupKey(plan);
  const found = await stripe().prices.list({ lookup_keys: [key], active: true, limit: 1 });
  if (found.data[0]) return found.data[0];
  const info = PLANS[plan];
  return stripe().prices.create(
    {
      currency: "usd",
      unit_amount: info.priceCents,
      recurring: { interval: "month" },
      lookup_key: key,
      product_data: { name: `Cuadrix ${info.es}`, metadata: { cuadrix_plan: plan } },
      metadata: { cuadrix_plan: plan, price_version: String(PRICE_VERSION) },
    },
    { idempotencyKey: `cuadrix-price-${key}` },
  );
}

/** The owner's Stripe customer (Cuadrix's account), made the first time. */
export async function ensureCustomer(business: { id: string; name: string }, email: string | null): Promise<string> {
  const db = adminClient();
  if (!db) throw new Error("SUPABASE_SECRET_KEY is not set");
  const { data: existing } = await db
    .from("subscriptions")
    .select("stripe_customer_id")
    .eq("business_id", business.id)
    .maybeSingle();
  if (existing?.stripe_customer_id) return existing.stripe_customer_id as string;

  const customer = await stripe().customers.create(
    {
      name: business.name,
      email: email ?? undefined,
      metadata: { cuadrix_business_id: business.id },
      preferred_locales: ["es", "en"],
    },
    { idempotencyKey: `cuadrix-customer-${business.id}` },
  );
  const { error } = await db
    .from("subscriptions")
    .upsert({ business_id: business.id, stripe_customer_id: customer.id }, { onConflict: "business_id" });
  if (error) throw error;
  return customer.id;
}

function planOfPrice(price: Stripe.Price | null | undefined): PaidPlan | null {
  const fromMeta = price?.metadata?.cuadrix_plan;
  if (isPaidPlan(fromMeta)) return fromMeta;
  const m = /^cuadrix_([a-z]+)_monthly/.exec(price?.lookup_key ?? "");
  return m && isPaidPlan(m[1]) ? m[1] : null;
}

/** Find the business a Stripe subscription belongs to. */
async function businessFor(sub: Stripe.Subscription): Promise<string | null> {
  const db = adminClient();
  if (!db) return null;
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  // Trust our own record of which customer is which business over metadata.
  const { data } = await db.from("subscriptions").select("business_id").eq("stripe_customer_id", customerId).maybeSingle();
  return (data?.business_id as string | undefined) ?? null;
}

/** Save what Stripe says about an owner's plan. Called from the webhook and after checkout. */
export async function syncSubscription(sub: Stripe.Subscription) {
  const db = adminClient();
  if (!db) return;
  const businessId = await businessFor(sub);
  if (!businessId) {
    console.error("syncSubscription: unknown customer", sub.id);
    return;
  }
  // Ignore an old canceled subscription if the owner has since started a new one.
  const { data: current } = await db
    .from("subscriptions")
    .select("stripe_subscription_id, status, started_at")
    .eq("business_id", businessId)
    .maybeSingle();
  if (current?.stripe_subscription_id && current.stripe_subscription_id !== sub.id && sub.status === "canceled") return;
  // The founder gave this owner a free plan: don't let Stripe overwrite it.
  if (current?.status === "comped" && !current.stripe_subscription_id) return;

  const item = sub.items.data[0];
  const plan = planOfPrice(item?.price);
  const live = sub.status === "active" || sub.status === "trialing" || sub.status === "past_due";
  const update = {
    plan: sub.status === "canceled" || sub.status === "incomplete_expired" ? "pilot" : plan ?? "pilot",
    status: sub.status,
    price_cents: Number(item?.price?.unit_amount ?? 0),
    stripe_subscription_id: sub.id,
    current_period_end: item?.current_period_end ? new Date(item.current_period_end * 1000).toISOString() : null,
    cancel_at_period_end: Boolean(sub.cancel_at_period_end),
    canceled_at: sub.canceled_at ? new Date(sub.canceled_at * 1000).toISOString() : null,
    ...(live && !current?.started_at ? { started_at: new Date().toISOString() } : {}),
  };
  const { error } = await db.from("subscriptions").update(update).eq("business_id", businessId);
  if (error) {
    console.error("syncSubscription failed", error.message);
    return;
  }
  if (sub.status === "active" || sub.status === "trialing") {
    const { error: claimError } = await db.rpc("claim_founding_number", { p_business: businessId });
    if (claimError) console.error("claim_founding_number failed", claimError.message);
  }
}

/** A plan payment went through: write it down for the revenue reports. */
export async function recordPlanPayment(invoice: Stripe.Invoice) {
  const db = adminClient();
  if (!db || !invoice.id || invoice.amount_paid <= 0) return;
  const customerId = typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
  if (!customerId) return;
  const { data: sub } = await db
    .from("subscriptions")
    .select("business_id, plan")
    .eq("stripe_customer_id", customerId)
    .maybeSingle();
  // Not a Cuadrix plan customer (for example a payment from another product).
  if (!sub) return;
  const paidAt = invoice.status_transitions?.paid_at ?? invoice.created;
  const { error } = await db.from("billing_payments").upsert(
    {
      stripe_invoice_id: invoice.id,
      business_id: sub.business_id,
      plan: sub.plan ?? "",
      amount_cents: invoice.amount_paid,
      paid_at: new Date(paidAt * 1000).toISOString(),
    },
    { onConflict: "stripe_invoice_id" },
  );
  if (error) {
    console.error("recordPlanPayment failed", error.message);
    return;
  }
  // A referred owner's paid month counts toward their friend's reward.
  await trackReferralPayment(sub.business_id as string).catch((e) => console.error("trackReferralPayment failed", e));
}

/** The owner came back from Stripe Checkout: check right away instead of waiting for the webhook. */
export async function confirmCheckout(sessionId: string, businessId: string) {
  if (!billingConfigured || !/^cs_[A-Za-z0-9_]{10,200}$/.test(sessionId)) return;
  try {
    const session = await stripe().checkout.sessions.retrieve(sessionId, { expand: ["subscription"] });
    if (session.client_reference_id !== businessId || session.mode !== "subscription") return;
    const sub = session.subscription;
    if (sub && typeof sub !== "string") await syncSubscription(sub);
  } catch (error) {
    console.error("confirmCheckout failed", error);
  }
}
