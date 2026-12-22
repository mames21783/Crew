import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
export { keywordOf } from "./sms-keywords";

// Who said yes to texts (SMS) from the Cuadrix number, and who said STOP.
// US carriers (A2P 10DLC) only allow texts to people who agreed, so every
// text to a customer checks here first. Table: 0053_sms_texting.sql.

export type ConsentSource = "estimate" | "invoice" | "inbound";

/** The number this customer agreed to get texts at, or null (never asked, or said STOP). */
export async function textablePhone(db: SupabaseClient, businessId: string, customerId: string): Promise<string | null> {
  const { data, error } = await db.from("sms_consents").select("phone, opted_out_at")
    .eq("business_id", businessId).eq("customer_id", customerId).maybeSingle();
  if (error) {
    console.error("sms consent check failed", error.message);
    return null;
  }
  return data && !data.opted_out_at ? (data.phone as string) : null;
}

/** Save a yes. A new yes replaces an old one (and an old STOP) for this customer. */
export async function recordOptIn(db: SupabaseClient, v: {
  businessId: string; customerId: string; phone: string; source: ConsentSource; page?: string; ip?: string; userAgent?: string;
}) {
  const { error } = await db.from("sms_consents").upsert({
    business_id: v.businessId, customer_id: v.customerId, phone: v.phone, source: v.source,
    page: (v.page ?? "").slice(0, 200), ip: (v.ip ?? "").slice(0, 100), user_agent: (v.userAgent ?? "").slice(0, 300),
    opted_in_at: new Date().toISOString(), opted_out_at: null,
  }, { onConflict: "business_id,customer_id" });
  if (error) throw error;
}

/** A customer who wrote to us first agreed to an answer, unless they already have a row (a STOP stays a STOP). */
export async function recordInbound(db: SupabaseClient, businessId: string, customerId: string, phone: string) {
  const { error } = await db.from("sms_consents").upsert({
    business_id: businessId, customer_id: customerId, phone, source: "inbound",
  }, { onConflict: "business_id,customer_id", ignoreDuplicates: true });
  if (error) console.error("sms inbound consent failed", error.message);
}

/** STOP or START from a number: applies to every business, since they all share the Cuadrix number. */
export async function recordKeyword(db: SupabaseClient, phone: string, keyword: "stop" | "start") {
  const { error } = await db.from("sms_consents")
    .update({ opted_out_at: keyword === "stop" ? new Date().toISOString() : null }).eq("phone", phone);
  if (error) console.error("sms keyword save failed", error.message);
}
