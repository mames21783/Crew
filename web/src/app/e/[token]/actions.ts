"use server";

import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { initialsOf, validSignaturePng } from "@/lib/esign/common";
import { requestMeta } from "@/lib/esign/server";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { alertOwner } from "@/lib/owner-alert";
import { siteOrigin } from "@/lib/origin";
import { answerLocked, getPublicEstimate } from "./data";
import { isLinkToken } from "@/lib/link-token";

export type RespondState = { error?: "nameNeeded" | "tryAgain" | "consentNeeded"; done?: "accepted" | "declined" };

export async function respondToEstimate(_prev: RespondState, formData: FormData): Promise<RespondState> {
  const token = String(formData.get("token") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const accept = formData.get("choice") === "accept";
  const png = String(formData.get("signature") ?? "");
  if (!name || name.length > 120) return { error: "nameNeeded" };
  if (!isLinkToken(token)) return { error: "tryAgain" };
  // Accepting is signing: the customer agrees to sign electronically.
  if (accept && formData.get("consent") !== "on") return { error: "consentNeeded" };
  if (!validSignaturePng(png)) return { error: "tryAgain" };

  // The page doesn't offer it either: the business can't sign for its customer.
  const seen = await getPublicEstimate(token).catch(() => null);
  if (!seen || (await answerLocked(token, seen.preview))) return { error: "tryAgain" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("respond_to_estimate", {
    p_token: token,
    p_accept: accept,
    p_name: name,
  });
  if (error) {
    console.error("respond_to_estimate failed", error);
    return { error: "tryAgain" };
  }
  if (data === "accepted") {
    // The signature record, written by the server (0018). Always this signature: an estimate changed
    // after it was accepted is signed again, and must not keep the one from the earlier version. If that isn't set up yet, the acceptance still stands.
    const db = adminClient();
    if (db) {
      const { ip, userAgent } = await requestMeta();
      const { error: signError } = await db.from("estimates").update({
        signer_initials: initialsOf(name), signature_png: png, signature_consent_at: new Date().toISOString(),
        signer_ip: ip, signer_user_agent: userAgent,
      }).eq("public_token", token).eq("status", "accepted");
      if (signError) console.error("estimate signature not saved", signError.message);
    }
  }
  if (data === "accepted" || data === "declined") {
    const origin = await siteOrigin();
    // An alert to the owner, after the customer already sees "thanks".
    after(async () => {
      const db = adminClient();
      if (!db) return;
      const { data: est } = await db.from("estimates").select("id, business_id, customers (name)").eq("public_token", token).maybeSingle();
      if (!est) return;
      const customer = (Array.isArray(est.customers) ? est.customers[0] : est.customers) as { name: string } | null;
      await alertOwner(db, est.business_id as string, {
        kind: data === "accepted" ? "estimateAccepted" : "estimateDeclined", customer: customer?.name || name, url: `/estimates/${est.id}`,
      }, origin);
    });
  }
  // The owner practicing on themselves: the page shows it signed, and the way back.
  if (seen.preview) revalidatePath(`/e/${token}`);
  // null means it was already answered; the page will show the answer that stands.
  return data ? { done: data as "accepted" | "declined" } : {};
}
