"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { formValues, type FormState } from "@/lib/forms";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(40).default(""),
  email: z.union([z.literal(""), z.email().max(200)]).default(""),
  address: z.string().trim().max(300).default(""),
  language: z.enum(["en", "es"]).default("en"),
  notes: z.string().trim().max(2000).default(""),
});

function check(formData: FormData) {
  const values = formValues(formData);
  if (values.email) values.email = values.email.trim();
  const parsed = schema.safeParse(values);
  if (parsed.success) return { values, data: parsed.data } as const;
  const fieldErrors: Record<string, boolean> = {};
  parsed.error.issues.forEach((i) => (fieldErrors[String(i.path[0])] = true));
  return { values, state: { fieldErrors, error: "required", values } as FormState } as const;
}

export async function createCustomer(_prev: FormState, formData: FormData): Promise<FormState> {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return { error: "errorGeneric" };
  const result = check(formData);
  if (!result.data) return result.state;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .insert({ ...result.data, business_id: business.id })
    .select("id")
    .single();
  if (error) {
    console.error("createCustomer failed", error);
    return { error: "errorGeneric", values: result.values };
  }
  revalidatePath("/customers");
  redirect(`/customers/${data.id}`);
}

export async function updateCustomer(_prev: FormState, formData: FormData): Promise<FormState> {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return { error: "errorGeneric" };
  const id = String(formData.get("$id") ?? "");
  const result = check(formData);
  if (!result.data) return result.state;

  const supabase = await createClient();
  const { error } = await supabase
    .from("customers")
    .update(result.data)
    .eq("id", id)
    .eq("business_id", business.id);
  if (error) {
    console.error("updateCustomer failed", error);
    return { error: "errorGeneric", values: result.values };
  }
  revalidatePath("/customers");
  redirect(`/customers/${id}`);
}

export async function deleteCustomer(formData: FormData) {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return;
  const id = String(formData.get("$id") ?? "");
  const supabase = await createClient();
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
