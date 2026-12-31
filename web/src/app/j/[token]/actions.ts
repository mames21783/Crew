"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { translateChat } from "@/lib/chat-translate";
import { siteOrigin } from "@/lib/origin";
import { alertOwner } from "@/lib/owner-alert";
import { readRequest, type RequestProblem } from "@/lib/reschedule";
import { spendCeilingReached } from "@/lib/safety";
import { startPassed } from "@/lib/schedule";
import { adminClient } from "@/lib/supabase/admin";
import { getPublicJob } from "./data";

export type RescheduleState = { error?: RequestProblem | "tryAgain" };

/** The customer asks for another day. Only a request: the job stays where it is until the owner moves it. */
export async function askToReschedule(_prev: RescheduleState, form: FormData): Promise<RescheduleState> {
  const token = String(form.get("token") ?? "");
  const request = readRequest(form.get("day"), form.get("note"));
  if ("error" in request) return { error: request.error };
  const db = adminClient();
  const job = await getPublicJob(token).catch(() => null);
  if (!db || !job) return { error: "tryAgain" };
  // Started, canceled or already gone by: the page explains it.
  if (job.status === "scheduled" && !startPassed(job)) {
    // Only the first request of a day counts, so tapping twice alerts the owner once.
    const { data: saved, error } = await db.from("jobs")
      .update({ resched_at: new Date().toISOString(), resched_day: request.day, resched_note: request.note, resched_note_tr: "", resched_note_lang: "" })
      .eq("id", job.id).eq("status", "scheduled").eq("day", job.day).is("resched_at", null).select("resched_at").maybeSingle();
    if (error) {
      console.error("askToReschedule failed", error.message);
      return { error: "tryAgain" };
    }
    if (saved) {
      const origin = await siteOrigin();
      after(async () => {
        await Promise.all([
          alertOwner(db, job.businessId, { kind: "rescheduleAsked", customer: job.customer.name, url: `/schedule/${job.id}` }, origin),
          translateNote(job.id, job.businessId, request.note, saved.resched_at as string).catch((e) => console.error("reschedule note not translated", e)),
        ]);
      });
    }
  }
  revalidatePath(`/j/${token}`);
  return {};
}

/** Their words in the language the owner uses the app in. Without it, the owner sees the original. */
async function translateNote(jobId: string, businessId: string, note: string, askedAt: string) {
  const db = adminClient();
  if (!db || !note || (await spendCeilingReached(businessId))) return;
  const { data: business } = await db.from("businesses").select("owner_language, app_lang").eq("id", businessId).maybeSingle();
  if (!business) return;
  const lang = (business.app_lang || business.owner_language) === "en" ? "en" : "es";
  const tr = await translateChat(businessId, note, lang, false);
  if (tr?.text) await db.from("jobs").update({ resched_note_tr: tr.text.slice(0, 2000), resched_note_lang: lang }).eq("id", jobId).eq("resched_at", askedAt);
}
