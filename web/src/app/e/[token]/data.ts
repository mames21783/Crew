import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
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
