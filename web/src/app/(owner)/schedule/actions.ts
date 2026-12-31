"use server";

import { redirect } from "next/navigation";
import { afterChapter } from "@/lib/tutorial-server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getEstimate, invoicesForEstimate, requireBusiness } from "@/lib/data";
import { paidToSchedule } from "@/lib/estimate-steps";
import { createClient } from "@/lib/supabase/server";
import { loadJobMail, tellCustomerByEmail } from "@/lib/job-email";
import { newsKey } from "@/lib/job-email-rules";
import { notesWithoutAddress } from "@/lib/address";
import { typedNumber } from "@/lib/money";
import { formValues, type FormState } from "@/lib/forms";
import { isIsoDay } from "@/lib/schedule";

const schema = z.object({
  title: z.string().trim().min(1).max(160),
  customer_id: z.union([z.literal(""), z.uuid()]).default(""),
  estimate_id: z.union([z.literal(""), z.uuid()]).default(""),
  address: z.string().trim().max(300).default(""),
  day: z.string().refine(isIsoDay),
  start_time: z.union([z.literal(""), z.string().regex(/^\d{2}:\d{2}$/)]).default(""),
  days: z.coerce.number().int().min(1).max(60).catch(1),
  notes: z.string().trim().max(2000).default(""),
  // A price that can't be read is asked for again, never saved as $0.
  quoted: z.string().trim().max(20).default("").refine((v) => typedNumber(v) >= 0),
});

function check(formData: FormData) {
  const values = formValues(formData);
  const parsed = schema.safeParse(values);
  if (parsed.success) return { values, data: parsed.data, crew: formData.getAll("crew").map(String) } as const;
  const fieldErrors: Record<string, boolean> = {};
  parsed.error.issues.forEach((i) => (fieldErrors[String(i.path[0])] = true));
  return { values, state: { fieldErrors, error: "required", values } as FormState } as const;
}

function row(data: z.infer<typeof schema>) {
  const quoted = Math.round(typedNumber(data.quoted) * 100);
  return {
    title: data.title,
    customer_id: data.customer_id || null,
    estimate_id: data.estimate_id || null,
    address: data.address,
    day: data.day,
    start_time: data.start_time || null,
    days: data.days,
    notes: notesWithoutAddress(data.notes, data.address),
    quoted_cents: Number.isFinite(quoted) && quoted > 0 ? quoted : 0,
  };
}

async function manager() {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return null;
  return { business, supabase: await createClient() };
}

async function setCrew(supabase: Awaited<ReturnType<typeof createClient>>, businessId: string, jobId: string, crew: string[]) {
  await supabase.from("job_crew").delete().eq("job_id", jobId);
  const ids = [...new Set(crew)].filter((id) => z.uuid().safeParse(id).success);
  if (!ids.length) return null;
  const { error } = await supabase.from("job_crew").insert(ids.map((crew_member_id) => ({ job_id: jobId, crew_member_id, business_id: businessId })));
  return error;
}

export async function createJob(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await manager();
  if (!ctx) return { error: "errorGeneric" };
  const result = check(formData);
  if (!result.data) return result.state;
  // A job from an estimate waits for its payment, also if the form was left open.
  const estimateId = result.data.estimate_id;
  if (estimateId) {
    const [estimate, invoices] = await Promise.all([getEstimate(estimateId), invoicesForEstimate(estimateId)]);
    if (!estimate || !paidToSchedule(estimate.total_cents, invoices.list)) redirect(`/estimates/${estimateId}`);
  }
  const { data, error } = await ctx.supabase.from("jobs")
    .insert({ ...row(result.data), business_id: ctx.business.id }).select("id").single();
  if (error || !data) {
    console.error("createJob failed", error);
    return { error: "errorGeneric", values: result.values };
  }
  const crewError = await setCrew(ctx.supabase, ctx.business.id, data.id, result.crew);
  if (crewError) console.error("createJob crew failed", crewError);
  // The customer hears the day and time by email, in their language.
  await tellCustomerByEmail(await loadJobMail(data.id, ctx.business.id));
  revalidatePath("/schedule");
  revalidatePath("/home");
  if (formData.get("$guia") === "1") redirect(await afterChapter("schedule"));
  redirect(`/schedule/${data.id}?nuevo=1`);
}

