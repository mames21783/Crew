"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { hasEstimates, invoicesForEstimate, readDb, requireBusiness, writeDb } from "@/lib/data";
import { guided } from "@/lib/guide";
import { FIRST_ESTIMATE_SAVED } from "@/lib/estimate-drafts";
import { createClient } from "@/lib/supabase/server";
import { formValues, type FormState } from "@/lib/forms";
import { parseMoney, parseQuantity, typedNumber } from "@/lib/money";
import { bothLanguages, saveTexts } from "@/lib/bilingual";
import { titleFromLines } from "@/lib/estimate-words";
import { getLang } from "@/lib/i18n";
import type { EstimateTexts } from "@/lib/texts";
import { PHOTO_BUCKET } from "@/lib/estimate-photos";

const fields = z.object({
  customer_id: z.uuid(),
  title: z.string().trim().max(160).default(""),
  message: z.string().trim().max(2000).default(""),
  notes: z.string().trim().max(2000).default(""),
  tax_percent: z
    .string()
    .trim()
    .default("")
    .transform((v) => (v === "" ? 0 : Number(v.replace(/%$/, "").replace(",", "."))))
    .pipe(z.number().min(0).max(30)),
  discount_kind: z.enum(["percent", "amount"]).catch("percent"),
  discount_value: z
    .string()
    .trim()
    .default("")
    .transform((v) => (v === "" ? 0 : typedNumber(v)))
    .pipe(z.number().min(0).max(1_000_000)),
  valid_until: z
    .string()
    .trim()
    .default("")
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v)),
});

const rawItem = z.object({
  kind: z.enum(["labor", "material", "other"]).catch("labor"),
  description: z.string().max(500).catch(""),
  description_customer: z.string().max(500).catch(""),
  quantity: z.string().catch(""),
  price: z.string().catch(""),
});

/** The lines as the form sent them (a JSON list), kept so the form can show them again. */
export type ItemInput = z.infer<typeof rawItem>;

type CheckedItem = { kind: string; description: string; description_customer: string; quantity: number | null; unit_price_cents: number | null };
type Checked =
  | { ok: true; data: z.infer<typeof fields>; items: CheckedItem[] }
  | { ok: false; state: FormState };

function check(formData: FormData): Checked {
  const values = formValues(formData);
  const itemsJson = String(formData.get("$items") ?? "[]");
  values.$items = itemsJson;
  const fieldErrors: Record<string, boolean> = {};

  const parsed = fields.safeParse(values);
  if (!parsed.success) parsed.error.issues.forEach((i) => (fieldErrors[String(i.path[0])] = true));

  let raw: ItemInput[] = [];
  try {
    raw = z.array(rawItem).max(100).parse(JSON.parse(itemsJson));
  } catch {
    raw = [];
  }
  const items: CheckedItem[] = [];
  raw.forEach((item, index) => {
    const description = item.description.trim();
    // A line left completely empty is ignored.
    if (!description && !item.price.trim() && !item.description_customer.trim()) return;
    const quantity = item.quantity.trim() === "" ? 1 : parseQuantity(item.quantity);
    const price = parseMoney(item.price);
    if (!description) fieldErrors[`item-${index}-description`] = true;
    if (quantity === null) fieldErrors[`item-${index}-quantity`] = true;
    if (price === null) fieldErrors[`item-${index}-price`] = true;
    items.push({
      kind: item.kind,
      description,
      description_customer: item.description_customer.trim(),
      quantity,
      unit_price_cents: price,
    });
  });

  if (parsed.success && parsed.data.discount_kind === "percent" && parsed.data.discount_value > 100) {
    fieldErrors.discount_value = true;
  }
  if (Object.keys(fieldErrors).length > 0 || !parsed.success) {
    return { ok: false, state: { fieldErrors, error: "required", values } };
  }
  if (items.length === 0) {
    return { ok: false, state: { fieldErrors, error: "needOneLine", values } };
  }
  return { ok: true, data: parsed.data, items };
}

