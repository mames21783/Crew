import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { callablePhone, type CallLang } from "./call-rules";
import { EMAIL_COST, smsCostMicros, whatsappCostMicros } from "./costs";
import { sendEmail } from "./email";
import { OWNER_LINK } from "./next-path";
import { smsReply } from "./phone-message-rules";
import { escapeHtml } from "./problem-rules";
import { notifyBusiness } from "./push";
import { logUsage } from "./usage";
import { sendSms, sendWhatsApp } from "./whatsapp";
import { stepsOf } from "./steps";
import { helpStepsKey, templateValue } from "./whatsapp-rules";

/** The owner's sign-in email, or null (many sign in with their phone only). */
async function ownerEmail(db: SupabaseClient, businessId: string): Promise<string | null> {
  const { data } = await db.from("business_members").select("user_id").eq("business_id", businessId).eq("role", "owner").limit(1).maybeSingle();
  if (!data) return null;
  const { data: u } = await db.auth.admin.getUserById(data.user_id as string).catch(() => ({ data: null }));
  const email = u?.user?.email?.trim() ?? "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

/**
 * Sends an answer to a help request where the owner will see it: WhatsApp, or a text when
 * WhatsApp can't, with a copy by email and a notification in the store app.
 * Returns how it went out ("WhatsApp, email"), or "" when it is only in Help.
 */
export async function answerOwner(db: SupabaseClient, v: { businessId: string | null; phone: string; name: string; lang: CallLang; text: string; origin: string }): Promise<string> {
  const link = `${v.origin}/help?${OWNER_LINK}`;
  const es = v.lang === "es";
  const phone = callablePhone(v.phone);

  const byPhone = async (): Promise<string> => {
    if (!phone) return "";
    const name = templateValue(v.name, es ? "de nuevo" : "there", 60);
    const steps = stepsOf(v.text);
    const inSteps = helpStepsKey(steps.length);
    let sent = inSteps && await sendWhatsApp(phone, {
      template: inSteps, lang: v.lang, values: Object.fromEntries([name, ...steps.map((s) => templateValue(s, "-", 300)), link].map((value, i) => [String(i + 1), value])),
    });
    // Plain text, or Meta hasn't approved the steps yet: all of it in one paragraph, the numbers still in it.
    if (!sent || (!sent.ok && sent.problem === "template")) sent = await sendWhatsApp(phone, { template: "help_reply", lang: v.lang, values: { "1": name, "2": templateValue(v.text), "3": link } });
    if (sent.ok) {
      await logUsage(v.businessId, "whatsapp", 1, whatsappCostMicros(true));
      return "WhatsApp";
    }
    const text = smsReply(v.text, link, v.lang);
    if ((await sendSms(phone, text)).ok) {
      await logUsage(v.businessId, "sms", 1, smsCostMicros(text));
      return "text";
    }
    // Last try, until Meta approves the template: free text arrives only if they wrote to the number
    // in the last 24 hours, and Twilio says so later, so it isn't counted as an answer.
    if (sent.problem === "template") await sendWhatsApp(phone, { text: `${v.text}\n\n${link}` });
    return "";
  };
  const byEmail = async (): Promise<string> => {
    const to = v.businessId ? await ownerEmail(db, v.businessId) : null;
    if (!to) return "";
    const more = es ? "Míralo aquí o dinos si todavía necesitas ayuda:" : "See it here, or tell us if you still need help:";
    const sent = await sendEmail({
      to, fromName: "Lupe", subject: es ? "Respuesta a tu mensaje a Cuadrix" : "An answer to your message to Cuadrix",
      text: `${v.text}\n\n${more} ${link}`,
      html: `<p>${escapeHtml(v.text).replace(/\n/g, "<br>")}</p><p>${more} <a href="${escapeHtml(link)}">${escapeHtml(link)}</a></p>`,
    });
    if (sent.ok) await logUsage(v.businessId, "email", 1, Math.round(EMAIL_COST * 1_000_000));
    return sent.ok ? "email" : "";
  };
  const [first, second] = await Promise.all([
    byPhone().catch((e) => { console.error("help answer by phone failed", e); return ""; }),
    byEmail().catch((e) => { console.error("help answer by email failed", e); return ""; }),
    v.businessId ? notifyBusiness(v.businessId, { kind: "helpReply", text: v.text, url: "/help" }, db) : 0,
  ]);
  return [first, second].filter(Boolean).join(", ");
}
