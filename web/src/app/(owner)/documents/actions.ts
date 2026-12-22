"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { customerText } from "@/lib/estimate-text";
import { getViewer, readDb, requireBusiness } from "@/lib/data";
import { validSignaturePng } from "@/lib/esign/common";
import { requestMeta } from "@/lib/esign/server";
import { parseMoney } from "@/lib/money";
import { documentReading } from "@/lib/bilingual";
import { aiLimitReached } from "@/lib/demo-server";
import { getLang } from "@/lib/i18n";
import { adminClient } from "@/lib/supabase/admin";

export type DocFormState = { error?: "docError" | "docNotReady" | "docBrackets" };

const isUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

/** Owners and office staff only. Admin mode never sends anything to customers. */
async function manager() {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return null;
  const db = adminClient();
  return db ? { business, db } : null;
}

/** A copy of the document in the app's language, for the owner to read. Nothing is saved: the document itself never changes. */
export async function readDocument(id: string): Promise<{ title: string; body: string } | null> {
  const { business, role } = await requireBusiness();
  if ((role !== "owner" && role !== "office") || !isUuid(id) || await aiLimitReached(business.id)) return null;
  const db = await readDb();
  const { data } = await db.from("customer_documents").select("title, body").eq("id", id).eq("business_id", business.id).maybeSingle();
  return data ? documentReading(business.id, data as { title: string; body: string }, await getLang()) : null;
}

/** Creates a change order or an agreement, ready for the customer to sign. */
export async function createDocument(_prev: DocFormState, form: FormData): Promise<DocFormState> {
  const m = await manager();
  if (!m) return { error: "docNotReady" };
  const { business, db } = m;
  const kind = form.get("kind") === "change_order" ? "change_order" : "agreement";
  const customerId = String(form.get("customer") ?? "");
  const estimateId = String(form.get("estimate") ?? "");
  const body = String(form.get("body") ?? "").trim().slice(0, 30000);
  const initialEach = form.get("initial_each") === "on";
  if (!isUuid(customerId) || !body) return { error: "docError" };
  // The starter text has blanks like [total]; the customer must never get a contract with blanks.
  if (/\[[^\]\n]{1,60}\]/.test(body)) return { error: "docBrackets" };

  // Read with the owner's own access rules, so only their customers and estimates count.
  const own = await readDb();
  const { data: customer } = await own.from("customers").select("id, language").eq("id", customerId).eq("business_id", business.id).maybeSingle();
  if (!customer) return { error: "docError" };
  const lang = customer.language === "es" ? "es" : "en";

  let title = String(form.get("title") ?? "").trim().slice(0, 160);
  let amount: number | null = null;
  let newTotal: number | null = null;
  let estimate: { id: string; number: number; total_cents: number } | null = null;
  if (kind === "change_order") {
    if (!isUuid(estimateId)) return { error: "docError" };
    const { data } = await own.from("estimates").select("id, number, total_cents, customer_id").eq("id", estimateId).eq("business_id", business.id).maybeSingle();
    if (!data || data.customer_id !== customerId) return { error: "docError" };
    estimate = { id: data.id, number: data.number, total_cents: Number(data.total_cents) };
    const raw = String(form.get("amount") ?? "").trim();
    const negative = /^[-−–]/.test(raw);
    const cents = parseMoney(raw.replace(/^[-−–+]\s*/, "") || "0");
    if (cents === null) return { error: "docError" };
    amount = negative ? -cents : cents;
    // The job total includes every earlier change order that wasn't cancelled or declined.
    const { data: earlier, error } = await db.from("customer_documents").select("amount_cents")
      .eq("estimate_id", estimate.id).eq("kind", "change_order").in("status", ["sent", "signed", "complete"]);
    if (error) return { error: "docNotReady" };
    const before = estimate.total_cents + (earlier ?? []).reduce((s, d) => s + (d.amount_cents ?? 0), 0);
    newTotal = Math.max(before + amount, 0);
    const count = (earlier ?? []).length + 1;
    title = `${customerText[lang].changeOrder} ${count} · ${customerText[lang].estimate} #${estimate.number}`;
  }
  if (!title) return { error: "docError" };

  const viewer = await getViewer();
  const { data, error } = await db.from("customer_documents").insert({
    business_id: business.id, customer_id: customerId, estimate_id: estimate?.id ?? null, kind, title, body,
    initial_each: initialEach, amount_cents: amount, new_total_cents: newTotal, language: lang, created_by: viewer.id,
  }).select("id").single();
  if (error || !data) {
    console.error("createDocument failed", error?.message);
    return { error: error?.code === "42P01" ? "docNotReady" : "docError" };
  }
  const meta = await requestMeta();
  await db.from("customer_document_events").insert({
    document_id: data.id, business_id: business.id, event: "created", actor: "owner", ip: meta.ip, user_agent: meta.userAgent,
  });
  revalidatePath(`/customers/${customerId}`);
  if (estimate) revalidatePath(`/estimates/${estimate.id}`);
  redirect(`/documents/${data.id}`);
}

/** The owner counter-signs after the customer signed. */
export async function countersignDocument(form: FormData) {
  const m = await manager();
  const id = String(form.get("$id") ?? "");
  if (!m || !isUuid(id)) return;
  const name = String(form.get("sign_name") ?? "").trim().replace(/\s+/g, " ").slice(0, 120);
  const png = String(form.get("signature") ?? "");
  if (!name || form.get("consent") !== "on" || !validSignaturePng(png)) redirect(`/documents/${id}?error=sign`);
  const [viewer, meta] = await Promise.all([getViewer(), requestMeta()]);
  const { data } = await m.db.from("customer_documents").update({
    owner_sign_name: name, owner_signature_png: png, owner_signed_at: new Date().toISOString(), owner_user_id: viewer.id,
    owner_email: viewer.email ?? viewer.phone ?? "", owner_ip: meta.ip, owner_user_agent: meta.userAgent, status: "complete",
  }).eq("id", id).eq("business_id", m.business.id).eq("status", "signed").select("id").maybeSingle();
  if (data) {
    await m.db.from("customer_document_events").insert({
      document_id: id, business_id: m.business.id, event: "countersigned", actor: "owner",
      detail: png ? "drawn + typed name" : "typed name", ip: meta.ip, user_agent: meta.userAgent,
    });
  }
  revalidatePath(`/documents/${id}`);
  redirect(`/documents/${id}`);
}

/** Cancels a document the customer hasn't finished. Kept for the record. */
export async function voidDocument(form: FormData) {
  const m = await manager();
  const id = String(form.get("$id") ?? "");
  if (!m || !isUuid(id)) return;
  const meta = await requestMeta();
  const { data } = await m.db.from("customer_documents").update({ status: "void" })
    .eq("id", id).eq("business_id", m.business.id).in("status", ["sent", "signed", "declined"]).select("id").maybeSingle();
  if (data) {
    await m.db.from("customer_document_events").insert({
      document_id: id, business_id: m.business.id, event: "voided", actor: "owner", ip: meta.ip, user_agent: meta.userAgent,
    });
  }
  revalidatePath(`/documents/${id}`);
  redirect(`/documents/${id}`);
}
