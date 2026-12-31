"use server";

import { redirect } from "next/navigation";
import { guided } from "@/lib/guide";
import { afterChapter } from "@/lib/tutorial-server";
import { revalidatePath } from "next/cache";
import { parseMoney } from "@/lib/money";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";

const MANUAL_METHODS = ["cash", "check", "zelle", "venmo", "other"] as const;

function canManage(role: string) {
  return role === "owner" || role === "office";
}

/**
 * An accepted estimate becomes an invoice (or opens the one it has).
 * kind "deposit" bills part of the job up front (a % or a dollar amount);
 * kind "balance" bills the rest after the deposit.
 */
export async function createInvoice(formData: FormData) {
  const { role } = await requireBusiness();
  if (!canManage(role)) return;
  const estimateId = String(formData.get("$estimate") ?? "");
  const guide = formData.get("$guia") === "1";
  const rawKind = String(formData.get("kind") ?? "full");
  const kind = rawKind === "deposit" || rawKind === "balance" ? rawKind : "full";
  const supabase = await createClient();

  let depositCents: number | null = null;
  if (kind === "deposit") {
    const { data: est } = await supabase.from("estimates").select("total_cents").eq("id", estimateId).maybeSingle();
    const total = Number(est?.total_cents ?? 0);
    const typed = String(formData.get("amount") ?? "").trim();
    const percent = Number(formData.get("percent") ?? 0);
    // An amount that can't be read is asked for again, never swapped for the percent.
    depositCents = typed ? parseMoney(typed) : Math.round((total * percent) / 100);
    if (depositCents === null || !(depositCents >= 1 && depositCents < total)) redirect(`/estimates/${estimateId}?invoice=deposit${guide ? "&guia=1" : ""}`);
  }

  const { data, error } = await supabase.rpc("create_invoice_from_estimate", {
    p_estimate_id: estimateId,
    p_kind: kind,
    p_deposit_cents: depositCents,
  });
  if (error || !data) {
    console.error("createInvoice failed", error);
    redirect(`/estimates/${estimateId}?invoice=error${guide ? "&guia=1" : ""}`);
  }
  revalidatePath("/money");
  revalidatePath(`/estimates/${estimateId}`);
  redirect(guide ? guided(`/invoices/${data}`) : `/invoices/${data}`);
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
  if (!error && formData.get("$guia") === "1") redirect(await afterChapter("paid"));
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
