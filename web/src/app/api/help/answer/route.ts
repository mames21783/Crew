import { after, NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { getMembership, getPaymentSetup } from "@/lib/data";
import { isDemoEmail } from "@/lib/demo";
import { aiLimitReached } from "@/lib/demo-server";
import { answerHelp, helpInEnglish } from "@/lib/help-answer";
import {
  DEMO_HELP_DAILY_LIMIT, HELP_DAILY_LIMIT, HELP_MEMORY, MAX_ASKS, MAX_QUESTION, isTalkId, mustBeAPerson, type HandoffReason, type HelpResult,
} from "@/lib/help-rules";
import { safePath } from "@/lib/problem-rules";

export const maxDuration = 60;

async function asker() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;
  return { userId, demo: isDemoEmail((data.claims.email as string | undefined) || "") };
}

/**
 * One question for Lupe. Answers { outcome: "answer", answer, href } or
 * { outcome: "ask", answer } when something seems broken and Lupe needs to know more, or
 * { outcome: "person", bug }: then the app sends the request to Cuadrix by itself,
 * so a limit or a failure here is never a dead end for the owner.
 */
export async function POST(request: NextRequest) {
  const who = await asker();
  if (!who) return new NextResponse(null, { status: 401 });
  const reply = (result: HelpResult) => NextResponse.json(result.outcome !== "person" ? result : { outcome: "person", bug: result.reason === "bug" });
  const toPerson = (reason: HandoffReason) => reply({ outcome: "person", reason });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  const talkId = body?.talk;
  if (!question || !isTalkId(talkId)) return new NextResponse(null, { status: 400 });
  const lang = body?.lang === "en" ? "en" : "es";

  const membership = await getMembership().catch(() => null);
  const db = adminClient();
  if (!db || !membership || (membership.role !== "owner" && membership.role !== "office") || question.length > MAX_QUESTION) return toPerson("not_sure");
  const businessId = membership.business.id;

  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const [{ count, error: countError }, { data: before }] = await Promise.all([
    db.from("help_answers").select("id", { count: "exact", head: true }).eq("asked_by", who.userId).gte("created_at", dayAgo),
    db.from("help_answers").select("question, answer, status").eq("talk_id", talkId).eq("asked_by", who.userId).eq("business_id", businessId)
      .neq("answer", "").order("created_at", { ascending: false }).limit(HELP_MEMORY),
  ]);
  // Before 0058 has run there is nowhere to keep the answer, so a person gets it.
  if (countError) {
    console.error("help_answers not ready", countError.message);
    return toPerson("not_sure");
  }
  if ((count ?? 0) >= (who.demo ? DEMO_HELP_DAILY_LIMIT : HELP_DAILY_LIMIT)) return toPerson("not_sure");

  const page = safePath(body?.path);
  const certain = mustBeAPerson(question);
  let result: HelpResult = { outcome: "person", reason: certain ?? "not_sure" };
  let costMicros = 0;
  if (!certain && !(await aiLimitReached(businessId))) {
    const setup = await getPaymentSetup().catch(() => undefined);
    const earlier = ((before ?? []) as { question: string; answer: string; status: string }[]).reverse();
    ({ result, costMicros } = await answerHelp(businessId, {
      question, lang, page: page.split("?")[0], role: membership.role, hasPhoto: body?.photo === true,
      payments: setup === undefined ? null : Boolean(setup?.charges_enabled),
      asksLeft: MAX_ASKS - earlier.filter((e) => e.status === "asked").length, earlier,
    }));
  }

  const answer = result.outcome !== "person" ? result.answer : "";
  const { data: saved, error } = await db.from("help_answers").insert({
    talk_id: talkId, business_id: businessId, asked_by: who.userId, is_demo: who.demo, question, answer,
    reason: result.outcome === "person" ? result.reason : result.outcome === "ask" ? "bug" : "", status: result.outcome === "person" ? "person" : result.outcome === "ask" ? "asked" : "answered",
    page_path: page, app_lang: lang, cost_micros: costMicros,
  }).select("id").single();
  if (error) console.error("help answer not saved", error.message);
  // A request that goes to a person gets its own English summary (api/report).
  if (saved && answer && !who.demo) {
    after(async () => {
      const english = await helpInEnglish(businessId, { question, answer });
      if (english) await db.from("help_answers").update({ question_en: english.question.slice(0, 4000), answer_en: english.answer.slice(0, 4000) }).eq("id", saved.id);
    });
  }
  return reply(result);
}

/** "That solved it": the talk is closed, and nothing is sent to anyone. */
export async function PATCH(request: NextRequest) {
  const who = await asker();
  if (!who) return new NextResponse(null, { status: 401 });
  const body = (await request.json().catch(() => null)) as { talk?: unknown } | null;
  const db = adminClient();
  if (!db || !isTalkId(body?.talk)) return new NextResponse(null, { status: 400 });
  const { error } = await db.from("help_answers").update({ status: "solved" })
    .eq("talk_id", body.talk).eq("asked_by", who.userId).eq("status", "answered");
  if (error) console.error("help answer not marked solved", error.message);
  return NextResponse.json({ ok: !error });
}
