import "server-only";
import { clean } from "./env";
import { findTemplate, sendProblem, TEMPLATES, type TemplateKey, type TemplateLang } from "./whatsapp-rules";

// Sending WhatsApp messages from the shared Cuadrix number through Twilio.
// Vercel -> Settings -> Environment Variables: TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN
// (Twilio Console -> Account Info). The number itself is not a secret.

const accountSid = clean(process.env.TWILIO_ACCOUNT_SID, "TWILIO_ACCOUNT_SID");
const authToken = clean(process.env.TWILIO_AUTH_TOKEN, "TWILIO_AUTH_TOKEN");
/** The Cuadrix WhatsApp number, live since Dec 19 2026. */
export const WHATSAPP_NUMBER = clean(process.env.TWILIO_WHATSAPP_NUMBER, "TWILIO_WHATSAPP_NUMBER") || "+19146476987";
// Only the click-through test points these at a stand-in.
const apiBase = clean(process.env.TWILIO_API_BASE, "TWILIO_API_BASE") || "https://api.twilio.com";
const contentBase = clean(process.env.TWILIO_CONTENT_BASE, "TWILIO_CONTENT_BASE") || "https://content.twilio.com";

export const whatsappConfigured = Boolean(accountSid && authToken);
export function twilioAuthToken() {
  return authToken;
}

/** A call to Twilio's phone API (starting, changing or ending a phone call). */
export function twilioCalls(path: string, form: Record<string, string>) {
  return twilio(`${apiBase}/2010-04-01/Accounts/${accountSid}/Calls${path}.json`, { form });
}

