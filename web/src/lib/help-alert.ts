import "server-only";
import { brand } from "@/config/brand";
import { sendEmail } from "./email";
import { founderWhatsapp } from "./health";
import { escapeHtml } from "./problem-rules";
import { sendWhatsApp } from "./whatsapp";
import { templateValue } from "./whatsapp-rules";

/** Tells Michael about a help request by WhatsApp and email. Returns true when the WhatsApp went. */
export async function alertHelp(v: { origin: string; who: string; page: string; text: string; emailOnly?: boolean; email: { subject: string; text: string; html?: string } }): Promise<boolean> {
  const html = v.email.html ?? `<p>${escapeHtml(v.email.text).replace(/\n/g, "<br>")}</p>`;
  const [, sent] = await Promise.all([
    sendEmail({ to: brand.contactEmail, fromName: "Help", subject: v.email.subject, text: v.email.text, html }),
    // Already answered by Lupe: worth reading, not worth a buzz.
    v.emailOnly ? false : whatsapp(v),
  ]);
  return sent;
}

async function whatsapp(v: { origin: string; who: string; page: string; text: string }): Promise<boolean> {
  if (!founderWhatsapp || !v.origin.startsWith("https://")) return false;
  const values = {
    "1": templateValue(v.who, "Someone", 200),
    "2": templateValue(v.page, "unknown", 200),
    "3": templateValue(v.text, "(no note)", 500),
    "4": `${v.origin}/founder/problems`,
  };
  let sent = await sendWhatsApp(founderWhatsapp, { template: "problem_report", lang: "en", values });
  // Until Meta approves the template, free text still works if Michael wrote to the number in the last 24 hours.
  if (!sent.ok && sent.problem === "template") {
    sent = await sendWhatsApp(founderWhatsapp, { text: `🙋 New help request from ${values["1"]} on ${values["2"]}:\n\n${values["3"]}\n\n${values["4"]}` });
  }
  return sent.ok;
}
