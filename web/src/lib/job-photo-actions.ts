"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getMembership, getViewer } from "@/lib/data";
import { crewJob, getJob } from "@/lib/jobs";
import { adminClient } from "@/lib/supabase/admin";
import { LOGO_TYPES, sniffImage } from "@/lib/branding";
import { PHOTO_BUCKET, PHOTO_MAX_BYTES } from "@/lib/estimate-photos";
import { JOB_PHOTO_LIMIT } from "@/lib/job-photos";

export type JobPhotoResult = { ok: true } | { ok: false; error: "invalid" | "full" | "not-ready" | "failed" };

/**
 * The job, when this person may add photos to it: the owner or office for any job
 * of theirs, the crew for a job they're on. Never Cuadrix admin mode.
 */
async function allowedJob(jobId: string) {
  const membership = await getMembership();
  if (!membership) return null;
  if (membership.role === "owner" || membership.role === "office") {
    const job = await getJob(jobId);
    return job ? { job, manager: true } : null;
  }
  if (membership.role === "crew_lead" || membership.role === "worker") {
    const job = await crewJob(jobId);
    return job ? { job, manager: false } : null;
  }
  return null;
}

function refresh(jobId: string) {
  revalidatePath(`/schedule/${jobId}`);
  revalidatePath(`/dia/${jobId}`);
}

/** Saves one before or after photo (already shrunk on the phone). */
export async function addJobPhoto(formData: FormData): Promise<JobPhotoResult> {
  const jobId = z.uuid().safeParse(formData.get("job_id"));
  const kind = z.enum(["before", "after"]).safeParse(formData.get("kind"));
  const file = formData.get("photo");
  if (!jobId.success || !kind.success || !(file instanceof File) || file.size === 0 || file.size > PHOTO_MAX_BYTES) return { ok: false, error: "invalid" };
  const allowed = await allowedJob(jobId.data);
  const db = adminClient();
  if (!allowed || !db) return { ok: false, error: "failed" };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) return { ok: false, error: "invalid" };

  const { count, error: countError } = await db.from("job_photos").select("id", { count: "exact", head: true }).eq("job_id", allowed.job.id);
  if (countError) return { ok: false, error: countError.code === "42P01" || countError.code === "PGRST205" ? "not-ready" : "failed" };
  if ((count ?? 0) >= JOB_PHOTO_LIMIT) return { ok: false, error: "full" };

  const businessId = allowed.job.business_id;
  const path = `${businessId}/${randomBytes(16).toString("hex")}.${LOGO_TYPES[type]}`;
  const { error: uploadError } = await db.storage.from(PHOTO_BUCKET).upload(path, bytes, { contentType: type, cacheControl: "31536000", upsert: false });
  if (uploadError) {
    console.error("addJobPhoto upload failed", uploadError);
    return { ok: false, error: /bucket not found/i.test(uploadError.message) ? "not-ready" : "failed" };
  }
  const viewer = await getViewer();
  const { error } = await db.from("job_photos").insert({ business_id: businessId, job_id: allowed.job.id, kind: kind.data, path, created_by: viewer.id });
  if (error) {
    console.error("addJobPhoto save failed", error);
    await db.storage.from(PHOTO_BUCKET).remove([path]);
    return { ok: false, error: "failed" };
  }
  refresh(allowed.job.id);
  return { ok: true };
}

/** Show or hide a photo on the customer's invoice (owner and office), or delete it (them, or whoever took it). */
export async function changeJobPhoto(formData: FormData): Promise<JobPhotoResult> {
  const id = z.uuid().safeParse(formData.get("id"));
  const db = adminClient();
  if (!id.success || !db) return { ok: false, error: "invalid" };
  const { data: photo } = await db.from("job_photos").select("id, job_id, path, created_by").eq("id", id.data).maybeSingle();
  if (!photo) return { ok: false, error: "failed" };
  const allowed = await allowedJob(photo.job_id as string);
  if (!allowed) return { ok: false, error: "failed" };
  const viewer = await getViewer();
  if (formData.get("delete") === "1") {
    if (!allowed.manager && photo.created_by !== viewer.id) return { ok: false, error: "failed" };
    await db.from("job_photos").delete().eq("id", photo.id);
    await db.storage.from(PHOTO_BUCKET).remove([photo.path as string]);
  } else {
    if (!allowed.manager) return { ok: false, error: "failed" };
    await db.from("job_photos").update({ show_customer: formData.get("show_customer") === "1" }).eq("id", photo.id);
  }
  refresh(allowed.job.id);
  return { ok: true };
}
