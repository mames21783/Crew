"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formValues, type FormState } from "@/lib/forms";
import { dollarsToCents, isExpenseCategory } from "@/lib/profit";
import { isIsoDay, todayIso } from "@/lib/schedule";
import { ownReceiptPath, readReceipt, storeReceipt } from "@/lib/receipts";
import type { ScanResult } from "../../(owner)/expenses/actions";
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

/** A crew member snaps a receipt for a job they're on. */
export async function crewScanReceipt(formData: FormData): Promise<ScanResult> {
  const self = await getCrewSelf();
  const file = formData.get("photo");
  if (!self?.member || !(file instanceof File)) return { ok: false };
  const path = await storeReceipt(self.business.id, file);
  if (!path) return { ok: false };
  return { ok: true, path, ...(await readReceipt(self.business.id, file)) };
}

export async function crewSaveExpense(_prev: FormState, formData: FormData): Promise<FormState> {
  const self = await getCrewSelf();
  const db = adminClient();
  const values = formValues(formData);
  const job = await crewJob(String(formData.get("job_id") ?? ""));
  const cents = dollarsToCents(values.amount);
  if (!self?.member || !db || !job) return { error: "errorGeneric", values };
  if (!cents) return { error: "required", fieldErrors: { amount: true }, values };
  const path = String(formData.get("receipt_path") ?? "");
  const { error } = await db.from("expenses").insert({
    business_id: self.business.id, job_id: job.id, crew_member_id: self.member.id, created_by: null,
    vendor: String(values.vendor ?? "").trim().slice(0, 120), category: isExpenseCategory(values.category) ? values.category : "materials",
    amount_cents: cents, spent_on: isIsoDay(values.spent_on ?? "") ? values.spent_on : todayIso(),
    note: String(values.note ?? "").trim().slice(0, 300),
    receipt_path: ownReceiptPath(path, self.business.id) ? path : null,
  });
  if (error) {
    console.error("crewSaveExpense failed", error);
    return { error: "errorGeneric", values };
  }
  redirect(`/dia/${job.id}?recibo=1`);
}
