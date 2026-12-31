"use server";

import { afterChapter, saveTutorial } from "@/lib/tutorial-server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireBusiness, writeDb } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { TRADES, inTradeOrder } from "@/config/trades";
import { randomBytes } from "node:crypto";
import { LOGO_BUCKET, LOGO_MAX_BYTES, LOGO_TYPES, sniffImage } from "@/lib/branding";

export async function updateTrades(formData: FormData) {
  const { business, role } = await requireBusiness();
  const parsed = z.array(z.enum(TRADES)).max(40).safeParse(formData.getAll("trades").map(String));
  if (!parsed.success) redirect("/settings");
  const trades = parsed.data.length ? inTradeOrder(parsed.data) : ["other" as const];
  const supabase = await writeDb(role, "trades", trades.join(", "));
  if (!supabase) return;
  const { error } = await supabase
    .from("businesses")
    .update({ trades, trade: trades[0] })
    .eq("id", business.id);
  if (error) console.error("updateTrades failed", error);
  revalidatePath("/", "layout");
  redirect("/settings?saved=trades");
}

const businessFields = z.object({
  name: z.string().trim().min(1).max(120),
  owner_name: z.string().trim().max(120).default(""),
  phone: z.string().trim().max(40).default(""),
});

/** The business name, owner name and phone can change over time. */
export async function updateBusiness(formData: FormData) {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return;
  const parsed = businessFields.safeParse({
    name: formData.get("name") ?? "",
    owner_name: formData.get("owner_name") ?? "",
    phone: formData.get("phone") ?? "",
  });
  if (!parsed.success) redirect(formData.get("$guia") === "1" ? "/settings?error=business&guia=1" : "/settings?error=business");
  const supabase = await createClient();
  const { error } = await supabase.from("businesses").update(parsed.data).eq("id", business.id);
  if (error) {
    console.error("updateBusiness failed", error);
    redirect(formData.get("$guia") === "1" ? "/settings?error=business&guia=1" : "/settings?error=business");
  }
  revalidatePath("/", "layout");
  // The tutorial's first chapter: on to the next.
  if (formData.get("$guia") === "1") {
    await saveTutorial((now) => ({ ...now, done: [...new Set([...(now.done ?? []), "business" as const])] }));
    redirect(await afterChapter("business"));
  }
  redirect("/settings?saved=business");
}

export type LogoResult = { ok: true } | { ok: false; error: "invalid" | "not-ready" | "failed" };

/**
 * Saves the owner's logo. The phone has already shrunk it to about 600 px.
 * Only owners and office helpers; never Cuadrix support (it's the owner's own detail).
 */
export async function uploadLogo(formData: FormData): Promise<LogoResult> {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return { ok: false, error: "failed" };
  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0 || file.size > LOGO_MAX_BYTES) return { ok: false, error: "invalid" };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) return { ok: false, error: "invalid" };

  const supabase = await createClient();
  const path = `${business.id}/${randomBytes(16).toString("hex")}.${LOGO_TYPES[type]}`;
  const { error: uploadError } = await supabase.storage.from(LOGO_BUCKET).upload(path, bytes, {
    contentType: type, cacheControl: "31536000", upsert: false,
  });
  if (uploadError) {
    console.error("uploadLogo failed", uploadError);
    return { ok: false, error: /bucket not found/i.test(uploadError.message) ? "not-ready" : "failed" };
  }
  const { error } = await supabase.from("businesses").update({ logo_path: path }).eq("id", business.id);
  if (error) {
    console.error("uploadLogo save failed", error);
    await supabase.storage.from(LOGO_BUCKET).remove([path]);
    return { ok: false, error: error.code === "PGRST204" || error.code === "42703" ? "not-ready" : "failed" };
  }
  if (business.logo_path) await supabase.storage.from(LOGO_BUCKET).remove([business.logo_path]);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removeLogo(): Promise<LogoResult> {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return { ok: false, error: "failed" };
  if (!business.logo_path) return { ok: true };
  const supabase = await createClient();
  const { error } = await supabase.from("businesses").update({ logo_path: null }).eq("id", business.id);
  if (error) {
    console.error("removeLogo failed", error);
    return { ok: false, error: "failed" };
  }
  await supabase.storage.from(LOGO_BUCKET).remove([business.logo_path]);
  revalidatePath("/", "layout");
  return { ok: true };
}

/** The Monday WhatsApp summary, on or off. Owners and office helpers only. */
export async function setWeeklySummary(formData: FormData) {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return;
  const { adminClient } = await import("@/lib/supabase/admin");
  const db = adminClient();
  if (!db) return;
  const on = formData.get("on") === "1";
  const { error } = await db.from("business_prefs").upsert({ business_id: business.id, weekly_summary: on, updated_at: new Date().toISOString() });
  if (error) console.error("setWeeklySummary failed", error.message);
  revalidatePath("/settings");
  redirect("/settings?saved=weekly");
}
