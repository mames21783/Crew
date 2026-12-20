"use server";

import { revalidatePath } from "next/cache";
import { crewJob } from "@/lib/jobs";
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
