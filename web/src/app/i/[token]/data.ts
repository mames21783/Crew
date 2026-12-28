import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isLinkToken } from "@/lib/link-token";

export type PublicInvoice = {
  number: number;
  title: string;
  message: string;
  status: "open" | "processing" | "paid" | "void";
  kind: "full" | "deposit" | "balance";
  deposit_cents: number;
  subtotal_cents: number;
  discount_cents: number;
  tax_percent: number;
  tax_cents: number;
  total_cents: number;
  created_at: string;
  paid_at: string | null;
  paid_method: string | null;
  preview: boolean;
  can_pay_card: boolean;
  can_pay_bank: boolean;
  business: { name: string; phone: string };
  customer: { name: string; address: string; language: "en" | "es" };
  items: { kind: string; description: string; quantity: number; unit_price_cents: number }[];
};

export const isToken = isLinkToken;

/** The invoice behind a customer's secret link, or null if the link is no good. */
export const getPublicInvoice = cache(async (token: string): Promise<PublicInvoice | null> => {
  if (!isToken(token)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_invoice", { p_token: token });
  if (error) {
    console.error("get_public_invoice failed", error);
    throw error;
  }
  if (!data) return null;
  const i = data as PublicInvoice;
  const n = (v: unknown) => Number(v ?? 0);
  return {
    ...i,
    subtotal_cents: n(i.subtotal_cents),
    discount_cents: n(i.discount_cents),
    tax_percent: n(i.tax_percent),
    tax_cents: n(i.tax_cents),
    total_cents: n(i.total_cents),
    deposit_cents: n(i.deposit_cents),
    kind: i.kind ?? "full",
    items: i.items.map((item) => ({ ...item, quantity: n(item.quantity), unit_price_cents: n(item.unit_price_cents) })),
  };
});
