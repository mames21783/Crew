"use server";

import { afterChapter } from "@/lib/tutorial-server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireBusiness } from "@/lib/data";
import { getSubscription } from "@/lib/billing";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { typedNumber } from "@/lib/money";
import { formValues, type FormState } from "@/lib/forms";
import { canInvite, newInviteToken, seatLimit } from "@/lib/crew-rules";

const schema = z.object({
  name: z.string().trim().min(1).max(80),
  phone: z.string().trim().max(40).default(""),
  role: z.enum(["worker", "crew_lead", "office"]).catch("worker"),
  hourly: z.string().trim().max(10).default(""),
  pay_type: z.enum(["hourly", "daily"]).catch("hourly"),
});

async function manager() {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return null;
  return { business, role, supabase: await createClient() };
}

const cents = (text: string, max = 100000) => {
  const n = Math.round(typedNumber(text) * 100);
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0;
};

/** Hourly ($/h, up to $1,000) or daily ($/day, up to $5,000): the columns to save. */
const payColumns = (type: string, amount: string) => type === "daily"
  ? { pay_type: "daily", day_cents: cents(amount, 500000) }
  : { pay_type: "hourly", hourly_cents: cents(amount) };

export async function addCrewMember(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await manager();
  if (!ctx) return { error: "errorGeneric" };
  const values = formValues(formData);
  const parsed = schema.safeParse(values);
  if (!parsed.success) return { error: "required", fieldErrors: { name: true }, values };
  // Only the owner can add office staff (they see the money).
  const role = parsed.data.role === "office" && ctx.role !== "owner" ? "worker" : parsed.data.role;
  const { error } = await ctx.supabase.from("crew_members").insert({
    business_id: ctx.business.id, name: parsed.data.name, phone: parsed.data.phone, role, ...payColumns(parsed.data.pay_type, parsed.data.hourly),
  });
  if (error) {
    console.error("addCrewMember failed", error);
    return { error: "errorGeneric", values };
  }
  revalidatePath("/team");
  if (formData.get("$guia") === "1") redirect(await afterChapter("crew"));
  return { ok: true };
}

export async function updateCrewPay(formData: FormData) {
  const ctx = await manager();
  if (!ctx) return;
  const id = String(formData.get("id") ?? "");
  const { error } = await ctx.supabase.from("crew_members").update(payColumns(String(formData.get("pay_type") ?? "hourly"), String(formData.get("hourly") ?? "")))
    .eq("id", id).eq("business_id", ctx.business.id);
  if (error) console.error("updateCrewPay failed", error);
  revalidatePath("/team");
}

/** How many people have the app or a pending invite, owner included. */
async function seatsUsed(businessId: string) {
  const db = adminClient();
  if (!db) return 1;
  const { count } = await db.from("crew_members").select("id", { count: "exact", head: true })
    .eq("business_id", businessId).eq("active", true).or("user_id.not.is.null,invite_token.not.is.null");
  return 1 + (count ?? 0);
}

/** Makes (or keeps) the invite link for a roster member. Refused when the plan is full. */
export async function inviteCrewMember(formData: FormData) {
  const ctx = await manager();
  if (!ctx) return;
  const id = String(formData.get("id") ?? "");
  const { data: member } = await ctx.supabase.from("crew_members").select("id, invite_token, user_id")
    .eq("id", id).eq("business_id", ctx.business.id).maybeSingle();
  if (!member || member.invite_token || member.user_id) return;
  const sub = await getSubscription(ctx.business.id).catch(() => null);
  if (!canInvite(await seatsUsed(ctx.business.id), seatLimit(sub?.plan, sub?.status))) {
    revalidatePath("/team");
    return;
  }
  const { error } = await ctx.supabase.from("crew_members").update({ invite_token: newInviteToken(), invited_at: new Date().toISOString() })
    .eq("id", id).eq("business_id", ctx.business.id);
  if (error) console.error("inviteCrewMember failed", error);
  revalidatePath("/team");
}

/** Takes someone off the team: they lose the app right away and leave the job lists. */
export async function removeCrewMember(formData: FormData) {
  const ctx = await manager();
  if (!ctx) return;
  const id = String(formData.get("id") ?? "");
  const { data: member } = await ctx.supabase.from("crew_members").select("id, user_id")
    .eq("id", id).eq("business_id", ctx.business.id).maybeSingle();
  if (!member) return;
  if (member.user_id) {
    const db = adminClient();
    // Never the owner's own row.
    await db?.from("business_members").delete().eq("business_id", ctx.business.id).eq("user_id", member.user_id).neq("role", "owner");
  }
  const { error } = await ctx.supabase.from("crew_members").update({ active: false, invite_token: null, user_id: null })
    .eq("id", id).eq("business_id", ctx.business.id);
  if (error) console.error("removeCrewMember failed", error);
  revalidatePath("/team");
}