export async function saveEstimate(_prev: FormState, formData: FormData): Promise<FormState> {
  const { business, role } = await requireBusiness();
  const id = String(formData.get("$id") ?? "") || null;
  const result = check(formData);
  if (!result.ok) return result.state;

  // Cuadrix support may make new estimates and change drafts, never one the customer already has.
  if (role === "support" && id) {
    const { data: draft } = await (await readDb())
      .from("estimates").select("status").eq("id", id).eq("business_id", business.id).maybeSingle();
    if (draft?.status !== "draft") return { error: "errorGeneric", values: keepValues(formData) };
  }
  const supabase = await writeDb(role, "estimates", id ? `edited draft estimate ${id}` : `made a draft estimate: ${result.data.title}`);
  if (!supabase) return { error: "errorGeneric" };

  // Editing an estimate the customer already has: an answered one is opened again (its answer is
  // cleared) so they can approve the new version, and "viewed" starts over for the new version.
  let before: { status: string; viewed_at: string | null; responded_at: string | null; responder_name: string } | null = null;
  let invoicesToRemove: string[] = [];
  if (id) {
    const { data: current } = await supabase
      .from("estimates")
      .select("status, viewed_at, responded_at, responder_name")
      .eq("id", id)
      .eq("business_id", business.id)
      .maybeSingle();
    before = current;
    if (before && (before.status === "accepted" || before.status === "declined")) {
      // A paid invoice locks the estimate; an unpaid or voided one is removed once the new version saves.
      const invoices = await invoicesForEstimate(id);
      if (invoices.locked) return { error: "estimateInvoiced", values: keepValues(formData) };
      invoicesToRemove = invoices.list.map((i) => i.id);
      const { error: reopenError } = await supabase
        .from("estimates")
        .update({ status: "sent", responded_at: null, responder_name: "", viewed_at: null })
        .eq("id", id)
        .eq("business_id", business.id)
        .eq("status", before.status);
      if (reopenError) {
        console.error("reopen estimate failed", reopenError);
        return { error: "errorGeneric", values: keepValues(formData) };
      }
    }
  }

  // Every estimate is kept in Spanish and English: the customer gets theirs, the owner reads the app's.
  // A new estimate without a title is named after its main work. A title cleared later stays empty.
  const named = !id && !result.data.title ? titleFromLines(result.items) : null;
  const words = await customerWords(supabase, business.id, named ? { ...result.data, title: named.owner } : result.data, result.items, named?.customer);

  const { data, error } = await supabase.rpc("save_estimate", {
    p_estimate_id: id,
    p_business_id: business.id,
    p_customer_id: result.data.customer_id,
    p_title: words.title,
    p_message: words.message,
    p_notes: result.data.notes,
    p_tax_percent: result.data.tax_percent,
    p_discount_kind: result.data.discount_kind,
    p_discount_value: result.data.discount_value,
    p_valid_until: result.data.valid_until || null,
    p_items: words.items,
  });
  if (error || !data) {
    console.error("saveEstimate failed", error);
    // Put the customer's answer back if the new version didn't save.
    if (id && before && before.status !== "sent" && before.status !== "draft") {
      await supabase.from("estimates").update(before).eq("id", id).eq("business_id", business.id);
    }
    return { error: "errorGeneric", values: keepValues(formData) };
  }
  if (invoicesToRemove.length) {
    const { error: invoiceError } = await supabase
      .from("invoices")
      .delete()
      .in("id", invoicesToRemove)
      .eq("business_id", business.id)
      .in("status", ["open", "void"]);
    if (invoiceError) console.error("remove invoice for changed estimate failed", invoiceError);
    revalidatePath("/money");
  }
  if (words.texts) await saveTexts(supabase, business.id, data as string, words.texts);
  const resend = Boolean(before && before.status !== "draft");
  if (resend && before?.status === "sent" && before.viewed_at) {
    await supabase.from("estimates").update({ viewed_at: null }).eq("id", data).eq("business_id", business.id);
  }
  revalidatePath("/estimates");
  revalidatePath("/home");
  // Practicing with the pointers: straight on to sending it.
  if (!id && role !== "support" && formData.get("$guia") === "1") redirect(guided(`/estimates/${data}`));
  // The first estimate is one of the first steps: back to that list, where sending it is next.
  if (!id && role !== "support" && (await hasEstimates(1))) redirect(FIRST_ESTIMATE_SAVED);
  redirect(resend ? `/estimates/${data}?updated=1` : `/estimates/${data}`);
}

/**
 * One tap in the price check: changes the price of one line and works out the totals again.
 * `from` is the price the owner was looking at; if the line changed meanwhile, nothing is saved.
 * Only before the customer answers (save_estimate refuses an answered one).
 */
