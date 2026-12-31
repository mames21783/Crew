import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isDemoToken } from "@/lib/demo-server";
import { isOwnerThemselves } from "@/lib/practice";
import { isLinkToken } from "@/lib/link-token";

export type PublicEstimate = {
  number: number;
  title: string;
  message: string;
  status: "draft" | "sent" | "accepted" | "declined";
  valid_until: string | null;
  subtotal_cents: number;
  discount_cents: number;
  tax_percent: number;
  tax_cents: number;
  total_cents: number;
  sent_at: string | null;
  responded_at: string | null;
  responder_name: string;
  preview: boolean;
  /** Set once the owner made an invoice from this estimate. */
  invoice_token?: string | null;
  business: { name: string; phone: string };
  customer: { name: string; address: string; language: "en" | "es" };
  items: { kind: string; description: string; quantity: number; unit_price_cents: number }[];
};

/** The estimate behind a customer's secret link, or null if the link is no good. */
export const getPublicEstimate = cache(async (token: string): Promise<PublicEstimate | null> => {
  if (!isLinkToken(token)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_estimate", { p_token: token });
  if (error) {
    console.error("get_public_estimate failed", error);
    throw error;
  }
  if (!data) return null;
  const e = data as PublicEstimate;
  return {
    ...e,
    tax_percent: Number(e.tax_percent),
    discount_cents: Number(e.discount_cents ?? 0),
    items: e.items.map((i) => ({ ...i, quantity: Number(i.quantity) })),
  };
});

/** The owner, signed in, looking at an estimate they sent to themselves: they may answer it. */
export async function isPractice(token: string): Promise<boolean> {
  const supabase = await createClient();
  const [{ data: auth }, { data }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("estimates").select("business_id, customers (id, name, phone), businesses (owner_name, phone)").eq("public_token", token).maybeSingle(),
  ]);
  const one = <T,>(v: T | T[] | null | undefined) => (Array.isArray(v) ? v[0] : v);
  const customer = one(data?.customers), business = one(data?.businesses);
  // Only the owner: office staff and Cuadrix support are not the person who signs.
  if (!data || !customer || !business || !auth.user) return false;
  const [{ data: member }, { data: first }] = await Promise.all([
    supabase.from("business_members").select("role").eq("business_id", data.business_id).eq("user_id", auth.user.id).maybeSingle(),
    supabase.from("customers").select("id").eq("business_id", data.business_id)
    .order("created_at").limit(1).maybeSingle(),
  ]);
  if (member?.role !== "owner") return false;
  return isOwnerThemselves(
    { name: business.owner_name, phone: business.phone, signInPhone: auth.user.phone },
    { name: customer.name, phone: customer.phone, first: first?.id === customer.id },
  );
}

/** Signed in as the business, so the answer is the customer's to give, not theirs. */
export async function answerLocked(token: string, preview: boolean): Promise<boolean> {
  return preview && !(await isDemoToken("estimates", token)) && !(await isPractice(token));
}

/** The signed-in owner's own page for this estimate. */
export async function ownerEstimateId(token: string): Promise<string | null> {
  const { data } = await (await createClient()).from("estimates").select("id").eq("public_token", token).maybeSingle();
  return data?.id ?? null;
}
