import { billingConfigured } from "@/lib/billing";
import { getMembership } from "@/lib/data";
import { isDemoViewer } from "@/lib/demo-server";
import { siteOrigin } from "@/lib/origin";
import { stripe } from "@/lib/stripe";
import { adminClient } from "@/lib/supabase/admin";

/** "Manage my payment": Stripe's own page to change the card, see receipts or cancel. */
export async function POST() {
  const origin = await siteOrigin();
  const back = (problem: string) => Response.redirect(`${origin}/plan?billing=${problem}`, 303);
  const membership = await getMembership();
  if (!membership) return Response.redirect(`${origin}/onboarding`, 303);
  if (membership.role !== "owner") return back("owner-only");
  if (await isDemoViewer()) return back("demo");
  if (!billingConfigured) return back("not-configured");
  try {
    const { data } = await adminClient()!
      .from("subscriptions")
      .select("stripe_customer_id")
      .eq("business_id", membership.business.id)
      .maybeSingle();
    if (!data?.stripe_customer_id) return back("error");
    const session = await stripe().billingPortal.sessions.create({
      customer: data.stripe_customer_id,
      return_url: `${origin}/plan`,
      locale: membership.business.owner_language === "en" ? "en" : "es",
    });
    return Response.redirect(session.url, 303);
  } catch (error) {
    console.error("Billing portal failed", error);
    return back("error");
  }
}
