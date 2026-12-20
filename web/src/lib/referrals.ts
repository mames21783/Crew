import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { paymentsConfigured, stripe } from "@/lib/stripe";
import { REFERRAL_PAID_MONTHS, makeCode, phoneDigits, totalCreditCents } from "@/lib/referral-rules";

// Referral rewards. Rules (and why) live in referral-rules.ts and 0019_referrals.sql.

export const REF_COOKIE = "cx_ref";

function missingTable(error: { code?: string } | null) {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

/** The business's share code, made the first time. Null if 0019 isn't run yet. */
export async function ensureReferralCode(businessId: string): Promise<string | null> {
  const db = adminClient();
  if (!db) return null;
  const { data, error } = await db.from("referral_codes").select("code").eq("business_id", businessId).maybeSingle();
  if (missingTable(error)) return null;
  if (data?.code) return data.code as string;
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = makeCode();
    const { error: insertError } = await db.from("referral_codes").insert({ business_id: businessId, code });
    if (!insertError) return code;
    // Another request made it first: use theirs.
    const { data: again } = await db.from("referral_codes").select("code").eq("business_id", businessId).maybeSingle();
    if (again?.code) return again.code as string;
  }
  return null;
}

async function isMemberOf(businessId: string, userId: string) {
  const db = adminClient()!;
  const { data } = await db.from("business_members").select("user_id").eq("business_id", businessId).eq("user_id", userId).maybeSingle();
  return Boolean(data);
}

/**
 * A new business was just made: find the referral it came from, by the share
 * link it opened, or by the phone or email an owner typed in the form.
 */
