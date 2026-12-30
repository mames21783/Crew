import "server-only";
import { connect } from "node:http2";
import type { SupabaseClient } from "@supabase/supabase-js";
import { clean } from "@/lib/env";
import { adminClient } from "@/lib/supabase/admin";
import {
  apnsJwt, apnsPayload, deadToken, fcmPayload, googleAssertion, normalizePem, parseServiceAccount, pushText,
  type PushEvent, type PushLang, type PushMessage, type PushPlatform,
} from "@/lib/push-rules";
import { sendWeb, webPushKeys } from "@/lib/web-push";
import { worthAnAlert } from "@/lib/web-push-rules";

// Push notifications: Cuadrix on the home screen (web-push.ts, works by itself), and the store
// app (iPhone through Apple, Android through Firebase), which needs these keys in Vercel:
//
// iPhone:  APNS_KEY_ID, APNS_TEAM_ID, APNS_PRIVATE_KEY (the .p8 file's text), APNS_BUNDLE_ID (default app.cuadrix)
// Android: FCM_SERVICE_ACCOUNT (the Firebase service account JSON, whole file)

const apns = {
  keyId: clean(process.env.APNS_KEY_ID, "APNS_KEY_ID"),
  teamId: clean(process.env.APNS_TEAM_ID, "APNS_TEAM_ID"),
  key: normalizePem(process.env.APNS_PRIVATE_KEY ?? ""),
  topic: clean(process.env.APNS_BUNDLE_ID, "APNS_BUNDLE_ID") || "app.cuadrix",
  host: process.env.APNS_SANDBOX === "1" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com",
};
const fcm = parseServiceAccount((process.env.FCM_SERVICE_ACCOUNT ?? "").trim());

export const pushConfigured = { ios: Boolean(apns.keyId && apns.teamId && apns.key), android: Boolean(fcm) };

type Device = { id: string; token: string; platform: PushPlatform; lang: PushLang; p256dh: string; auth_key: string };
type Result = { ok: boolean; dead: boolean };

let apnsToken: { jwt: string; at: number } | null = null;
function apnsBearer(): string {
  const now = Math.floor(Date.now() / 1000);
  // Apple wants a fresh token at least every hour and no more than every 20 minutes.
  if (!apnsToken || now - apnsToken.at > 45 * 60) apnsToken = { jwt: apnsJwt(apns.keyId, apns.teamId, apns.key, now), at: now };
  return apnsToken.jwt;
}

/** Apple only speaks HTTP/2, so one connection carries every iPhone in this send. */
async function sendApple(devices: Device[], messages: Record<PushLang, PushMessage>): Promise<Result[]> {
  const session = connect(apns.host);
  session.on("error", () => {});
  try {
    return await Promise.all(devices.map((d) => new Promise<Result>((resolve) => {
      const body = JSON.stringify(apnsPayload(messages[d.lang]));
      const req = session.request({
        ":method": "POST", ":path": `/3/device/${d.token}`,
        authorization: `bearer ${apnsBearer()}`, "apns-topic": apns.topic, "apns-push-type": "alert", "apns-priority": "10",
        "content-type": "application/json",
      });
      let status = 0;
      let text = "";
      req.setTimeout(10_000, () => req.close());
      req.on("response", (h) => { status = Number(h[":status"] ?? 0); });
      req.on("data", (c: Buffer) => { text += c.toString(); });
      req.on("end", () => resolve({ ok: status === 200, dead: deadToken("ios", status, text) }));
      req.on("error", () => resolve({ ok: false, dead: false }));
      req.end(body);
    })));
  } finally {
    session.close();
  }
}

let googleToken: { token: string; until: number } | null = null;
async function googleAccess(): Promise<string | null> {
  if (!fcm) return null;
  if (googleToken && Date.now() < googleToken.until) return googleToken.token;
  const assertion = googleAssertion(fcm.clientEmail, fcm.privateKey, Math.floor(Date.now() / 1000));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!res.ok) { console.error("push: Google token failed", res.status); return null; }
  const j = (await res.json()) as { access_token: string; expires_in: number };
  googleToken = { token: j.access_token, until: Date.now() + (j.expires_in - 300) * 1000 };
  return j.access_token;
}

async function sendGoogle(devices: Device[], messages: Record<PushLang, PushMessage>): Promise<Result[]> {
  const access = await googleAccess();
  if (!access || !fcm) return devices.map(() => ({ ok: false, dead: false }));
  return Promise.all(devices.map(async (d) => {
    try {
      const res = await fetch(`https://fcm.googleapis.com/v1/projects/${fcm.projectId}/messages:send`, {
        method: "POST",
        headers: { authorization: `Bearer ${access}`, "content-type": "application/json" },
        body: JSON.stringify(fcmPayload(d.token, messages[d.lang])),
        signal: AbortSignal.timeout(10_000),
      });
      const text = res.ok ? "" : await res.text();
      return { ok: res.ok, dead: !res.ok && deadToken("android", res.status, text) };
    } catch {
      return { ok: false, dead: false };
    }
  }));
}

async function sendWebAll(db: SupabaseClient, devices: Device[], messages: Record<PushLang, PushMessage>): Promise<Result[]> {
  const keys = await webPushKeys(db);
  if (!keys) return devices.map(() => ({ ok: false, dead: false }));
  return Promise.all(devices.map((d) => sendWeb(keys, { endpoint: d.token, p256dh: d.p256dh, auth: d.auth_key }, messages[d.lang])));
}

/**
 * Tell the owner (and office helpers) of a business, on every phone where they
 * turned notifications on. Never throws: a push is a nice-to-have.
 */
export async function notifyBusiness(businessId: string, event: PushEvent, db: SupabaseClient | null = adminClient()): Promise<number> {
  if (!db) return 0;
  try {
    const { data: members } = await db.from("business_members").select("user_id").eq("business_id", businessId).in("role", ["owner", "office"]);
    const users = (members ?? []).map((m) => m.user_id as string);
    if (!users.length) return 0;
    const { data } = await db.from("push_devices").select("*").in("user_id", users).limit(50);
    const devices = (data ?? []) as Device[];
    if (!devices.length) return 0;
    const messages = { es: pushText(event, "es"), en: pushText(event, "en") };
    const ios = pushConfigured.ios ? devices.filter((d) => d.platform === "ios") : [];
    const android = pushConfigured.android ? devices.filter((d) => d.platform === "android") : [];
    const web = worthAnAlert(event) ? devices.filter((d) => d.platform === "web") : [];
    const [iosResults, androidResults, webResults] = await Promise.all([
      ios.length ? sendApple(ios, messages) : Promise.resolve([]),
      android.length ? sendGoogle(android, messages) : Promise.resolve([]),
      web.length ? sendWebAll(db, web, messages) : Promise.resolve([]),
    ]);
    const sent = [...ios, ...android, ...web];
    const results = [...iosResults, ...androidResults, ...webResults];
    const dead = sent.filter((_, i) => results[i]?.dead).map((d) => d.id);
    if (dead.length) await db.from("push_devices").delete().in("id", dead);
    return results.filter((r) => r.ok).length;
  } catch (e) {
    console.error("push failed", e);
    return 0;
  }
}