export async function updateJob(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await manager();
  if (!ctx) return { error: "errorGeneric" };
  const id = String(formData.get("$id") ?? "");
  const result = check(formData);
  if (!result.data) return result.state;
  const before = await loadJobMail(id, ctx.business.id);
  const { error } = await ctx.supabase.from("jobs").update(row(result.data)).eq("id", id).eq("business_id", ctx.business.id);
  if (error) {
    console.error("updateJob failed", error);
    return { error: "errorGeneric", values: result.values };
  }
  const crewError = await setCrew(ctx.supabase, ctx.business.id, id, result.crew);
  if (crewError) console.error("updateJob crew failed", crewError);
  // Only a new day, time or customer is news; changing the notes or the crew emails nobody.
  const after = before && (await loadJobMail(id, ctx.business.id));
  if (before && after && newsKey(before) !== newsKey(after)) await tellCustomerByEmail(after);
  revalidatePath("/schedule");
  redirect(`/schedule/${id}`);
}

const STATUS_STAMP: Record<string, Record<string, string | null>> = {
  scheduled: { started_at: null, finished_at: null },
  started: { finished_at: null },
  done: {},
  canceled: {},
};

export async function setJobStatus(formData: FormData) {
  const ctx = await manager();
  if (!ctx) return;
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!(status in STATUS_STAMP)) return;
  const now = new Date().toISOString();
  const stamp = { ...STATUS_STAMP[status] };
  if (status === "started") stamp.started_at = now;
  if (status === "done") stamp.finished_at = now;
  const before = await loadJobMail(id, ctx.business.id);
  const { error } = await ctx.supabase.from("jobs").update({ status, ...stamp }).eq("id", id).eq("business_id", ctx.business.id);
  if (error) console.error("setJobStatus failed", error);
  // Canceled, or back on after being canceled. Starting and finishing are not news.
  else if (before && (status === "canceled" || before.status === "canceled")) await tellCustomerByEmail({ ...before, status });
  revalidatePath(`/schedule/${id}`);
  revalidatePath("/schedule");
  revalidatePath("/home");
}

export async function deleteJob(formData: FormData) {
  const ctx = await manager();
  if (!ctx) return;
  const id = String(formData.get("id") ?? "");
  const gone = await loadJobMail(id, ctx.business.id);
  const { error } = await ctx.supabase.from("jobs").delete().eq("id", id).eq("business_id", ctx.business.id);
  if (error) console.error("deleteJob failed", error);
  else await tellCustomerByEmail(gone, { deleted: true });
  revalidatePath("/schedule");
  redirect("/schedule");
}

/** "Email the confirmation" (scheduled before the customer had an email, or it failed) and "Email it again" (same news, once more). */
export async function emailJobToCustomer(formData: FormData) {
  const ctx = await manager();
  if (!ctx) return;
  const id = String(formData.get("id") ?? "");
  if (!z.uuid().safeParse(id).success) return;
  const sent = await tellCustomerByEmail(await loadJobMail(id, ctx.business.id), { again: formData.get("again") === "1" });
  revalidatePath(`/schedule/${id}`);
  redirect(`/schedule/${id}?correo=${sent ? "1" : "0"}#tell-customer`);
}

/** "Keep this day": the owner and the customer talked and the job stays where it is. */
export async function keepJobDay(formData: FormData) {
  const ctx = await manager();
  if (!ctx) return;
  const id = String(formData.get("id") ?? "");
  const { error } = await ctx.supabase.from("jobs")
    .update({ resched_at: null, resched_day: null, resched_note: "", resched_note_tr: "", resched_note_lang: "" })
    .eq("id", id).eq("business_id", ctx.business.id);
  if (error) console.error("keepJobDay failed", error);
  revalidatePath(`/schedule/${id}`);
  revalidatePath("/schedule");
  revalidatePath("/home");
}