async function twilio(url: string, init: { method?: string; form?: Record<string, string>; json?: unknown } = {}) {
  const headers: Record<string, string> = { Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}` };
  let body: string | undefined;
  if (init.form) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = new URLSearchParams(init.form).toString();
  } else if (init.json !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.json);
  }
  const res = await fetch(url, { method: init.method ?? (body ? "POST" : "GET"), headers, body, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, status: res.status, data };
}

export type SendResult =
  | { ok: true; sid: string; status: string }
  | { ok: false; problem: "config" | "window" | "template" | "number" | "other"; error: string };

/**
 * Send one WhatsApp message. Either free text (only inside the customer's
 * 24-hour window) or an approved template with its values.
 */
export async function sendWhatsApp(
  to: string,
  message: { text: string; mediaUrl?: string } | { template: TemplateKey; lang: TemplateLang; values: Record<string, string> },
  statusCallback?: string,
): Promise<SendResult> {
  if (!whatsappConfigured) return { ok: false, problem: "config", error: "Twilio is not set up" };
  const form: Record<string, string> = { From: `whatsapp:${WHATSAPP_NUMBER}`, To: `whatsapp:${to}` };
  if ("text" in message) {
    if (message.text) form.Body = message.text.slice(0, 1600);
    // A voice note: Twilio fetches the file from this (short-lived) link right away.
    if (message.mediaUrl) form.MediaUrl = message.mediaUrl;
  } else {
    const sid = await approvedTemplateSid(message.template, message.lang);
    if (!sid) return { ok: false, problem: "template", error: "WhatsApp template not approved yet" };
    form.ContentSid = sid;
    form.ContentVariables = JSON.stringify(message.values);
  }
  if (statusCallback) form.StatusCallback = statusCallback;
  try {
    const res = await twilio(`${apiBase}/2010-04-01/Accounts/${accountSid}/Messages.json`, { form });
    if (!res.ok) {
      const code = Number(res.data.code) || null;
      console.error("WhatsApp send failed", res.status, code, res.data.message);
      return { ok: false, problem: sendProblem(code), error: `${code ?? res.status}: ${String(res.data.message ?? "")}`.slice(0, 300) };
    }
    return { ok: true, sid: String(res.data.sid ?? ""), status: String(res.data.status ?? "queued") };
  } catch (error) {
    console.error("WhatsApp send failed", error);
    return { ok: false, problem: "other", error: "Could not reach Twilio" };
  }
}

/**
 * Texts (SMS) to US phones need A2P 10DLC approval for the Cuadrix number first, or
 * carriers block them and can flag the number. Until then texts are skipped.
 * Vercel: TWILIO_SMS_READY=1 once Twilio shows the 10DLC campaign as approved.
 */
export const smsReady = whatsappConfigured && clean(process.env.TWILIO_SMS_READY, "TWILIO_SMS_READY") === "1";

/** One text message (SMS) from the Cuadrix number. */
export async function sendSms(to: string, body: string, statusCallback?: string): Promise<SendResult> {
  if (!smsReady) return { ok: false, problem: "config", error: "Texting is not approved yet (10DLC)" };
  const form: Record<string, string> = { From: WHATSAPP_NUMBER, To: to, Body: body.slice(0, 640) };
  if (statusCallback) form.StatusCallback = statusCallback;
  try {
    const res = await twilio(`${apiBase}/2010-04-01/Accounts/${accountSid}/Messages.json`, { form });
    if (!res.ok) {
      const code = Number(res.data.code) || null;
      console.error("SMS send failed", res.status, code, res.data.message);
      return { ok: false, problem: code === 21211 || code === 21614 ? "number" : "other", error: `${code ?? res.status}: ${String(res.data.message ?? "")}`.slice(0, 300) };
    }
    return { ok: true, sid: String(res.data.sid ?? ""), status: String(res.data.status ?? "queued") };
  } catch (error) {
    console.error("SMS send failed", error);
    return { ok: false, problem: "other", error: "Could not reach Twilio" };
  }
}

// ----------------------------------------------------------------------------
// Templates in Twilio, and their approval by Meta.
// ----------------------------------------------------------------------------

export type TemplateState = { name: string; sid: string | null; status: string; reason: string };

let cached: { at: number; states: Map<string, TemplateState> } | null = null;

/** Every Cuadrix template in Twilio and whether Meta approved it. Cached for 10 minutes. */
export async function templateStates(fresh = false): Promise<Map<string, TemplateState>> {
  if (!whatsappConfigured) return new Map();
  if (!fresh && cached && Date.now() - cached.at < 10 * 60 * 1000) return cached.states;
  const states = new Map<string, TemplateState>();
  const wanted = new Set(TEMPLATES.map((t) => t.name));
  let url: string | null = `${contentBase}/v1/ContentAndApprovals?PageSize=200`;
  for (let page = 0; url && page < 10; page++) {
    const res = await twilio(url);
    if (!res.ok) {
      console.error("Twilio templates list failed", res.status, res.data.message);
      return cached?.states ?? states;
    }
    for (const item of (res.data.contents as Record<string, unknown>[] | undefined) ?? []) {
      const name = String(item.friendly_name ?? "");
      if (!wanted.has(name)) continue;
      const approval = (item.approval_requests ?? {}) as Record<string, unknown>;
      states.set(name, {
        name, sid: String(item.sid ?? "") || null,
        status: String(approval.status ?? "unsubmitted"),
        reason: String(approval.rejection_reason ?? ""),
      });
    }
    const next = (res.data.meta as Record<string, unknown> | undefined)?.next_page_url;
    url = typeof next === "string" && next ? next : null;
  }
  cached = { at: Date.now(), states };
  return states;
}

async function approvedTemplateSid(key: TemplateKey, lang: TemplateLang): Promise<string | null> {
  const def = findTemplate(key, lang);
  let state = (await templateStates()).get(def.name);
  // Just approved? Look again rather than wait 10 minutes.
  if (state?.status !== "approved") state = (await templateStates(true)).get(def.name);
  return state?.status === "approved" ? state.sid : null;
}

/**
 * Creates any Cuadrix template Twilio doesn't have yet and asks Meta to approve it
 * as a Utility message. Safe to press again: approved or waiting ones are left alone.
 */
export async function submitTemplates(): Promise<{ submitted: number; errors: string[] }> {
  if (!whatsappConfigured) return { submitted: 0, errors: ["Twilio is not set up"] };
  const states = await templateStates(true);
  const errors: string[] = [];
  let submitted = 0;
  for (const def of TEMPLATES) {
    const state = states.get(def.name);
    if (state && ["approved", "pending", "received", "in_review"].includes(state.status)) continue;
    let sid = state?.sid ?? null;
    if (!sid) {
      const created = await twilio(`${contentBase}/v1/Content`, {
        json: { friendly_name: def.name, language: def.lang, variables: def.sample, types: { "twilio/text": { body: def.body } } },
      });
      if (!created.ok) {
        errors.push(`${def.name}: ${String(created.data.message ?? created.status)}`);
        continue;
      }
      sid = String(created.data.sid);
    }
    const approval = await twilio(`${contentBase}/v1/Content/${sid}/ApprovalRequests/whatsapp`, {
      json: { name: def.name, category: "UTILITY" },
    });
    if (!approval.ok) errors.push(`${def.name}: ${String(approval.data.message ?? approval.status)}`);
    else submitted += 1;
  }
  cached = null;
  return { submitted, errors };
}

/** Largest file the app copies from a customer's message (WhatsApp's own limit). */
export const MAX_MEDIA_BYTES = 16 * 1024 * 1024;

/**
 * Downloads a voice note, photo or file a customer sent. Only follows Twilio's own
 * links (from a signed webhook), so nobody can make the server fetch other addresses.
 */
export async function fetchTwilioMedia(link: string): Promise<{ ok: true; bytes: ArrayBuffer; contentType: string } | { ok: false }> {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return { ok: false };
  }
  if (!whatsappConfigured || url.origin !== new URL(apiBase).origin) return { ok: false };
  const auth = `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`;
  try {
    // Twilio answers with a redirect to its file store; the password must not go there.
    let res = await fetch(url, { headers: { Authorization: auth }, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(30_000) });
    const next = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
    if (next) res = await fetch(new URL(next, url), { cache: "no-store", signal: AbortSignal.timeout(30_000) });
    if (!res.ok) {
      console.error("Twilio media download failed", res.status);
      return { ok: false };
    }
    if (Number(res.headers.get("content-length") ?? 0) > MAX_MEDIA_BYTES) return { ok: false };
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_MEDIA_BYTES) return { ok: false };
    return { ok: true, bytes, contentType: (res.headers.get("content-type") ?? "").split(";")[0].trim() };
  } catch (error) {
    console.error("Twilio media download error", error);
    return { ok: false };
  }
}

/** Asks Twilio to delete its copy once ours is saved, so the file lives in one private place. */
export async function deleteTwilioMedia(link: string) {
  try {
    const url = new URL(link);
    if (url.origin !== new URL(apiBase).origin) return;
    const res = await twilio(`${url.origin}${url.pathname.replace(/\.json$/, "")}.json`, { method: "DELETE" });
    if (!res.ok && res.status !== 404) console.error("Twilio media delete failed", res.status);
  } catch (error) {
    console.error("Twilio media delete error", error);
  }
}