export async function linkNewBusiness(input: {
  businessId: string;
  businessName: string;
  businessPhone: string;
  viewer: { id: string; email: string | null; phone: string | null };
  refCode?: string | null;
}) {
  const db = adminClient();
  if (!db) return;
  try {
    const { data: already, error } = await db.from("referrals").select("id").eq("referred_business_id", input.businessId).maybeSingle();
    if (missingTable(error) || already) return;

    let referrerId: string | null = null;
    const code = (input.refCode ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
    if (code) {
      const { data } = await db.from("referral_codes").select("business_id").eq("code", code).maybeSingle();
      referrerId = (data?.business_id as string | undefined) ?? null;
      if (referrerId && (referrerId === input.businessId || (await isMemberOf(referrerId, input.viewer.id)))) referrerId = null;
    }

    // Referrals waiting for this person, oldest first.
    const phones = [...new Set([phoneDigits(input.viewer.phone), phoneDigits(input.businessPhone)].filter((p) => p.length === 10))];
    const email = (input.viewer.email ?? "").trim().toLowerCase();
    const candidates: { id: string; referrer_business_id: string; created_at: string }[] = [];
    const base = () => {
      let q = db
        .from("referrals")
        .select("id, referrer_business_id, created_at")
        .is("referred_business_id", null)
        .in("status", ["new", "contacted"]);
      if (referrerId) q = q.eq("referrer_business_id", referrerId);
      return q;
    };
    if (phones.length) {
      const { data } = await base().in("friend_phone_digits", phones);
      candidates.push(...((data ?? []) as typeof candidates));
    }
    if (email) {
      const { data } = await base().eq("friend_email_lower", email);
      candidates.push(...((data ?? []) as typeof candidates));
    }
    candidates.sort((a, b) => a.created_at.localeCompare(b.created_at));

    const now = new Date().toISOString();
    for (const c of candidates) {
      if (c.referrer_business_id === input.businessId || (await isMemberOf(c.referrer_business_id, input.viewer.id))) continue;
      const { error: linkError } = await db
        .from("referrals")
        .update({ referred_business_id: input.businessId, status: "joined", joined_at: now })
        .eq("id", c.id)
        .is("referred_business_id", null);
      if (!linkError) return;
    }

    // Came from a share link that nobody filled a form for.
    if (referrerId) {
      const { error: insertError } = await db.from("referrals").insert({
        referrer_business_id: referrerId,
        created_by: null,
        source: "link",
        friend_name: input.businessName.slice(0, 120),
        friend_business: input.businessName.slice(0, 120),
        friend_phone: input.businessPhone.slice(0, 40),
        friend_email: (input.viewer.email ?? "").slice(0, 200),
        referred_business_id: input.businessId,
        status: "joined",
        joined_at: now,
      });
      if (insertError) console.error("linkNewBusiness insert failed", insertError.message);
    }
  } catch (error) {
    console.error("linkNewBusiness failed", error);
  }
}

/** True if this business was referred and hasn't paid Cuadrix yet: its first month is free. */
export async function referredFirstMonthFree(businessId: string): Promise<boolean> {
  const db = adminClient();
  if (!db) return false;
  const { data, error } = await db.from("referrals").select("id").eq("referred_business_id", businessId).eq("status", "joined").maybeSingle();
  if (error || !data) return false;
  const { count } = await db.from("billing_payments").select("stripe_invoice_id", { count: "exact", head: true }).eq("business_id", businessId);
  return (count ?? 0) === 0;
}

/** A referred business paid its plan: count the month, and reward the referrer at 3. */
export async function trackReferralPayment(businessId: string) {
  const db = adminClient();
  if (!db) return;
  const { data: ref, error } = await db
    .from("referrals")
    .select("id, referrer_business_id, status")
    .eq("referred_business_id", businessId)
    .maybeSingle();
  if (missingTable(error) || !ref || ref.status !== "joined") return;

  const [{ count }, { data: sub }] = await Promise.all([
    db.from("billing_payments").select("stripe_invoice_id", { count: "exact", head: true }).eq("business_id", businessId).gt("amount_cents", 0),
    db.from("subscriptions").select("price_cents").eq("business_id", businessId).maybeSingle(),
  ]);
  const paid = count ?? 0;
  const price = Number(sub?.price_cents ?? 0);
  if (paid < REFERRAL_PAID_MONTHS) {
    await db.from("referrals").update({ paid_months: paid, plan_price_cents: price }).eq("id", ref.id);
    return;
  }
  // Only one webhook gets to count it.
  const { data: counted } = await db
    .from("referrals")
    .update({ paid_months: paid, plan_price_cents: price, status: "counted", counted_at: new Date().toISOString() })
    .eq("id", ref.id)
    .eq("status", "joined")
    .select("id")
    .maybeSingle();
  if (counted) await awardReferralCredit(ref.referrer_business_id as string, ref.id as string);
}

/** Work out what the referrer is owed now, save it, and put it on their bill. */
async function awardReferralCredit(referrerId: string, referralId: string) {
  const db = adminClient()!;
  const [{ data: refs }, { data: credits }] = await Promise.all([
    db.from("referrals").select("plan_price_cents, counted_at").eq("referrer_business_id", referrerId).eq("status", "counted").order("counted_at", { ascending: true }),
    db.from("referral_credits").select("amount_cents").eq("business_id", referrerId),
  ]);
  const owed = totalCreditCents((refs ?? []).map((r) => Number(r.plan_price_cents)));
  const given = (credits ?? []).reduce((sum, c) => sum + Number(c.amount_cents), 0);
  const amount = Math.max(0, owed - given);
  const { error } = await db.from("referral_credits").insert({ business_id: referrerId, referral_id: referralId, amount_cents: amount });
  if (error) {
    console.error("awardReferralCredit failed", error.message);
    return;
  }
  await applyReferralCredits(referrerId);
}

/** Put any credit not yet on the owner's Stripe bill there. Called after awarding and when they first get a Stripe customer. */
export async function applyReferralCredits(businessId: string) {
  const db = adminClient();
  if (!db || !paymentsConfigured) return;
  const { data: sub } = await db.from("subscriptions").select("stripe_customer_id").eq("business_id", businessId).maybeSingle();
  const customer = sub?.stripe_customer_id as string | undefined;
  if (!customer) return; // Not paying yet (or a free plan): the credit waits.
  const { data: pending, error } = await db
    .from("referral_credits")
    .select("id, amount_cents")
    .eq("business_id", businessId)
    .is("applied_at", null)
    .gt("amount_cents", 0);
  if (missingTable(error)) return;
  for (const credit of pending ?? []) {
    try {
      // A negative balance comes off the owner's next plan bills.
      const txn = await stripe().customers.createBalanceTransaction(
        customer,
        { amount: -Number(credit.amount_cents), currency: "usd", description: "Cuadrix referral credit", metadata: { cuadrix_referral_credit: credit.id } },
        { idempotencyKey: `cuadrix-referral-credit-${credit.id}` },
      );
      await db.from("referral_credits").update({ stripe_balance_txn: txn.id, applied_at: new Date().toISOString() }).eq("id", credit.id);
    } catch (e) {
      console.error("applyReferralCredits failed", e);
    }
  }
}
