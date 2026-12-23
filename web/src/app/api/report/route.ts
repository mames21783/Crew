import { after, NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { getMembership } from "@/lib/data";
import { isDemoEmail } from "@/lib/demo";
import { siteOrigin } from "@/lib/origin";
import { sendWhatsApp } from "@/lib/whatsapp";
import { templateValue } from "@/lib/whatsapp-rules";
import { founderWhatsapp } from "@/lib/health";
import { sendEmail } from "@/lib/email";
import { summarizeHelp } from "@/lib/help-summary";
import { tellClaude } from "@/lib/claude-line";
import { isTalkId, talkText, type HelpTurn } from "@/lib/help-rules";
import { brand } from "@/config/brand";
import {
  DEMO_PROBLEM_DAILY_LIMIT, MAX_PROBLEM_IMAGE_BYTES, PROBLEM_DAILY_LIMIT,
  describeDevice, field, helpEmail, helpKind, imageExtension, safePath, whoReported,
} from "@/lib/problem-rules";

export const maxDuration = 60;

const BUCKET = "problem-reports";

type Problem = "notAllowed" | "notReady" | "tooMany" | "empty" | "other";
const fail = (problem: Problem, status: number) => NextResponse.json({ ok: false, problem }, { status });

/**
 * The Help button: their words, a screenshot, the page, the device and the time,
 * from anyone signed in. Lands in Cuadrix HQ -> Help requests. After they see
 * "Sent", it gets a short English summary and goes to Michael by WhatsApp and email,
 * and to Claude, which starts looking for the cause (lib/claude-line.ts).
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return fail("notAllowed", 401);
  const email = (claims.claims.email as string | undefined) || "";
  const demo = isDemoEmail(email);
  const membership = await getMembership().catch(() => null);

  const db = adminClient();
  if (!db) return fail("notReady", 503);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("other", 400);
  }

  // Browsers send line breaks in a form as \r\n.
  const note = String(form.get("note") ?? "").replace(/\r\n?/g, "\n").trim().slice(0, 4000);
  const screenshot = form.get("screenshot");
  const photo = form.get("photo");
  const hasImage = (f: FormDataEntryValue | null): f is File => f instanceof File && f.size > 0;
  if (!note && !hasImage(screenshot) && !hasImage(photo)) return fail("empty", 400);

  // A day's limit per person.
  const dayAgo = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count, error: countError } = await db.from("problem_reports").select("id", { count: "exact", head: true })
    .eq("reported_by", userId).gte("created_at", dayAgo);
  if (countError) {
    console.error("problem_reports not ready", countError.message);
    return fail("notReady", 503);
  }
  if ((count ?? 0) >= (demo ? DEMO_PROBLEM_DAILY_LIMIT : PROBLEM_DAILY_LIMIT)) return fail("tooMany", 429);

  const id = randomUUID();
  const folder = membership?.business.id ?? "no-business";
  const upload = async (file: FormDataEntryValue | null, name: string): Promise<string> => {
    if (!hasImage(file)) return "";
    const ext = imageExtension(file.type);
    if (!ext || file.size > MAX_PROBLEM_IMAGE_BYTES) return "";
    const path = `${folder}/${id}-${name}.${ext}`;
    const { error } = await db.storage.from(BUCKET).upload(path, await file.arrayBuffer(), { contentType: file.type, upsert: false });
    if (error) {
      console.error("problem screenshot upload failed", error.message);
      return "";
    }
    return path;
  };
  const [screenshotPath, photoPath] = await Promise.all([upload(screenshot, "screen"), upload(photo, "photo")]);

  const business = membership?.business;
  const role = membership?.role ?? "";
  // The founder in support mode reports as himself, not as the owner.
  const reporter = role === "support" ? "Cuadrix (support mode)" : field(business?.owner_name && role === "owner" ? business.owner_name : email || claims.claims.phone, 200);
  const userAgent = field(request.headers.get("user-agent"), 500);
  const screen = field(form.get("screen"), 60);
  const row = {
    id,
    business_id: business?.id ?? null,
    business_name: field(business?.name, 200),
    reported_by: userId,
    reporter,
    role,
    is_demo: demo,
    note,
    page_path: safePath(form.get("path")),
    page_title: field(form.get("title"), 200),
    user_agent: userAgent,
    device: field([describeDevice(userAgent), screen].filter(Boolean).join(" · "), 200),
    app_lang: field(form.get("lang"), 5),
    local_time: field(form.get("localTime"), 80),
    errors: String(form.get("errors") ?? "").slice(0, 4000),
    screenshot_path: screenshotPath,
    photo_path: photoPath,
  };
  const { error } = await db.from("problem_reports").insert(row);
  if (error) {
    console.error("problem report insert failed", error.message);
    return fail("other", 500);
  }

  const origin = await siteOrigin();
  const to = founderWhatsapp;
  const picked = helpKind(form.get("kind"));
  const talkId = form.get("talk");
  after(async () => {
    // What Lupe said first, from our own records, never from the browser.
    let turns: HelpTurn[] = [];
    if (isTalkId(talkId)) {
      const { data } = await db.from("help_answers").select("question, answer, reason").eq("talk_id", talkId).eq("asked_by", userId).order("created_at").limit(20);
      turns = (data ?? []) as HelpTurn[];
      // They asked for a person after reading an answer.
      await db.from("help_answers").update({ status: "person" }).eq("talk_id", talkId).eq("asked_by", userId).eq("status", "answered");
    }
    const answered = turns.some((v) => v.answer);
    const helperTalk = answered ? talkText(turns) : "";
    if (helperTalk) {
      const { error: talkError } = await db.from("problem_reports").update({ helper_talk: helperTalk }).eq("id", id);
      if (talkError) console.error("lupe's answers not saved with the request", talkError.message);
    }
    const made = await summarizeHelp(row.business_id, { note, page: [row.page_path, row.page_title].filter(Boolean).join(" · ") });
    const summary = made?.summary ?? "";
    const kind = picked || made?.kind || "";
    // Saved apart from the request itself, so a request is never lost to a summary that failed.
    if (summary || kind) {
      const { error: summaryError } = await db.from("problem_reports").update({ summary, kind }).eq("id", id);
      if (summaryError) console.error("help summary not saved", summaryError.message);
    }

    // Tell Michael. Not for demo visitors or Michael himself in support mode.
    if (demo || role === "support") return;
    const link = `${origin}/founder/problems`;
    const email = sendEmail({
      to: brand.contactEmail, fromName: "Help",
      ...helpEmail({
        id, summary, kind, note, who: whoReported(reporter, row.business_name), role, page: row.page_path, pageTitle: row.page_title,
        device: row.device, userAgent, appLang: row.app_lang, localTime: row.local_time, errors: row.errors, hasPicture: Boolean(screenshotPath || photoPath), link, helperTalk,
      }),
    });
    const line = tellClaude({
      id, words: note, summary, kind, talk: helperTalk, reason: turns.at(-1)?.reason || (turns.length ? "asked_for_person" : ""), page: row.page_path,
      device: row.device, lang: row.app_lang, errors: row.errors, hasPicture: Boolean(screenshotPath || photoPath), link,
    });
    if (to && origin.startsWith("https://")) {
      const values = {
        "1": templateValue(whoReported(reporter, row.business_name), "Someone", 200),
        "2": templateValue(row.page_path, "unknown", 200),
        "3": templateValue(summary || note, screenshotPath ? "(screenshot only)" : "(no note)", 500),
        "4": link,
      };
      let sent = await sendWhatsApp(to, { template: "problem_report", lang: "en", values });
      // Until Meta approves the template, free text still works if Michael wrote to the number in the last 24 hours.
      if (!sent.ok && sent.problem === "template") {
        sent = await sendWhatsApp(to, {
          text: `🙋 New help request from ${values["1"]} on ${values["2"]}:\n\n${values["3"]}\n\n${values["4"]}`,
        });
      }
      if (sent.ok) await db.from("problem_reports").update({ whatsapp_sent: true }).eq("id", id);
    }
    await Promise.all([email, line]);
  });

  return NextResponse.json({ ok: true, id });
}