export async function changeLinePrice(id: string, position: number, from: number, to: number): Promise<{ ok: boolean }> {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return { ok: false };
  const input = z.object({ id: z.uuid(), position: z.int().min(0), from: z.int().min(0), to: z.int().min(0).max(999_999_999) }).safeParse({ id, position, from, to });
  if (!input.success) return { ok: false };
  const supabase = await writeDb(role, "estimates", `changed a line price on estimate ${id}`);
  if (!supabase) return { ok: false };
  const { data: est } = await supabase
    .from("estimates")
    .select("status, viewed_at, customer_id, title, message, notes, tax_percent, discount_kind, discount_value, valid_until, estimate_items (position, kind, description, description_customer, quantity, unit_price_cents)")
    .eq("id", id)
    .eq("business_id", business.id)
    .order("position", { referencedTable: "estimate_items", ascending: true })
    .maybeSingle();
  if (!est || (est.status !== "draft" && est.status !== "sent")) return { ok: false };
  const line = est.estimate_items.find((i) => i.position === position);
  if (!line || Number(line.unit_price_cents) !== from) return { ok: false };

  // Everything else goes back exactly as saved, so both language versions stay as they are.
  const { error } = await supabase.rpc("save_estimate", {
    p_estimate_id: id,
    p_business_id: business.id,
    p_customer_id: est.customer_id,
    p_title: est.title,
    p_message: est.message,
    p_notes: est.notes,
    p_tax_percent: est.tax_percent,
    p_discount_kind: est.discount_kind,
    p_discount_value: est.discount_value,
    p_valid_until: est.valid_until,
    p_items: est.estimate_items.map((i) => (i === line ? { ...i, unit_price_cents: to } : i)),
  });
  if (error) {
    console.error("changeLinePrice failed", error);
    return { ok: false };
  }
  // The customer hasn't seen this version yet.
  if (est.viewed_at) await supabase.from("estimates").update({ viewed_at: null }).eq("id", id).eq("business_id", business.id);
  revalidatePath(`/estimates/${id}`);
  revalidatePath("/estimates");
  return { ok: true };
}

type Db = NonNullable<Awaited<ReturnType<typeof writeDb>>>;

/**
 * The title, message and lines in the customer's language, and both language versions for the
 * owner. What the owner typed stays as typed in the app's language; the customer's copy they
 * wrote stays as written. Without the AI, everything is saved as typed.
 */
async function customerWords(supabase: Db, businessId: string, data: { customer_id: string; title: string; message: string }, items: CheckedItem[], customerTitle = data.title) {
  const asTyped = { title: customerTitle, message: data.message, items, texts: null as EstimateTexts | null };
  const [appLang, customer] = await Promise.all([
    getLang(),
    supabase.from("customers").select("language").eq("id", data.customer_id).eq("business_id", businessId).maybeSingle(),
  ]);
  const customerLang = customer.data?.language === "es" ? "es" : "en";
  const texts = await bothLanguages(businessId, {
    title: data.title,
    message: data.message,
    lines: items.map((i) => ({ text: i.description, customer: i.description_customer })),
  });
  if (!texts?.es || !texts.en) return asTyped;
  const theirs = texts[customerLang]!;
  const mine = texts[appLang]!;
  const out = items.map((item, i) => {
    const forCustomer = item.description_customer || theirs.lines[i] || "";
    theirs.lines[i] = forCustomer || item.description;
    return { ...item, description_customer: forCustomer === item.description ? "" : forCustomer };
  });
  const title = theirs.title || data.title;
  const message = data.message ? theirs.message || data.message : "";
  // The owner's own words in the app's language.
  items.forEach((item, i) => (mine.lines[i] = item.description));
  mine.title = data.title;
  mine.message = data.message;
  return { title, message, items: out, texts };
}

const keepValues = (formData: FormData) => ({ ...formValues(formData), $items: String(formData.get("$items") ?? "[]") });

/** Called when the owner sends or copies the link: a draft becomes "sent". */
export async function markEstimateSent(id: string) {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return;
  const supabase = await createClient();
  const { error } = await supabase
    .from("estimates")
    .update({ status: "sent", sent_at: new Date().toISOString() })
    .eq("id", id)
    .eq("business_id", business.id)
    .eq("status", "draft");
  if (error) console.error("markEstimateSent failed", error);
  revalidatePath(`/estimates/${id}`);
  revalidatePath("/estimates");
  revalidatePath("/home");
}

export async function deleteEstimate(formData: FormData) {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return;
  const id = String(formData.get("$id") ?? "");
  const supabase = await createClient();
  // The photo rows go with the estimate; their files are removed here (none before 0027).
  const { data: photos } = await supabase.from("estimate_photos").select("path").eq("estimate_id", id).eq("business_id", business.id);
  const { error } = await supabase.from("estimates").delete().eq("id", id).eq("business_id", business.id);
  if (error) console.error("deleteEstimate failed", error);
  else if (photos?.length) await supabase.storage.from(PHOTO_BUCKET).remove(photos.map((p) => (p as { path: string }).path));
  revalidatePath("/estimates");
  redirect("/estimates");
}
