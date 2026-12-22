import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { OFFER_APPS, SWITCH_OFFER } from "@/config/switch";

// "2 months free when you switch": see config/switch.ts and 0020_switch_offer.sql.

function missingTable(error: { code?: string } | null) {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

/** Customers came over from another app: the owner earns the offer (once). True if they have it. */
export async function recordSwitch(businessId: string, fromApp: string, imported: number): Promise<boolean> {
  if (!OFFER_APPS.includes(fromApp) || imported < 1) return false;
  const db = adminClient();
  if (!db) return false;
  const { error } = await db.from("switch_offers")
    .upsert({ business_id: businessId, from_app: fromApp, customers_imported: imported }, { onConflict: "business_id", ignoreDuplicates: true });
  if (error) {
    if (!missingTable(error)) console.error("recordSwitch failed", error.message);
    return false;
  }
  return true;
}

/** The app the owner switched from, while the free months are still unused. Null otherwise. */
export async function switchOfferFor(businessId: string): Promise<string | null> {
  const db = adminClient();
  if (!db) return null;
  const { data, error } = await db.from("switch_offers").select("from_app").eq("business_id", businessId).maybeSingle();
  if (error || !data) return null;
  const { count } = await db.from("billing_payments").select("stripe_invoice_id", { count: "exact", head: true }).eq("business_id", businessId);
  return (count ?? 0) === 0 ? (data.from_app as string) : null;
}

export const SWITCH_TRIAL_DAYS = SWITCH_OFFER.trialDays;
