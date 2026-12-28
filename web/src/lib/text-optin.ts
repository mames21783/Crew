import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { isLinkToken } from "@/lib/link-token";

export type OptInKind = "estimate" | "invoice";

export type OptInTarget = {
  businessId: string; businessName: string; customerId: string; customerPhone: string; lang: "es" | "en";
};

/** The business and customer behind a customer's estimate or invoice link, read with the server key. */
export async function optInTarget(kind: OptInKind, token: string): Promise<OptInTarget | null> {
  const db = adminClient();
  if (!db || !isLinkToken(token)) return null;
  const { data } = await db.from(kind === "estimate" ? "estimates" : "invoices")
    .select("business_id, customer_id, businesses (name), customers (phone, language)")
    .eq("public_token", token).maybeSingle();
  if (!data?.customer_id) return null;
  const one = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? v[0] ?? null : v);
  const business = one(data.businesses as { name: string } | { name: string }[] | null);
  const customer = one(data.customers as { phone: string; language: string } | { phone: string; language: string }[] | null);
  return {
    businessId: data.business_id as string, businessName: business?.name ?? "", customerId: data.customer_id as string,
    customerPhone: customer?.phone ?? "", lang: customer?.language === "es" ? "es" : "en",
  };
}

/** What the "Text me about this job" box shows: the number to fill in, and whether they already said yes. */
export async function optInState(kind: OptInKind, token: string): Promise<{ phone: string; on: boolean } | null> {
  const target = await optInTarget(kind, token);
  const db = adminClient();
  if (!target || !db) return null;
  const { data } = await db.from("sms_consents").select("phone, opted_out_at")
    .eq("business_id", target.businessId).eq("customer_id", target.customerId).maybeSingle()
    .then((r) => r, () => ({ data: null })); // before 0053 runs: just show the box
  const on = Boolean(data && !data.opted_out_at);
  return { phone: on ? (data!.phone as string) : target.customerPhone, on };
}
