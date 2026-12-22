"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { LOGO_TYPES, sniffImage } from "@/lib/branding";
import { PHOTO_BUCKET, PHOTO_LIMIT, PHOTO_MAX_BYTES } from "@/lib/estimate-photos";

export type PhotoResult = { ok: true } | { ok: false; error: "invalid" | "full" | "not-ready" | "failed" };

const caption = z.string().trim().max(200).catch("");

/** Owners and office helpers only. Cuadrix admin mode can't add or change photos of customers' homes. */
async function manager() {
  const { business, role } = await requireBusiness();
  return role === "owner" || role === "office" ? business : null;
}

function refresh(estimateId: string) {
  revalidatePath(`/estimates/${estimateId}`);
  revalidatePath("/customers", "layout");
}

/** Saves one photo (already shrunk on the phone) on an estimate. */
export async function addEstimatePhoto(formData: FormData): Promise<PhotoResult> {
  const business = await manager();
  if (!business) return { ok: false, error: "failed" };
  const estimateId = z.uuid().safeParse(formData.get("estimate_id"));
  const file = formData.get("photo");
  if (!estimateId.success || !(file instanceof File) || file.size === 0 || file.size > PHOTO_MAX_BYTES) {
    return { ok: false, error: "invalid" };
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) return { ok: false, error: "invalid" };

  const supabase = await createClient();
  const { count, error: countError } = await supabase
    .from("estimate_photos").select("id", { count: "exact", head: true }).eq("estimate_id", estimateId.data);
  if (countError) {
    console.error("addEstimatePhoto count failed", countError);
    return { ok: false, error: countError.code === "42P01" || countError.code === "PGRST205" ? "not-ready" : "failed" };
  }
  if ((count ?? 0) >= PHOTO_LIMIT) return { ok: false, error: "full" };

  const path = `${business.id}/${randomBytes(16).toString("hex")}.${LOGO_TYPES[type]}`;
  const { error: uploadError } = await supabase.storage.from(PHOTO_BUCKET).upload(path, bytes, {
    contentType: type, cacheControl: "31536000", upsert: false,
  });
  if (uploadError) {
    console.error("addEstimatePhoto upload failed", uploadError);
    return { ok: false, error: /bucket not found/i.test(uploadError.message) ? "not-ready" : "failed" };
  }
  const { error } = await supabase.from("estimate_photos").insert({
    business_id: business.id, estimate_id: estimateId.data, path, caption: caption.parse(formData.get("caption") ?? ""),
  });
  if (error) {
    console.error("addEstimatePhoto save failed", error);
    await supabase.storage.from(PHOTO_BUCKET).remove([path]);
    return { ok: false, error: "failed" };
  }
  refresh(estimateId.data);
  return { ok: true };
}

/** Changes a photo's note (like a measurement) or whether the customer sees it. */
export async function updateEstimatePhoto(formData: FormData): Promise<PhotoResult> {
  const business = await manager();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!business || !id.success) return { ok: false, error: "failed" };
  const changes: { caption?: string; show_customer?: boolean } = {};
  if (formData.has("caption")) changes.caption = caption.parse(formData.get("caption"));
  if (formData.has("show_customer")) changes.show_customer = formData.get("show_customer") === "1";
  const supabase = await createClient();
  const { data, error } = await supabase.from("estimate_photos").update(changes)
    .eq("id", id.data).eq("business_id", business.id).select("estimate_id").maybeSingle();
  if (error || !data) {
    if (error) console.error("updateEstimatePhoto failed", error);
    return { ok: false, error: "failed" };
  }
  refresh((data as { estimate_id: string }).estimate_id);
  return { ok: true };
}

export async function deleteEstimatePhoto(formData: FormData): Promise<PhotoResult> {
  const business = await manager();
  const id = z.uuid().safeParse(formData.get("id"));
  if (!business || !id.success) return { ok: false, error: "failed" };
  const supabase = await createClient();
  const { data, error } = await supabase.from("estimate_photos").delete()
    .eq("id", id.data).eq("business_id", business.id).select("estimate_id, path").maybeSingle();
  if (error || !data) {
    if (error) console.error("deleteEstimatePhoto failed", error);
    return { ok: false, error: "failed" };
  }
  const row = data as { estimate_id: string; path: string };
  await supabase.storage.from(PHOTO_BUCKET).remove([row.path]);
  refresh(row.estimate_id);
  return { ok: true };
}
