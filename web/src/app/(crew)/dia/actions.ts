"use server";

import { revalidatePath } from "next/cache";
import { crewJob, getCrewSelf } from "@/lib/jobs";
import { adminClient } from "@/lib/supabase/admin";

/** "Empecé" and "Terminé" from the crew. Only for a job they are on (crewJob reads with their access rules). */
export async function crewSetStatus(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (status !== "started" && status !== "done") return;
  const job = await crewJob(id);
  const db = adminClient();
  if (!job || !db || job.status === "canceled") return;
  const now = new Date().toISOString();
  const stamp = status === "started" ? { status, started_at: job.started_at ?? now } : { status, finished_at: now, started_at: job.started_at ?? now };
  const { error } = await db.from("jobs").update(stamp).eq("id", job.id).eq("business_id", job.business_id);
  if (error) console.error("crewSetStatus failed", error);
  revalidatePath(`/dia/${id}`);
  revalidatePath("/dia");
}

const num = (v: FormDataEntryValue | null, min: number, max: number) => {
  const n = Number(v);
  return v !== null && v !== "" && Number.isFinite(n) && n >= min && n <= max ? n : null;
};

/** Clock in or out from the crew's own phone, with the phone's location if they allowed it. */
export async function crewClock(formData: FormData): Promise<{ ok: boolean }> {
  const self = await getCrewSelf();
  const db = adminClient();
  if (!self?.member || !db) return { ok: false };
  const lat = num(formData.get("lat"), -90, 90);
  const lng = num(formData.get("lng"), -180, 180);
  const accuracy = num(formData.get("accuracy"), 0, 100000);
  const now = new Date().toISOString();
  const { data: open } = await db.from("time_entries").select("id").eq("crew_member_id", self.member.id).is("clock_out", null).maybeSingle();
  if (formData.get("action") === "out") {
    if (!open) return { ok: true };
    const { error } = await db.from("time_entries").update({ clock_out: now, out_lat: lat, out_lng: lng, out_accuracy: accuracy }).eq("id", open.id);
    if (error) console.error("crewClock out failed", error);
    revalidatePath("/dia");
    return { ok: !error };
  }
  if (open) return { ok: true };
  // Only a job they're on (read with their own access rules).
  const jobId = String(formData.get("job") ?? "");
  const job = jobId ? await crewJob(jobId) : null;
  const { error } = await db.from("time_entries").insert({
    business_id: self.business.id, crew_member_id: self.member.id, job_id: job?.id ?? null,
    clock_in: now, in_lat: lat, in_lng: lng, in_accuracy: accuracy, source: "self",
  });
  if (error) console.error("crewClock in failed", error);
  revalidatePath("/dia");
  return { ok: !error };
}
