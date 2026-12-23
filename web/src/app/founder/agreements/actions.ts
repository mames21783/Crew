"use server";

import { OWNER_LINK } from "@/lib/next-path";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/data";
import { requireFounder } from "@/lib/founder";
import { validSignaturePng } from "@/lib/esign/common";
import { requestMeta } from "@/lib/esign/server";
import { siteOrigin } from "@/lib/origin";
import { sendWhatsApp } from "@/lib/whatsapp";
import { templateValue, waPhone } from "@/lib/whatsapp-rules";
import { whatsappCostMicros } from "@/lib/costs";
import { logUsage } from "@/lib/usage";

const isUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

/** Cuadrix counter-signs an owner's pilot agreement. */
export async function countersignAgreement(form: FormData) {
  const { db } = await requireFounder();
  if (!db) throw new Error("SUPABASE_SECRET_KEY is not set");
  const id = String(form.get("$id") ?? "");
  const name = String(form.get("sign_name") ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  const title = String(form.get("sign_title") ?? "").trim().slice(0, 120);
  const png = String(form.get("signature") ?? "");
  if (!isUuid(id)) return;
  if (!name || form.get("consent") !== "on" || !validSignaturePng(png)) redirect(`/founder/agreements/${id}?error=1`);

  const [viewer, meta] = await Promise.all([getViewer(), requestMeta()]);
  const now = new Date().toISOString();
  const { data, error } = await db
    .from("cuadrix_agreements")
    .update({
      cuadrix_sign_name: name, cuadrix_title: title, cuadrix_signature_png: png, cuadrix_signed_at: now,
      cuadrix_email: viewer.email ?? "", cuadrix_ip: meta.ip, cuadrix_user_agent: meta.userAgent, status: "complete",
    })
    .eq("id", id)
    .eq("status", "owner_signed")
    .select("business_id, owner_sign_name, language")
    .maybeSingle();
  if (error) console.error("countersignAgreement failed", error.message);
  let wa = "";
  if (data) {
    // The owner gets their signed copy right away, on WhatsApp from the Cuadrix number.
    const { data: biz } = await db.from("businesses").select("name, phone").eq("id", data.business_id).maybeSingle();
    const to = waPhone(biz?.phone);
    wa = "nophone";
    if (to) {
      const firstName = templateValue(String(data.owner_sign_name ?? "").split(" ")[0], biz?.name ?? "-");
      const sent = await sendWhatsApp(to, {
        template: "agreement_signed", lang: data.language === "en" ? "en" : "es",
        values: { "1": firstName, "2": `${await siteOrigin()}/agreement?${OWNER_LINK}` },
      });
      wa = sent.ok ? "sent" : sent.problem;
      if (sent.ok) await logUsage(data.business_id, "whatsapp", 1, whatsappCostMicros(true));
      else console.error("agreement copy not sent by WhatsApp", sent.error);
    }
    const note = wa === "sent" ? (data.language === "en" ? " · copy sent by WhatsApp" : " · copia enviada por WhatsApp") : "";
    await db.from("cuadrix_agreement_events").insert({
      agreement_id: id, business_id: data.business_id, event: "countersigned", actor: "cuadrix",
      detail: `${png ? "drawn + typed name" : "typed name"}${note}`, email: viewer.email ?? "", ip: meta.ip, user_agent: meta.userAgent,
    });
  }
  revalidatePath("/founder/agreements");
  revalidatePath("/founder", "layout");
  redirect(`/founder/agreements/${id}${wa ? `?wa=${wa}` : ""}`);
}

/** Cancels a signed agreement (a wrong name, say) so the owner can sign again. Kept for the record. */
export async function voidAgreement(form: FormData) {
  const { db } = await requireFounder();
  if (!db) throw new Error("SUPABASE_SECRET_KEY is not set");
  const id = String(form.get("$id") ?? "");
  if (!isUuid(id)) return;
  const [viewer, meta] = await Promise.all([getViewer(), requestMeta()]);
  const { data } = await db.from("cuadrix_agreements").update({ status: "void" }).eq("id", id).neq("status", "void")
    .select("business_id").maybeSingle();
  if (data) {
    await db.from("cuadrix_agreement_events").insert({
      agreement_id: id, business_id: data.business_id, event: "voided", actor: "cuadrix",
      detail: String(form.get("reason") ?? "").trim().slice(0, 300), email: viewer.email ?? "", ip: meta.ip, user_agent: meta.userAgent,
    });
  }
  revalidatePath("/founder/agreements");
  revalidatePath("/founder", "layout");
  redirect("/founder/agreements");
}
