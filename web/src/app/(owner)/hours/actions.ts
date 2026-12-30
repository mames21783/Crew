"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { nyToIso } from "@/lib/hours";
import { addDays, isIsoDay, mondayOf } from "@/lib/schedule";

async function manager() {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return null;
  return { business, supabase: await createClient() };
}

const done = () => { revalidatePath("/hours"); revalidatePath("/schedule"); };

/** The owner clocks someone in or out (also people without the app). */
export async function managerClock(formData: FormData) {
  const ctx = await manager();
  if (!ctx) return;
  const member = String(formData.get("member") ?? "");
  if (!z.uuid().safeParse(member).success) return;
  const now = new Date().toISOString();
  if (formData.get("action") === "out") {
    const { error } = await ctx.supabase.from("time_entries").update({ clock_out: now })
      .eq("business_id", ctx.business.id).eq("crew_member_id", member).is("clock_out", null);
    if (error) console.error("managerClock out failed", error);
  } else {
    const job = String(formData.get("job") ?? "");
    const { error } = await ctx.supabase.from("time_entries").insert({
      business_id: ctx.business.id, crew_member_id: member, job_id: z.uuid().safeParse(job).success ? job : null, clock_in: now, source: "manager",
    });
    if (error && error.code !== "23505") console.error("managerClock in failed", error);
  }
  done();
}

const shift = z.object({
  member: z.uuid(),
  day: z.string().refine(isIsoDay),
  in: z.string().regex(/^\d{2}:\d{2}$/),
  out: z.string().regex(/^\d{2}:\d{2}$/),
  job: z.union([z.literal(""), z.uuid()]).default(""),
});

/** Adds a past shift by hand (forgot to clock in). An "out" earlier than "in" means past midnight. */
export async function addShift(formData: FormData) {
  const ctx = await manager();
  if (!ctx) return;
  const parsed = shift.safeParse(Object.fromEntries(formData));
  // The same time twice would count as 24 hours; the form asks about it before it gets here.
  if (!parsed.success || parsed.data.in === parsed.data.out) return;
  const { member, day, job } = parsed.data;
  const clockIn = nyToIso(day, parsed.data.in);
  const clockOut = nyToIso(parsed.data.out < parsed.data.in ? addDays(day, 1) : day, parsed.data.out);
  const { error } = await ctx.supabase.from("time_entries").insert({
    business_id: ctx.business.id, crew_member_id: member, job_id: job || null, clock_in: clockIn, clock_out: clockOut, source: "manager",
  });
  done();
  if (error) {
    console.error("addShift failed", error);
    return;
  }
  // Show the week the shift went to: saved on an earlier week, it looked like nothing happened.
  redirect(`/hours?semana=${mondayOf(day)}#shifts`);
}

export async function deleteShift(formData: FormData) {
  const ctx = await manager();
  if (!ctx) return;
  const id = String(formData.get("id") ?? "");
  const { error } = await ctx.supabase.from("time_entries").delete().eq("id", id).eq("business_id", ctx.business.id);
  if (error) console.error("deleteShift failed", error);
  done();
}
