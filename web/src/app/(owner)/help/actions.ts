"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { requireBusiness, getMembership } from "@/lib/data";
import { alertHelp } from "@/lib/help-alert";
import { helpEmail, whoReported } from "@/lib/problem-rules";
import { siteOrigin } from "@/lib/origin";
import { adminClient } from "@/lib/supabase/admin";

/** "I still need help": an answered request goes back to a person, on top of the list. */
export async function stillNeedHelp(form: FormData) {
  const { business } = await requireBusiness();
  const role = (await getMembership())?.role;
  const id = String(form.get("id") ?? "");
  const db = adminClient();
  if (!db || (role !== "owner" && role !== "office") || !/^[0-9a-f-]{36}$/i.test(id)) return;
  const { data: row, error } = await db.from("problem_reports").update({ status: "new", reopened: true })
    .eq("id", id).eq("business_id", business.id).in("status", ["fixed", "wont_fix"])
    .select("id, note, summary, kind, reply, reply_en, reporter, role, page_path, device, app_lang, is_demo, callback_phone, from_phone").maybeSingle();
  if (error) console.error("stillNeedHelp failed", error.message);
  if (!row) return;
  const origin = await siteOrigin();
  after(async () => {
    await db.from("help_answers").update({ status: "person" }).eq("talk_id", id).eq("status", "answered");
    if (row.is_demo) return;
    const who = whoReported(row.reporter, business.name);
    await alertHelp({
      origin, who, page: row.page_path || "Help", text: `Still needs help after our answer. ${row.summary || row.note}`,
      email: helpEmail({
        id, summary: `Still needs help after our answer. ${row.summary}`, kind: row.kind, note: row.note, who, role: row.role, page: row.page_path, pageTitle: "",
        device: row.device, userAgent: "", appLang: row.app_lang, localTime: "", errors: "", hasPicture: false, link: `${origin}/founder/problems`, helperTalk: row.reply_en || row.reply,
      }),
    });
  });
  revalidatePath("/help");
}
