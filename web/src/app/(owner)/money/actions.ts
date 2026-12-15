"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";

const MANUAL_METHODS = ["cash", "check", "zelle", "venmo", "other"] as const;

function canManage(role: string) {
  return role === "owner" || role === "office";
}

/** One tap: an accepted estimate becomes an invoice (or opens the one it has). */
export async function createInvoice(formData: FormData) {
  const { role } = await requireBusiness();
  if (!canManage(role)) return;
  const estimateId = String(formData.get("$estimate") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_invoice_from_estimate", { p_estimate_id: estimateId });
  if (error || !data) {
    console.error("createInvoice failed", error);
    redirect(`/estimates/${estimateId}?invoice=error`);
  }
  revalidatePath("/money");
  revalidatePath(`/estimates/${estimateId}`);
  redirect(`/invoices/${data}`);
}

/** Called when the owner sends or copies the invoice link. */
export async function markInvoiceSent(id: string) {
  const { business, role } = await requireBusiness();
  if (!canManage(role)) return;
  const supabase = await createClient();
  const { error } = await supabase
    .from("invoices")
    .update({ sent_at: new Date().toISOString() })
    .eq("id", id)
    .eq("business_id", business.id)
    .is("sent_at", null);
  if (error) console.error("markInvoiceSent failed", error);
  revalidatePath(`/invoices/${id}`);
}

/** Paid outside the app: cash, check, Zelle, Venmo... */
export async function markInvoicePaid(formData: FormData) {
  const { business, role } = await requireBusiness();
  if (!canManage(role)) return;
  const id = String(formData.get("$id") ?? "");
  const raw = String(formData.get("method") ?? "");
  const method = (MANUAL_METHODS as readonly string[]).includes(raw) ? raw : "other";
  const note = String(formData.get("note") ?? "").trim().slice(0, 300);
  const supabase = await createClient();
  const { error } = await supabase
    .from("invoices")
    .update({ status: "paid", paid_at: new Date().toISOString(), paid_method: method, paid_note: note })
    .eq("id", id)
    .eq("business_id", business.id)
    .eq("status", "open");
  if (error) console.error("markInvoicePaid failed", error);
  revalidatePath(`/invoices/${id}`);
  revalidatePath("/money");
}

/** Undo a payment the owner marked by mistake (only ones marked by hand). */
export async function markInvoiceUnpaid(formData: FormData) {
  const { business, role } = await requireBusiness();
  if (!canManage(role)) return;
  const id = String(formData.get("$id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase
    .from("invoices")
    .update({ status: "open", paid_at: null, paid_method: null, paid_note: "" })
    .eq("id", id)
    .eq("business_id", business.id)
    .eq("status", "paid")
    .in("paid_method", MANUAL_METHODS as unknown as string[]);
  if (error) console.error("markInvoiceUnpaid failed", error);
  revalidatePath(`/invoices/${id}`);
  revalidatePath("/money");
}

export async function deleteInvoice(formData: FormData) {
  const { business, role } = await requireBusiness();
  if (!canManage(role)) return;
  const id = String(formData.get("$id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase
    .from("invoices")
    .delete()
    .eq("id", id)
    .eq("business_id", business.id)
    .eq("status", "open");
  if (error) console.error("deleteInvoice failed", error);
  revalidatePath("/money");
  redirect("/money");
}
