import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { callablePhone, CALL_IN_PER_MINUTE, HANGUP, lupeTag, twiml, type CallLang } from "./call-rules";
import { callbackText } from "./callback-rules";
import { tellClaude } from "./claude-line";
import { voiceCostMicros } from "./costs";
import { isDemoBusiness } from "./demo-server";
import { alertHelp } from "./help-alert";
import { answerHelp, helpInEnglish } from "./help-answer";
import { MAX_QUESTION, mustBeAPerson, type HelpResult } from "./help-rules";
import { summarizeHelp } from "./help-summary";
import { answerOwner } from "./owner-reply";
import { formatPhone, normalizePhone } from "./phone";
import { isRecordingSid, messageReply, messageWords, needsCall, PHONE_MESSAGE_DAILY_LIMIT, recordMessage } from "./phone-message-rules";
import { helpEmail, whoReported } from "./problem-rules";
import { spendCeilingReached } from "./safety";
import { logUsage } from "./usage";
import { transcribe } from "./voice";
import { deleteTwilioMedia, fetchTwilioMedia } from "./whatsapp";

// An owner calls the Cuadrix number and leaves a message. It is written down, the
// recording is deleted, and it becomes a help request like the ones from the app. The
// answer goes back in writing: the steps, "we're looking into it", or "a person will call".
//
// The number they call from only says where to answer. It can be faked, so nothing about
// the account is ever said or changed because of it.

const PAGE = "Phone message";
/** Twilio's price to record, per minute (Dec 2026 list price). */
const RECORD_PER_MINUTE = 0.0025;

const DAY = 24 * 3600 * 1000;

/** The business whose own phone this is (the newest, if two share a number), and the language they use the app in. */
export async function ownerOf(db: SupabaseClient, phone: string): Promise<{ id: string; lang: CallLang } | null> {
  // "*" so a call still works in the minutes before a new column (app_lang, 0061) is there.
  // Numbers are kept as they were typed, so look by the last four digits and compare the rest here.
  const { data, error } = await db.from("businesses").select("*").like("phone", `%${phone.slice(-4)}%`)
    .order("created_at", { ascending: false }).limit(1000);
  if (error) console.error("ownerOf failed", error.message);
  const found = (data ?? []).find((b) => normalizePhone(b.phone ?? "") === phone);
  return found ? { id: found.id as string, lang: (found.app_lang || found.owner_language) === "en" ? "en" : "es" } : null;
}

/** Lupe asks for the message. `offer`: a key changes the language, for a caller who hasn't had the choice yet. */
export async function askForMessage(db: SupabaseClient, from: string, lang: CallLang, origin: string, offer = false): Promise<string> {
  const phone = callablePhone(from);
  if (phone) {
    const { count } = await db.from("problem_reports").select("id", { count: "exact", head: true })
      .eq("from_phone", phone).gte("created_at", new Date(Date.now() - DAY).toISOString());
    if ((count ?? 0) >= PHONE_MESSAGE_DAILY_LIMIT) return twiml(lupeTag(lang, messageWords.tooMany[lang]), HANGUP);
  }
  return recordMessage(lang, `${origin}/api/twilio/voice/message?lang=${lang}`, !phone, offer ? `${origin}/api/twilio/voice/help-lang?lang=${lang}` : "");
}

export type SavedMessage = { id: string; recording: string; seconds: number; phone: string; lang: CallLang };

/**
 * The recording is done. The request is saved before anything else happens to it, so a
 * message is never lost. Null when there is nothing (more) to do.
 */
export async function saveMessage(db: SupabaseClient, form: Record<string, string>, lang: CallLang): Promise<SavedMessage | null> {
  const recording = form.RecordingUrl ?? "";
  if (!isRecordingSid(form.RecordingSid) || !recording) return null;
  const phone = callablePhone(form.From) ?? "";
  const owner = phone ? await ownerOf(db, phone) : null;
  const { data: business } = owner ? await db.from("businesses").select("id, name, owner_name").eq("id", owner.id).maybeSingle() : { data: null };
  const id = randomUUID();
  const { error } = await db.from("problem_reports").insert({
    id, business_id: business?.id ?? null, business_name: (business?.name ?? "").slice(0, 200),
    reporter: (business?.owner_name || (phone ? formatPhone(phone) : "Hidden number")).slice(0, 200), role: business ? "owner" : "",
    is_demo: business ? await isDemoBusiness(business.id) : false,
    page_title: PAGE, device: "Phone call", app_lang: lang, recording_sid: form.RecordingSid, from_phone: phone,
  });
  if (error) {
    // Twilio asked twice: the first one is on it.
    if (error.code !== "23505") throw error;
    return null;
  }
  return { id, recording, seconds: Number(form.RecordingDuration ?? 0) || 0, phone, lang };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The message in words. Twilio needs a moment before a new recording can be fetched. */
async function writeDown(businessId: string | null, v: SavedMessage): Promise<{ ok: boolean; text: string }> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    if (attempt) await wait(attempt * 1500);
    const file = await fetchTwilioMedia(`${v.recording}.mp3`);
    if (!file.ok) continue;
    const heard = await transcribe(file.bytes, file.contentType || "audio/mpeg");
    if (heard.ok) {
      await logUsage(businessId, "voice", heard.seconds, voiceCostMicros(heard.seconds));
      return { ok: true, text: heard.text.slice(0, 4000) };
    }
    if (heard.problem !== "busy") break;
  }
  return { ok: false, text: "" };
}

