import "server-only";
import Stripe from "stripe";
import { clean } from "@/lib/env";
import { hasAdminKey } from "@/lib/supabase/admin";

// Stripe -> Developers -> API keys -> Secret key (sk_test_... while testing).
const secretKey = clean(process.env.STRIPE_SECRET_KEY, "STRIPE_SECRET_KEY");
// Stripe -> Developers -> Webhooks -> your endpoint -> Signing secret (whsec_...).
export const webhookSecret = clean(process.env.STRIPE_WEBHOOK_SECRET, "STRIPE_WEBHOOK_SECRET");
// A second webhook, for owners paying their Cuadrix plan (events on "Your account").
export const billingWebhookSecret = clean(process.env.STRIPE_BILLING_WEBHOOK_SECRET, "STRIPE_BILLING_WEBHOOK_SECRET");

/** True once both the Stripe key and the Supabase secret key are set in Vercel. */
export const paymentsConfigured = Boolean(secretKey) && hasAdminKey;

/** True while using Stripe's test keys: no real money moves. */
export const stripeTestMode = secretKey.startsWith("sk_test_") || secretKey.startsWith("rk_test_");

let client: Stripe | null = null;

export function stripe(): Stripe {
  if (!secretKey) throw new Error("STRIPE_SECRET_KEY is not set");
  client ??= new Stripe(secretKey, { appInfo: { name: "Cuadrix" }, maxNetworkRetries: 2 });
  return client;
}
