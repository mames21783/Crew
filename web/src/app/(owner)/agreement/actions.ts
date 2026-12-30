"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { agreementText, initialClauses, pilotAgreement, pilotVersion } from "@/config/pilot-agreement";
import { privacyUpdated } from "@/config/privacy";
import { countCustomers, estimateStats, getViewer, listEstimates, requireBusiness } from "@/lib/data";
import { firstSteps } from "@/lib/lessons";
import { longDate, todayNY, validSignaturePng } from "@/lib/esign/common";
import { requestMeta, sha256 } from "@/lib/esign/server";
import { adminClient } from "@/lib/supabase/admin";
import { loadPilotAgreement } from "@/lib/pilot-agreement";

export type SignState = { error?: "agreementNeedName" | "agreementNeedConsent" | "agreementNeedInitials" | "agreementError" | "agreementNotReady" | "agreementOwnerOnly"; missing?: number };

/** A new owner in the middle of their first steps on Home. If it can't be read, no. */
async function onFirstSteps(): Promise<boolean> {
  try {
    const [customers, recent, stats] = await Promise.all([countCustomers(), listEstimates(undefined, 5), estimateStats()]);
    return firstSteps({
      agreement: "signed", customer: customers > 0, estimate: recent.length > 0,
      sent: stats.waiting > 0 || recent.some((e) => e.status !== "draft"),
    }) !== null;
  } catch (error) {
    console.error("onFirstSteps failed", error);
    return false;
  }
}

/** The owner signs the pilot agreement. Times, IP and device are taken here on the server. */
export async function signPilotAgreement(_prev: SignState, formData: FormData): Promise<SignState> {
  const { business, role } = await requireBusiness();
  if (role !== "owner") return { error: "agreementOwnerOnly" };
  const viewer = await getViewer();
  const db = adminClient();
  if (!db) return { error: "agreementNotReady" };

  const lang = formData.get("doc_lang") === "en" ? "en" : "es";
  const name = String(formData.get("sign_name") ?? "").trim().replace(/\s+/g, " ");
  const initials = String(formData.get("initials") ?? "").trim().replace(/\s+/g, "").toLocaleUpperCase("es");
  const png = String(formData.get("signature") ?? "");
  if (!name || name.length > 120 || !initials || initials.length > 6) return { error: "agreementNeedName" };
  if (formData.get("consent") !== "on" || formData.get("privacy") !== "on") return { error: "agreementNeedConsent" };
  if (!validSignaturePng(png)) return { error: "agreementError" };

  const now = new Date();
  const startDate = todayNY(now);
  const filled = pilotAgreement(lang, {
    ownerName: name,
    businessName: business.name,
    startDate: longDate(new Date(`${startDate}T12:00:00Z`), lang),
  });

  // Every part that needs initials must have them. Tap times come from the phone;
  // anything odd (in the future, or over a day old) is replaced by the server's time.
  let tapped: { clause: number; at: string }[] = [];
  try {
    const raw = JSON.parse(String(formData.get("initialed") ?? "[]"));
    if (Array.isArray(raw)) tapped = raw.filter((x) => Number.isInteger(x?.clause) && typeof x?.at === "string");
  } catch { /* treated as none */ }
  const needed = initialClauses(filled);
  const missing = needed.filter((n) => !tapped.some((x) => x.clause === n));
  if (missing.length) return { error: "agreementNeedInitials", missing: missing.length };
  const initialed = needed.map((n) => {
    const at = new Date(tapped.find((x) => x.clause === n)!.at);
    const ok = !Number.isNaN(at.getTime()) && at <= now && now.getTime() - at.getTime() < 86_400_000;
    return { clause: n, at: (ok ? at : now).toISOString() };
  });

  const existing = await loadPilotAgreement(db, business.id);
  if (existing === "missing") return { error: "agreementNotReady" };
  if (existing) redirect("/agreement");

  const body = agreementText(filled);
  const { ip, userAgent } = await requestMeta();
  const email = viewer.email ?? viewer.phone ?? "";
  const signedAt = now.toISOString();
  const { data, error } = await db
    .from("cuadrix_agreements")
    .insert({
      business_id: business.id,
      kind: "pilot",
      version: pilotVersion,
      language: lang,
      body,
      body_sha256: sha256(body),
      owner_name: name,
      business_name: business.name,
      start_date: startDate,
      privacy_version: privacyUpdated,
      owner_consent_at: signedAt,
      owner_initials: initials,
      owner_initialed: initialed,
      owner_sign_name: name,
      owner_signature_png: png,
      owner_signed_at: signedAt,
      owner_user_id: viewer.id,
      owner_email: email,
      owner_ip: ip,
      owner_user_agent: userAgent,
    })
    .select("id")
    .single();
  if (error || !data) {
    // 23505: signed a moment ago on another phone.
    if (error?.code === "23505") redirect("/agreement");
    console.error("signPilotAgreement failed", error?.message);
    return { error: "agreementError" };
  }

  const base = { agreement_id: data.id, business_id: business.id, actor: "owner", email, ip, user_agent: userAgent };
  // Earlier "opened" steps belong to this agreement now.
  await db.from("cuadrix_agreement_events").update({ agreement_id: data.id }).eq("business_id", business.id).is("agreement_id", null);
  const { error: evError } = await db.from("cuadrix_agreement_events").insert([
    { ...base, event: "consented", detail: `${lang === "es" ? "aviso de privacidad" : "privacy note"} ${privacyUpdated}` },
    ...initialed.map((i) => ({ ...base, event: "initialed", detail: `${lang === "es" ? "parte" : "part"} ${i.clause}, ${initials}` })),
    { ...base, event: "signed", detail: lang === "es" ? (png ? "firma dibujada y nombre escrito" : "nombre escrito") : (png ? "drawn signature and typed name" : "typed name") },
  ]);
  if (evError) console.error("agreement events failed", evError.message);

  revalidatePath("/agreement");
  revalidatePath("/home");
  // Signing is one of the first steps: back to the list, with this one checked and the next one ready.
  redirect(formData.get("from") !== "settings" && (await onFirstSteps()) ? "/home" : "/agreement");
}