/** Writes the message down, works out what it needs, answers the owner and tells Michael. */
export async function handleMessage(db: SupabaseClient, v: SavedMessage, origin: string): Promise<void> {
  const { data: row } = await db.from("problem_reports").select("business_id, business_name, reporter, role, is_demo").eq("id", v.id).maybeSingle();
  if (!row) return;
  const businessId = (row.business_id as string | null) ?? null;
  const minutes = Math.ceil(Math.max(1, v.seconds) / 60);
  await logUsage(businessId, "call", v.seconds, Math.round(minutes * (CALL_IN_PER_MINUTE + RECORD_PER_MINUTE) * 1_000_000));

  const heard = await writeDown(businessId, v);
  if (heard.ok && !heard.text && v.seconds < 5) {
    // Hung up at the tone.
    await Promise.all([db.from("problem_reports").delete().eq("id", v.id), deleteTwilioMedia(v.recording)]);
    return;
  }
  const note = heard.text;
  // Kept as soon as it exists: whatever fails after this, the words are in HQ.
  const { error: noteError } = await db.from("problem_reports").update({ note }).eq("id", v.id);
  if (noteError) console.error("phone message not saved", noteError.message);
  // A message that couldn't be written down stays in Twilio, so Michael can still listen to it.
  else if (note) await deleteTwilioMedia(v.recording);

  // At the same time as the answer; it also says which language they spoke.
  const summarizing = summarizeHelp(businessId, { note, page: PAGE });
  let result: HelpResult = { outcome: "person", reason: (note && mustBeAPerson(note)) || "not_sure" };
  let costMicros = 0;
  const canAnswer = note && result.outcome === "person" && result.reason === "not_sure" && businessId && note.length <= MAX_QUESTION;
  if (canAnswer && !(await spendCeilingReached(businessId))) {
    ({ result, costMicros } = await answerHelp(businessId, {
      question: note, lang: v.lang, page: "none, they left a phone message", role: "owner", hasPhoto: false, payments: null, asksLeft: 1, earlier: [],
    }));
  }
  const said = result.outcome === "person" ? "" : result.answer;
  const made = await summarizing;
  // Answered in the language they spoke, whatever the greeting was in.
  const lang: CallLang = (result.outcome !== "person" && result.lang) || made?.language || v.lang;
  const reply = messageReply(result, lang);
  const callback = needsCall(result) ? v.phone : "";
  const solved = result.outcome === "answer";

  const [english, toldBy] = await Promise.all([
    said && businessId ? helpInEnglish(businessId, { question: note, answer: said }) : null,
    row.is_demo ? "" : answerOwner(db, { businessId, phone: v.phone, name: String(businessId ? row.reporter : "").split(" ")[0], lang, text: reply, origin }),
  ]);
  const summary = made?.summary ?? (note ? "" : `Left a ${v.seconds}-second phone message that couldn't be written down. Call them back.`);
  const kind = result.outcome === "ask" || (result.outcome === "person" && result.reason === "bug") ? "problem" : made?.kind ?? "";
  // What the owner was told, for Michael.
  const replyEn = result.outcome === "person" ? messageReply(result, "en")
    : english ? messageReply({ ...result, answer: english.answer }, "en").slice(0, 4000) : "";
  const { error } = await db.from("problem_reports").update({
    summary, kind, reply, reply_en: replyEn, told_by: toldBy, status: solved ? "fixed" : "new",
    // What comes later ("it's fixed", Michael's answer) goes out in the same language.
    app_lang: lang,
    ...(callback ? { callback_phone: callback, callback_time: "any" } : {}),
  }).eq("id", v.id);
  if (error) console.error("phone message not updated", error.message);

  if (note) {
    const { error: lupeError } = await db.from("help_answers").insert({
      talk_id: v.id, business_id: businessId, is_demo: row.is_demo, question: note.slice(0, 2000), answer: said,
      question_en: english?.question.slice(0, 4000) ?? "", answer_en: english?.answer.slice(0, 4000) ?? "",
      reason: result.outcome === "person" ? result.reason : result.outcome === "ask" ? "bug" : "",
      status: result.outcome === "person" ? "person" : result.outcome === "ask" ? "asked" : "answered",
      page_path: PAGE, app_lang: lang, cost_micros: costMicros,
    });
    if (lupeError) console.error("phone message not in Lupe's list", lupeError.message);
  }

  if (row.is_demo) return;
  const link = `${origin}/founder/problems`;
  const who = whoReported(row.reporter as string, row.business_name as string);
  const call = callback ? callbackText(callback, "any") : "";
  const sentBack = `${toldBy ? `Lupe answered by ${toldBy}` : "Lupe's answer couldn't be sent, it is only in Help"}: ${replyEn || reply}`;
  await Promise.all([
    alertHelp({
      origin, who, page: PAGE, emailOnly: solved,
      text: `${call ? `Call back ${call}. ` : ""}${summary || note}`,
      email: helpEmail({
        id: v.id, summary, kind, note, who, role: row.role as string, page: PAGE, pageTitle: "", device: "Phone call", userAgent: "",
        appLang: lang, localTime: "", errors: "", hasPicture: false, link, helperTalk: sentBack, call,
      }),
    }).then((sent) => (sent ? db.from("problem_reports").update({ whatsapp_sent: true }).eq("id", v.id) : null)),
    solved ? false : tellClaude({
      id: v.id, words: note, summary, kind, talk: said, reason: result.outcome === "person" ? result.reason : "bug", page: PAGE,
      device: "Phone call", lang, errors: "", hasPicture: false, wantsCall: Boolean(callback), link,
    }),
  ]);
}
