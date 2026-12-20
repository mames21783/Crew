"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { formValues, type FormState } from "@/lib/forms";
import { dollarsToCents, isExpenseCategory } from "@/lib/profit";
import { isIsoDay, todayIso } from "@/lib/schedule";
import { ownReceiptPath, readReceipt, storeReceipt, RECEIPT_BUCKET, type ReceiptRead } from "@/lib/receipts";

export type ScanResult = ({ ok: true; path: string } & ReceiptRead) | { ok: false };

async function manager() {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return null;
  return { business, supabase: await createClient() };
}

/** Saves the receipt photo and reads it. The owner checks the numbers before saving. */
export async function scanReceipt(formData: FormData): Promise<ScanResult> {
  const ctx = await manager();
  const file = formData.get("photo");
  if (!ctx || !(file instanceof File)) return { ok: false };
  const path = await storeReceipt(ctx.business.id, file);
  if (!path) return { ok: false };
  return { ok: true, path, ...(await readReceipt(ctx.business.id, file)) };
}

const schema = z.object({
  amount: z.string().refine((v) => dollarsToCents(v) > 0),
  vendor: z.string().trim().max(120).default(""),
  category: z.string().refine(isExpenseCategory).catch("materials"),
  spent_on: z.string().refine(isIsoDay).catch(() => todayIso()),
  job_id: z.union([z.literal(""), z.uuid()]).default(""),
  note: z.string().trim().max(300).default(""),
  receipt_path: z.string().default(""),
});

export async function saveExpense(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await manager();
  if (!ctx) return { error: "errorGeneric" };
  const values = formValues(formData);
  const parsed = schema.safeParse(values);
  if (!parsed.success) return { error: "required", fieldErrors: { amount: true }, values };
  const d = parsed.data;
  const { error } = await ctx.supabase.from("expenses").insert({
    business_id: ctx.business.id, job_id: d.job_id || null, vendor: d.vendor, category: d.category,
    amount_cents: dollarsToCents(d.amount), spent_on: d.spent_on, note: d.note,
    receipt_path: ownReceiptPath(d.receipt_path, ctx.business.id) ? d.receipt_path : null,
  });
  if (error) {
    console.error("saveExpense failed", error);
    return { error: "errorGeneric", values };
  }
  revalidatePath("/expenses");
  if (d.job_id) {
    revalidatePath(`/schedule/${d.job_id}`);
    redirect(`/schedule/${d.job_id}`);
  }
  redirect("/expenses?guardado=1");
}

export async function deleteExpense(formData: FormData) {
  const ctx = await manager();
  if (!ctx) return;
  const id = String(formData.get("id") ?? "");
  const { data } = await ctx.supabase.from("expenses").delete().eq("id", id).eq("business_id", ctx.business.id).select("receipt_path, job_id").maybeSingle();
  if (data?.receipt_path) await adminClient()?.storage.from(RECEIPT_BUCKET).remove([data.receipt_path]);
  revalidatePath("/expenses");
  if (data?.job_id) revalidatePath(`/schedule/${data.job_id}`);
}
