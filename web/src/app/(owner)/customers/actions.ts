"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { hasEstimates, requireBusiness, writeDb } from "@/lib/data";
import { CUSTOMER_SOURCES } from "@/config/sources";
import { createClient } from "@/lib/supabase/server";
import { notesWithoutAddress } from "@/lib/address";
import { formValues, type FormState } from "@/lib/forms";
import { guided } from "@/lib/guide";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(40).default(""),
  email: z.union([z.literal(""), z.email().max(200)]).default(""),
  address: z.string().trim().max(300).default(""),
  language: z.enum(["en", "es"]).default("en"),
  notes: z.string().trim().max(2000).default(""),
  source: z.enum(["", ...CUSTOMER_SOURCES]).catch(""),
});

/** Saves without "source" when the customer-history setup file (0011) isn't run yet. */
function withoutMissingSource<T extends { source?: string }>(row: T, error: { code?: string; message?: string } | null) {
  if (!error) return null;
  const missing = error.code === "PGRST204" || error.code === "42703";
  if (!missing || !error.message?.includes("source")) return null;
  const rest = { ...row };
  delete rest.source;
  return rest;
}

function check(formData: FormData) {
  const values = formValues(formData);
  if (values.email) values.email = values.email.trim();
  const parsed = schema.safeParse(values);
  if (parsed.success) return { values, data: { ...parsed.data, notes: notesWithoutAddress(parsed.data.notes, parsed.data.address) } } as const;
  const fieldErrors: Record<string, boolean> = {};
  parsed.error.issues.forEach((i) => (fieldErrors[String(i.path[0])] = true));
  return { values, state: { fieldErrors, error: "required", values } as FormState } as const;
}

export async function createCustomer(_prev: FormState, formData: FormData): Promise<FormState> {
  const { business, role } = await requireBusiness();
  const result = check(formData);
  if (!result.data) return result.state;

  const supabase = await writeDb(role, "customers", `added ${result.data.name}`);
  if (!supabase) return { error: "errorGeneric" };
  const insert = (row: Record<string, unknown>) => supabase.from("customers").insert(row).select("id").single();
  let { data, error } = await insert({ ...result.data, business_id: business.id });
  const retry = withoutMissingSource({ ...result.data, business_id: business.id }, error);
  if (retry) ({ data, error } = await insert(retry));
  if (error || !data) {
    console.error("createCustomer failed", error);
    return { error: "errorGeneric", values: result.values };
  }
  revalidatePath("/customers");
  revalidatePath("/home");
  // Practicing with the pointers: straight on to the estimate, for the person just added.
  if (role !== "support" && formData.get("$guia") === "1") redirect(guided(`/estimates/new?customer=${data.id}`));
  // Still on the first steps (no estimate yet): back to that list, where the next step is, not the customer's full page.
  redirect(role !== "support" && (await hasEstimates(0)) ? "/home" : `/customers/${data.id}`);
}

export async function updateCustomer(_prev: FormState, formData: FormData): Promise<FormState> {
  const { business, role } = await requireBusiness();
  const id = String(formData.get("$id") ?? "");
  const result = check(formData);
  if (!result.data) return result.state;

  const supabase = await writeDb(role, "customers", `edited ${result.data.name}`);
  if (!supabase) return { error: "errorGeneric" };
  const update = (row: Record<string, unknown>) => supabase.from("customers").update(row).eq("id", id).eq("business_id", business.id);
  let { error } = await update(result.data);
  const retry = withoutMissingSource(result.data, error);
  if (retry) ({ error } = await update(retry));
  if (error) {
    console.error("updateCustomer failed", error);
    return { error: "errorGeneric", values: result.values };
  }
  revalidatePath("/customers");
  const estimate = String(formData.get("$estimate") ?? "");
  if (/^[0-9a-f-]{36}$/.test(estimate)) {
    const back = `/estimates/${estimate}`;
    revalidatePath(back);
    redirect(formData.get("$guia") === "1" ? guided(back) : back);
  }
  redirect(`/customers/${id}`);
}

export async function deleteCustomer(formData: FormData) {
  const { business, role } = await requireBusiness();
  const id = String(formData.get("$id") ?? "");
  const supabase = await writeDb(role, "customers", `removed customer ${id}`);
  if (!supabase) return;
  // Archive rather than erase, so past invoices keep their customer.
  const { error } = await supabase
    .from("customers")
    .update({ archived: true })
    .eq("id", id)
    .eq("business_id", business.id);
  if (error) console.error("deleteCustomer failed", error);
  revalidatePath("/customers");
  redirect("/customers");
}

export async function addCustomerNote(customerId: string, body: string) {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return { ok: false };
  const text = body.trim().slice(0, 1000);
  if (!text) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase
    .from("customer_notes")
    .insert({ business_id: business.id, customer_id: customerId, body: text });
  if (error) {
    console.error("addCustomerNote failed", error);
    return { ok: false };
  }
  revalidatePath(`/customers/${customerId}`);
  return { ok: true };
}

export async function deleteCustomerNote(customerId: string, noteId: string) {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return;
  const supabase = await createClient();
  const { error } = await supabase.from("customer_notes").delete().eq("id", noteId).eq("business_id", business.id);
  if (error) console.error("deleteCustomerNote failed", error);
  revalidatePath(`/customers/${customerId}`);
}
