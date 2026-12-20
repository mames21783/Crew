"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/data";
import { isDemoViewer } from "@/lib/demo-server";
import { createClient } from "@/lib/supabase/server";
import { phoneDigits } from "@/lib/referral-rules";

const text = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max);

/** An owner refers a friend. It lands in Cuadrix HQ -> Referrals. */
export async function referFriend(form: FormData) {
  const { business, role } = await requireBusiness();
  if (role === "support") redirect("/referrals");
  if (await isDemoViewer()) redirect("/referrals?sent=demo");
  const friend = {
    friend_name: text(form, "friend_name", 120),
    friend_business: text(form, "friend_business", 120),
    friend_phone: text(form, "friend_phone", 40),
    friend_email: text(form, "friend_email", 200),
    friend_trade: text(form, "friend_trade", 60),
    note: text(form, "note", 1000),
  };
  if (!friend.friend_name || (!friend.friend_phone && !friend.friend_email)) redirect("/referrals?sent=missing");

  const supabase = await createClient();
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count } = await supabase
    .from("referrals")
    .select("id", { count: "exact", head: true })
    .eq("referrer_business_id", business.id)
    .gte("created_at", since);
  if ((count ?? 0) >= 25) redirect("/referrals?sent=too-many");

  // Already referred (or "Send" tapped twice): keep the one that's there.
  const digits = phoneDigits(friend.friend_phone);
  const email = friend.friend_email.toLowerCase();
  const matches = [digits.length >= 7 ? `friend_phone_digits.eq.${digits}` : "", email ? `friend_email_lower.eq."${email.replace(/["\\]/g, "")}"` : ""].filter(Boolean);
  if (matches.length) {
    const { data: same } = await supabase
      .from("referrals")
      .select("id")
      .eq("referrer_business_id", business.id)
      .neq("status", "closed")
      .or(matches.join(","))
      .limit(1);
    if (same?.length) redirect("/referrals?sent=already");
  }

  const { error } = await supabase.from("referrals").insert({ referrer_business_id: business.id, ...friend });
  // The database refuses a second open referral for the same friend (0036).
  if (error?.code === "23505") redirect("/referrals?sent=already");
  if (error) {
    console.error("referFriend failed", error.message);
    redirect("/referrals?sent=error");
  }
  revalidatePath("/referrals");
  redirect("/referrals?sent=1");
}
