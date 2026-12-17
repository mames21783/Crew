import { getMembership, getViewer } from "@/lib/data";
import { isDemoViewer } from "@/lib/demo-server";
import { siteOrigin } from "@/lib/origin";
import { paymentsConfigured, stripe } from "@/lib/stripe";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * "Connect my bank account": makes the owner's own Stripe account (the first
 * time) and sends them to Stripe's sign-up form. Stripe sends them back to
 * /money when done, or here again if the form link ran out.
 */
async function connect() {
  const origin = await siteOrigin();
  const back = (problem: string, detail?: string) =>
    Response.redirect(`${origin}/money?stripe=${problem}${detail ? `&detail=${encodeURIComponent(detail.slice(0, 300))}` : ""}`, 303);

  const membership = await getMembership();
  if (!membership) return Response.redirect(`${origin}/onboarding`, 303);
  // Only the owner can connect where the money goes.
  if (membership.role !== "owner") return back("owner-only");
  if (await isDemoViewer()) return back("demo");
  if (!paymentsConfigured) return back("not-configured");
  const { business } = membership;
  const db = adminClient()!;

  try {
    const supabase = await createClient();
    const { data: existing } = await supabase
      .from("business_payments")
      .select("stripe_account_id")
      .eq("business_id", business.id)
      .maybeSingle();

    let accountId = existing?.stripe_account_id as string | undefined;
    if (!accountId) {
      const viewer = await getViewer();
      // Accounts v2 (Stripe's required path for new platforms). The owner is
      // the merchant: Stripe bills its fee to the owner's own account at cost,
      // Stripe covers losses, and the owner gets the full Stripe Dashboard.
      // Cuadrix adds only its small application fee on card payments.
      const account = await stripe().v2.core.accounts.create(
        {
          display_name: business.name,
          contact_email: viewer.email ?? undefined,
          dashboard: "full",
          identity: { country: "us" },
          configuration: {
            merchant: {
              capabilities: {
                card_payments: { requested: true },
                ach_debit_payments: { requested: true },
              },
            },
          },
          defaults: {
            currency: "usd",
            responsibilities: { fees_collector: "stripe", losses_collector: "stripe" },
          },
          metadata: { cuadrix_business_id: business.id },
        },
        // A double tap must not make two accounts. (Keyed by the minute, so a
        // retry after fixing a Stripe setting isn't stuck on an old answer.)
        { idempotencyKey: `cuadrix-connect-v2-${business.id}-${Math.floor(Date.now() / 60_000)}` },
      );
      const { error } = await db
        .from("business_payments")
        .upsert({ business_id: business.id, stripe_account_id: account.id }, { onConflict: "business_id", ignoreDuplicates: true });
      if (error) throw error;
      const { data: saved } = await db
        .from("business_payments")
        .select("stripe_account_id")
        .eq("business_id", business.id)
        .single();
      accountId = saved!.stripe_account_id as string;
    }

    const link = await stripe().v2.core.accountLinks.create({
      account: accountId,
      use_case: {
        type: "account_onboarding",
        account_onboarding: {
          collection_options: { fields: "eventually_due" },
          refresh_url: `${origin}/money/connect`,
          return_url: `${origin}/money?stripe=back`,
        },
      },
    });
    return Response.redirect(link.url, 303);
  } catch (error) {
    console.error("Stripe connect failed", error);
    // Show the owner what Stripe said, so a setup problem can be fixed without digging in logs.
    const e = error as { message?: string; code?: string };
    return back("error", [e.code, e.message].filter(Boolean).join(": ") || undefined);
  }
}

export const GET = connect;
export const POST = connect;
