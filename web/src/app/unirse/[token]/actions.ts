"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getViewer } from "@/lib/data";
import { adminClient } from "@/lib/supabase/admin";
import { JOIN_COOKIE, isInviteToken } from "@/lib/crew-rules";

/** Joins the team: links the roster row to this login and gives them the crew view. */
export async function acceptInvite(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  if (!isInviteToken(token)) redirect("/home");
  const viewer = await getViewer();
  const db = adminClient();
  if (!db) redirect(`/unirse/${token}?error=1`);
  const { data: member } = await db.from("crew_members").select("id, business_id, role, user_id, active")
    .eq("invite_token", token).maybeSingle();
  if (!member || !member.active) redirect(`/unirse/${token}`);
  // A login can belong to one business. Someone who already has one keeps it.
  const { data: existing } = await db.from("business_members").select("business_id").eq("user_id", viewer.id).limit(1).maybeSingle();
  if (existing && existing.business_id !== member.business_id) redirect(`/unirse/${token}?error=other`);
  if (!existing) {
    const { error } = await db.from("business_members").insert({ business_id: member.business_id, user_id: viewer.id, role: member.role });
    if (error) {
      console.error("acceptInvite membership failed", error);
      redirect(`/unirse/${token}?error=1`);
    }
  }
  const { error } = await db.from("crew_members").update({ user_id: viewer.id, invite_token: null, joined_at: new Date().toISOString() }).eq("id", member.id);
  if (error) console.error("acceptInvite roster failed", error);
  (await cookies()).delete(JOIN_COOKIE);
  redirect(member.role === "office" ? "/home" : "/dia");
}

/** Remembers the invite while they sign in, so they come back here after. */
export async function signInToJoin(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  if (isInviteToken(token)) {
    (await cookies()).set(JOIN_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 7 * 24 * 3600, path: "/" });
  }
  redirect("/login");
}
