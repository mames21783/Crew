import "server-only";
import { clean } from "./env";

// Emails to customers (automatic reminders) through Resend, from no-reply@cuadrix.app.
// Vercel -> Settings -> Environment Variables: RESEND_API_KEY (Resend -> API Keys,
// "Sending access"). cuadrix.app must be verified in Resend -> Domains.

const apiKey = clean(process.env.RESEND_API_KEY, "RESEND_API_KEY");
/** Who the email says it's from. The business name goes in front: "Rivera Painting via Cuadrix". */
const fromAddress = clean(process.env.EMAIL_FROM, "EMAIL_FROM") || "no-reply@cuadrix.app";
// Only the click-through test points this at a stand-in.
const apiBase = clean(process.env.RESEND_API_BASE, "RESEND_API_BASE") || "https://api.resend.com";

export const emailConfigured = Boolean(apiKey);

/** A display name that can't break the From line. */
const displayName = (s: string) => s.replace(/["<>\r\n\\]/g, "").trim().slice(0, 60);

export type EmailResult = { ok: true; id: string } | { ok: false; problem: "config" | "other"; error: string };

export async function sendEmail(v: { to: string; fromName: string; replyTo?: string | null; subject: string; html: string; text: string }): Promise<EmailResult> {
  if (!emailConfigured) return { ok: false, problem: "config", error: "Email is not set up (RESEND_API_KEY)" };
  const body: Record<string, unknown> = {
    from: `"${displayName(v.fromName)} via Cuadrix" <${fromAddress}>`,
    to: [v.to],
    subject: v.subject.replace(/[\r\n]+/g, " "),
    html: v.html,
    text: v.text,
  };
  if (v.replyTo) body.reply_to = v.replyTo;
  try {
    const res = await fetch(`${apiBase}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      console.error("email send failed", res.status, data.name, data.message);
      return { ok: false, problem: "other", error: `${res.status}: ${String(data.message ?? "")}`.slice(0, 300) };
    }
    return { ok: true, id: String(data.id ?? "") };
  } catch (error) {
    console.error("email send failed", error);
    return { ok: false, problem: "other", error: "Could not reach Resend" };
  }
}
