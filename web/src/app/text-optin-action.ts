"use server";

import { adminClient } from "@/lib/supabase/admin";
import { requestMeta } from "@/lib/esign/server";
import { normalizePhone } from "@/lib/phone";
import { getPublicEstimate } from "@/app/e/[token]/data";
import { getPublicInvoice } from "@/app/i/[token]/data";
import { isDemoToken } from "@/lib/demo-server";
import { optInTarget, type OptInKind } from "@/lib/text-optin";
import { recordOptIn } from "@/lib/sms-consent";
import { sendSms, smsReady } from "@/lib/whatsapp";
import { smsWelcome } from "@/lib/reminder-channels";
import { logUsage } from "@/lib/usage";
import { smsCostMicros } from "@/lib/costs";
import { spendCeilingReached } from "@/lib/safety";

export type OptInState = { done?: boolean; error?: "phone" | "agree" | "other" };

/**
 * The customer checked "Text me about this job" on their estimate or invoice page.
 * This page on cuadrix.app is where Cuadrix collects consent for its 10DLC campaign,
 * so it saves who agreed, when, where, and from which browser.
 */
export async function optInToTexts(_prev: OptInState, form: FormData): Promise<OptInState> {
  const kind: OptInKind = form.get("kind") === "invoice" ? "invoice" : "estimate";
  const token = String(form.get("token") ?? "");
  if (form.get("agree") !== "on") return { error: "agree" };
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  // The Cuadrix number texts US numbers only.
  if (!phone || !/^\+1\d{10}$/.test(phone)) return { error: "phone" };

  // The owner looking at their own customer's page can't sign the customer up.
  const page = kind === "estimate" ? await getPublicEstimate(token) : await getPublicInvoice(token);
  if (!page) return { error: "other" };
  if (await isDemoToken(kind === "estimate" ? "estimates" : "invoices", token)) return { done: true };
  if (page.preview) return { error: "other" };

  const target = await optInTarget(kind, token);
  const db = adminClient();
  if (!target || !db) return { error: "other" };

  const { data: before } = await db.from("sms_consents").select("phone, opted_in_at, opted_out_at")
    .eq("business_id", target.businessId).eq("customer_id", target.customerId).maybeSingle();
  const meta = await requestMeta();
  try {
    await recordOptIn(db, {
      businessId: target.businessId, customerId: target.customerId, phone, source: kind,
      page: kind === "estimate" ? "/e (estimate page)" : "/i (invoice page)", ip: meta.ip, userAgent: meta.userAgent,
    });
  } catch (e) {
    console.error("text opt-in failed", e);
    return { error: "other" };
  }

  // The confirmation text carriers expect. Once a day at most per customer, whatever number is typed,
  // so the box can't be used to make the Cuadrix number text a list of strangers.
  const recent = before && Date.now() - new Date(before.opted_in_at as string).getTime() < 86400_000;
  if (smsReady && !recent && !(await spendCeilingReached(target.businessId))) {
    const body = smsWelcome(target.businessName, target.lang);
    const sent = await sendSms(phone, body);
    if (sent.ok) await logUsage(target.businessId, "sms", 1, smsCostMicros(body));
  }
  return { done: true };
}
