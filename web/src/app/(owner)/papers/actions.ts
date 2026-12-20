"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { PAPER_KINDS } from "@/lib/papers";
import { isIsoDay } from "@/lib/schedule";

async function manager() {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return null;
  return { business, supabase: await createClient() };
}

const PaperInput = z.object({
  kind: z.enum(PAPER_KINDS).catch("other"),
  name: z.string().trim().min(1).max(120),
  number: z.string().trim().max(80),
  expires_on: z.string().refine((v) => v === "" || isIsoDay(v)),
  notes: z.string().trim().max(1000),
});

/** Adds or changes a paper (license, insurance, permit...). */
export async function savePaper(formData: FormData) {
  const ctx = await manager();
  if (!ctx) return;
  const id = String(formData.get("$id") ?? "");
  const parsed = PaperInput.safeParse({
    kind: formData.get("kind"), name: String(formData.get("name") ?? ""), number: String(formData.get("number") ?? ""),
    expires_on: String(formData.get("expires_on") ?? ""), notes: String(formData.get("notes") ?? ""),
  });
  if (!parsed.success) redirect(id ? `/papers/${id}?bad=1` : "/papers/new?bad=1");
  const row = { ...parsed.data, expires_on: parsed.data.expires_on || null };
  const { error } = id
    ? await ctx.supabase.from("business_papers").update(row).eq("id", id).eq("business_id", ctx.business.id)
    : await ctx.supabase.from("business_papers").insert({ ...row, business_id: ctx.business.id });
  if (error) {
    console.error("savePaper failed", error);
    redirect(id ? `/papers/${id}?bad=1` : "/papers/new?bad=1");
  }
  // A new date means new warnings: forget the ones sent for the old date.
  if (id) await ctx.supabase.from("reminder_log").delete().eq("kind", "paperwork").eq("ref_id", id);
  revalidatePath("/papers");
  revalidatePath("/home");
  redirect("/papers?saved=1");
}

export async function deletePaper(formData: FormData) {
  const ctx = await manager();
  if (!ctx) return;
  const id = String(formData.get("$id") ?? "");
  if (!z.uuid().safeParse(id).success) return;
  const { error } = await ctx.supabase.from("business_papers").delete().eq("id", id).eq("business_id", ctx.business.id);
  if (error) console.error("deletePaper failed", error);
  revalidatePath("/papers");
  revalidatePath("/home");
  redirect("/papers");
}

/** Employee or contractor, and W-9 on file, for one person (1099 page). */
export async function saveTaxInfo(formData: FormData) {
  const ctx = await manager();
  if (!ctx) return;
  const member = String(formData.get("member") ?? "");
  if (!z.uuid().safeParse(member).success) return;
  const { error } = await ctx.supabase.from("crew_members").update({
    employee: formData.get("employee") === "1",
    w9_on_file: formData.get("w9") === "on",
  }).eq("id", member).eq("business_id", ctx.business.id);
  if (error) console.error("saveTaxInfo failed", error);
  revalidatePath("/papers/1099");
}
