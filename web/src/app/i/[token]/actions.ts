"use server";

import { redirect } from "next/navigation";
import { customerText } from "@/lib/estimate-text";
import { cuadrixFee, MIN_ONLINE_PAYMENT_CENTS, type PayMethod } from "@/lib/fees";
import { siteOrigin } from "@/lib/origin";
import { paymentsConfigured, stripe } from "@/lib/stripe";
import { adminClient } from "@/lib/supabase/admin";
import { isToken } from "./data";
import { demoPayByToken } from "@/lib/demo-server";

/** Demo only: the sample customer "pays by card". Nothing is charged. */
export async function demoPayInvoice(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  if (!isToken(token)) redirect("/");
  const ok = await demoPayByToken(token, formData.get("method") === "bank" ? "bank" : "card");
  // The demo owner is looking from the app, so keep the Back bar.
  redirect(ok ? `/i/${token}?paid=demo&vista=1` : `/i/${token}?pay=error&vista=1`);
}

/** The customer tapped "Pay": open Stripe's secure payment page for this invoice. */
export async function payInvoice(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const method: PayMethod = formData.get("method") === "bank" ? "bank" : "card";
  if (!isToken(token)) redirect("/");
  const back = `/i/${token}`;
  let target: string;
  try {
    target = await startCheckout(token, method);
  } catch (error) {
    console.error("payInvoice failed", error);
    target = "error";
  }
  redirect(target === "error" ? `${back}?pay=error` : target === "back" ? back : target);
}

/** Stripe's payment page address, or "back" (nothing to pay) or "error". */
async function startCheckout(token: string, method: PayMethod): Promise<string> {
  const db = adminClient();
  if (!paymentsConfigured || !db) return "error";
  const { data: invoice } = await db
    .from("invoices")
    .select("id, business_id, number, kind, title, total_cents, status, businesses (name), customers (email, language)")
    .eq("public_token", token)
    .maybeSingle();
  if (!invoice || invoice.status !== "open") return "back";
  const total = Number(invoice.total_cents);
  if (total < MIN_ONLINE_PAYMENT_CENTS) return "error";

  const { data: setup } = await db
    .from("business_payments")
    .select("stripe_account_id, charges_enabled, bank_enabled")
    .eq("business_id", invoice.business_id)
    .maybeSingle();
  if (!setup?.charges_enabled || (method === "bank" && !setup.bank_enabled)) return "error";

  const one = <T,>(v: T | T[] | null) => (Array.isArray(v) ? v[0] : v);
  const business = one(invoice.businesses as { name: string } | { name: string }[] | null);
  const customer = one(invoice.customers as { email: string; language: "en" | "es" } | { email: string; language: "en" | "es" }[] | null);
  const lang = customer?.language ?? "en";
  const words = customerText[lang];
  const fee = cuadrixFee(total, method);
  const origin = await siteOrigin();
  const email = customer?.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email) ? customer.email : undefined;
  const label = invoice.kind === "deposit" ? words.depositInvoice : invoice.kind === "balance" ? words.finalInvoice : words.invoice;
  const name = `${label} #${invoice.number} · ${business?.name ?? ""}`.slice(0, 250);

  const session = await stripe().checkout.sessions.create(
    {
      mode: "payment",
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: total,
          product_data: { name, ...(invoice.title ? { description: String(invoice.title).slice(0, 500) } : {}) },
        },
      }],
      allowed_payment_method_types: [method === "bank" ? "us_bank_account" : "card"],
      ...(method === "bank" ? { payment_method_options: { us_bank_account: { verification_method: "automatic" as const } } } : {}),
      payment_intent_data: {
        ...(fee > 0 ? { application_fee_amount: fee } : {}),
        description: name,
        metadata: { invoice_id: invoice.id },
      },
      metadata: { invoice_id: invoice.id, method, cuadrix_fee_cents: String(fee) },
      client_reference_id: invoice.id,
      customer_email: email,
      locale: lang === "es" ? "es" : "en",
      success_url: `${origin}/i/${token}?paid={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/i/${token}`,
    },
    { stripeAccount: setup.stripe_account_id },
  );
  if (session.url) {
    await db.from("invoices").update({ stripe_checkout_session_id: session.id }).eq("id", invoice.id).eq("status", "open");
  }
  return session.url ?? "error";
}
