"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { validSignaturePng } from "@/lib/esign/common";
import { requestMeta } from "@/lib/esign/server";
import { docByToken, docFingerprint, initialParts, signedMoney } from "@/lib/customer-docs";
import { siteOrigin } from "@/lib/origin";
import { alertOwner } from "@/lib/owner-alert";

export type DocSignState = { error?: "consentNeeded" | "nameNeeded" | "needInitials" | "tryAgain"; missing?: number; done?: "signed" | "declined" };

/** True when the person holding the phone is signed in to the business that sent the document (signing in person). */
async function ownerPhone(businessId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return false;
  const { data: m } = await supabase.from("business_members").select("role").eq("business_id", businessId).eq("user_id", data.claims.sub).maybeSingle();
  return Boolean(m);
}

/** The customer signs. Times, IP, device and the fingerprint are taken here, on the server. */
export async function signDocument(_prev: DocSignState, form: FormData): Promise<DocSignState> {
  const db = adminClient();
  const token = String(form.get("token") ?? "");
  if (!db) return { error: "tryAgain" };
  const doc = await docByToken(db, token);
  if (!doc || doc.status !== "sent") return { error: "tryAgain" };

  const name = String(form.get("sign_name") ?? "").trim().replace(/\s+/g, " ");
  const initials = String(form.get("initials") ?? "").replace(/\s+/g, "").toLocaleUpperCase(doc.language).slice(0, 6);
  const png = String(form.get("signature") ?? "");
  if (!name || name.length > 120) return { error: "nameNeeded" };
  if (form.get("consent") !== "on") return { error: "consentNeeded" };
  if (!validSignaturePng(png)) return { error: "tryAgain" };

  const needed = initialParts(doc);
  let tapped: { part: number; at: string }[] = [];
  try {
    const raw = JSON.parse(String(form.get("initialed") ?? "[]"));
    if (Array.isArray(raw)) tapped = raw.filter((x) => Number.isInteger(x?.part) && typeof x?.at === "string");
  } catch { /* none */ }
  const missing = needed.filter((n) => !tapped.some((x) => x.part === n));
  if (missing.length) return { error: "needInitials", missing: missing.length };
  if (needed.length && !initials) return { error: "nameNeeded" };
  const now = new Date();
  const initialed = needed.map((n) => {
    const at = new Date(tapped.find((x) => x.part === n)!.at);
    const ok = !Number.isNaN(at.getTime()) && at <= now && now.getTime() - at.getTime() < 86_400_000;
    return { part: n, at: (ok ? at : now).toISOString() };
  });

  const { ip, userAgent } = await requestMeta();
  const inPerson = form.get("in_person") === "1" && (await ownerPhone(doc.business_id));
  const signedAt = now.toISOString();
  const { data, error } = await db.from("customer_documents").update({
    status: "signed", body_sha256: docFingerprint(doc), signer_name: name, signer_initials: initials, initialed,
    signature_png: png, consent_at: signedAt, signed_at: signedAt, signer_ip: ip, signer_user_agent: userAgent, in_person: inPerson,
  }).eq("id", doc.id).eq("status", "sent").select("id").maybeSingle();
  if (error || !data) {
    if (error) console.error("signDocument failed", error.message);
    return { error: "tryAgain" };
  }
  const base = { document_id: doc.id, business_id: doc.business_id, actor: "customer", ip, user_agent: userAgent };
  const es = doc.language === "es";
  // Only changes the wording of the record: either way it's the name they put on it.
  const tappedName = form.get("name_tapped") === "1" && name === doc.customers?.name.trim().replace(/\s+/g, " ");
  const nameHow = tappedName ? (es ? "nombre puesto con un toque" : "name filled in with a tap") : (es ? "nombre escrito" : "typed name");
  await db.from("customer_document_events").insert([
    { ...base, event: "consented", detail: inPerson ? (es ? "en persona" : "in person") : "" },
    ...initialed.map((i) => ({ ...base, event: "initialed", detail: `${i.part === 0 ? (es ? "cambio de precio" : "price change") : `${es ? "sección" : "section"} ${i.part}`}, ${initials}` })),
    { ...base, event: "signed", detail: png ? `${es ? "firma dibujada y" : "drawn signature and"} ${nameHow}` : nameHow },
  ]);
  // Signed on the owner's own phone: they were there. Home still asks for their signature.
  if (!inPerson) {
    const origin = await siteOrigin();
    after(() => alertOwner(db, doc.business_id, {
      kind: "documentSigned", doc: doc.kind, customer: doc.customers?.name || name, url: `/documents/${doc.id}`,
      amount: doc.kind === "change_order" && doc.amount_cents !== null ? signedMoney(doc.amount_cents, "en") : "",
    }, origin));
  }
  revalidatePath(`/s/${token}`);
  revalidatePath(`/documents/${doc.id}`);
  return { done: "signed" };
}

export async function declineDocument(_prev: DocSignState, form: FormData): Promise<DocSignState> {
  const db = adminClient();
  const token = String(form.get("token") ?? "");
  if (!db) return { error: "tryAgain" };
  const doc = await docByToken(db, token);
  if (!doc || doc.status !== "sent") return { error: "tryAgain" };
  const { ip, userAgent } = await requestMeta();
  const { data: declined } = await db.from("customer_documents").update({ status: "declined", declined_at: new Date().toISOString() })
    .eq("id", doc.id).eq("status", "sent").select("id").maybeSingle();
  if (!declined) return { error: "tryAgain" };
  const origin = await siteOrigin();
  after(() => alertOwner(db, doc.business_id, { kind: "documentDeclined", doc: doc.kind, customer: doc.customers?.name ?? "", url: `/documents/${doc.id}` }, origin));
  await db.from("customer_document_events").insert({ document_id: doc.id, business_id: doc.business_id, actor: "customer", event: "declined", ip, user_agent: userAgent });
  revalidatePath(`/s/${token}`);
  revalidatePath(`/documents/${doc.id}`);
  return { done: "declined" };
}
