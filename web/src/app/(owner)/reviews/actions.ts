"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getViewer, requireBusiness } from "@/lib/data";
import { aiLimitReached } from "@/lib/demo-server";
import { getConnection, GoogleError, listLocations, postReply as postToGoogle, revoke, tokenFor, type GoogleProblem } from "@/lib/google";
import { reviewsVisible } from "@/lib/google-reviews";
import { fitReply, isReviewName, replyLanguage } from "@/lib/google-reviews-rules";
import { translateReply } from "@/lib/reviews-ai";
import { adminClient } from "@/lib/supabase/admin";

export type ReplyProblem = GoogleProblem | "support" | "empty" | "translate" | "hidden";
export type PreviewResult = { ok: true; text: string; lang: string } | { ok: false; problem: ReplyProblem };
export type PostResult = { ok: true; demo: boolean } | { ok: false; problem: ReplyProblem };

/** Only the owner and office reply; Michael in support mode can only look (Google's rules). */
async function canAct() {
  const m = await requireBusiness();
  const { visible, demo } = await reviewsVisible();
  if (!visible) return { ok: false as const, problem: "hidden" as const };
  if (m.role !== "owner" && m.role !== "office") return { ok: false as const, problem: "support" as const };
  return { ok: true as const, business: m.business, demo };
}

/** The owner's words in the reviewer's language, for them to check before posting. */
export async function previewReply(written: string, reviewLang: string): Promise<PreviewResult> {
  const who = await canAct();
  if (!who.ok) return who;
  const text = written.trim().slice(0, 3000);
  if (!text) return { ok: false, problem: "empty" };
  const lang = replyLanguage(reviewLang);
  if (await aiLimitReached(who.business.id)) return { ok: false, problem: "translate" };
  const out = await translateReply(who.business.id, text, lang);
  return out ? { ok: true, text: fitReply(out), lang } : { ok: false, problem: "translate" };
}

/** Posts the reply the owner just saw and approved (one tap per reply). */
export async function postReply(reviewName: string, written: string, posted: string, lang: string): Promise<PostResult> {
  const who = await canAct();
  if (!who.ok) return who;
  const text = fitReply(posted.slice(0, 5000));
  if (!text) return { ok: false, problem: "empty" };
  if (!isReviewName(reviewName)) return { ok: false, problem: "other" };
  if (who.demo) return { ok: true, demo: true };

  const conn = await getConnection(who.business.id);
  if (!conn?.location) return { ok: false, problem: "reconnect" };
  // Only reviews of this business's own location.
  if (!reviewName.startsWith(`${conn.location}/reviews/`)) return { ok: false, problem: "other" };
  try {
    await postToGoogle(conn, reviewName, text);
  } catch (e) {
    console.error("postReply failed", e instanceof Error ? e.message : e);
    return { ok: false, problem: e instanceof GoogleError ? e.problem : "other" };
  }
  const viewer = await getViewer();
  const { error } = await adminClient()!.from("review_replies").insert({
    business_id: who.business.id, review_name: reviewName, written: written.trim().slice(0, 4000) || text,
    posted: text, lang: replyLanguage(lang), sent_by: viewer.id,
  });
  if (error) console.error("review_replies insert failed", error.message);
  // No page refresh here: the box shows "Posted" and the reply moves to "Answered" on the next visit.
  return { ok: true, demo: false };
}

/** Several businesses on one Google account: the owner picks theirs. */
export async function pickLocation(form: FormData) {
  const who = await canAct();
  if (!who.ok) redirect(`/reviews?e=${who.problem}`);
  const name = String(form.get("location") ?? "");
  const conn = await getConnection(who.business.id);
  if (!conn) redirect("/reviews");
  let problem: string = "";
  try {
    const all = await listLocations(await tokenFor(conn));
    const picked = all.find((l) => l.name === name);
    if (!picked) problem = "other";
    else {
      const { error } = await adminClient()!.from("google_connections").update({
        account_name: picked.account, location_name: picked.name, location_title: picked.title, updated_at: new Date().toISOString(),
      }).eq("business_id", who.business.id);
      if (error) problem = "other";
    }
  } catch (e) {
    problem = e instanceof GoogleError ? e.problem : "other";
  }
  revalidatePath("/reviews");
  redirect(problem ? `/reviews?e=${problem}` : "/reviews?ok=connected");
}

/** Removes Cuadrix's access right away (Google's rules: a quick way to stop). */
export async function disconnectGoogle() {
  const who = await canAct();
  if (!who.ok) redirect(`/reviews?e=${who.problem}`);
  const conn = await getConnection(who.business.id);
  if (conn) await revoke(conn.refreshToken);
  const { error } = await adminClient()!.from("google_connections").delete().eq("business_id", who.business.id);
  if (error) console.error("disconnectGoogle failed", error.message);
  revalidatePath("/reviews");
  redirect("/reviews?ok=disconnected");
}
