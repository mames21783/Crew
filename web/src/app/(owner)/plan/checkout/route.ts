import { isPaidPlan } from "@/config/plans";
import { billingConfigured, ensureCustomer, getPlatformSettings, planPrice, syncSubscription } from "@/lib/billing";
import { getMembership, getViewer } from "@/lib/data";
import { isDemoViewer } from "@/lib/demo-server";
import { getLang } from "@/lib/i18n";
import { siteOrigin } from "@/lib/origin";
import { stripe } from "@/lib/stripe";
import { adminClient } from "@/lib/supabase/admin";
import { applyReferralCredits, referredFirstMonthFree } from "@/lib/referrals";
import { SWITCH_TRIAL_DAYS, switchOfferFor } from "@/lib/switch-offer";

/**
 * The owner picked a plan. First time: Stripe's secure checkout page.
 * Already paying: switch plans right away (Stripe prorates the difference).
 */
export async function POST(request: Request) {
  const origin = await siteOrigin();
  const back = (problem: string) => Response.redirect(`${origin}/plan?billing=${problem}`, 303);

  const membership = await getMembership();
  if (!membership) return Response.redirect(`${origin}/onboarding`, 303);
  if (membership.role !== "owner") return back("owner-only");
  if (await isDemoViewer()) return back("demo");
  if (!billingConfigured) return back("not-configured");
  const settings = await getPlatformSettings();
  if (!settings.billing_open) return back("closed");

  const form = await request.formData();
  const plan = form.get("plan");
  if (!isPaidPlan(plan)) return back("error");
  const { business } = membership;

  try {
    const db = adminClient()!;
    const { data: current } = await db
      .from("subscriptions")
      .select("status, stripe_subscription_id")
      .eq("business_id", business.id)
      .maybeSingle();
    if (current?.status === "comped") return back("comped");
    const price = await planPrice(plan);

    // Already on a paid plan: change it in place.
    if (current?.stripe_subscription_id && ["active", "trialing", "past_due"].includes(current.status)) {
      const sub = await stripe().subscriptions.retrieve(current.stripe_subscription_id);
      const item = sub.items.data[0];
      if (item?.price.id !== price.id) {
        const updated = await stripe().subscriptions.update(sub.id, {
          items: [{ id: item.id, price: price.id }],
          proration_behavior: "create_prorations",
          cancel_at_period_end: false,
        });
        await syncSubscription(updated);
      }
      return back("changed");
    }

    const viewer = await getViewer();
    const customer = await ensureCustomer(business, viewer.email);
    // Referral credit earned before this owner paid anything goes on their bill now.
    await applyReferralCredits(business.id);
    // A friend referred them: the first month is free.
    const freeMonth = !current?.stripe_subscription_id && (await referredFirstMonthFree(business.id));
    // Switched from another app with the importer: the first 2 months are free (the longer offer wins).
    const switched = !current?.stripe_subscription_id && (await switchOfferFor(business.id));
    const trialDays = switched ? SWITCH_TRIAL_DAYS : freeMonth ? 30 : 0;
    const session = await stripe().checkout.sessions.create({
      mode: "subscription",
      customer,
      client_reference_id: business.id,
      line_items: [{ price: price.id, quantity: 1 }],
      subscription_data: {
        metadata: { cuadrix_business_id: business.id, cuadrix_plan: plan },
        ...(trialDays ? { trial_period_days: trialDays } : {}),
      },
      locale: await getLang(),
      allow_promotion_codes: true,
      success_url: `${origin}/plan?billing=done&session={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/plan`,
    });
    return Response.redirect(session.url!, 303);
  } catch (error) {
    console.error("Plan checkout failed", error);
    return back("error");
  }
}
