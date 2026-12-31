// Alerts for Cuadrix on the home screen: what is accepted and what is sent. Pure, so it can be tested.
import type { PushEvent } from "./push-rules.ts";

export type WebSubscription = { endpoint: string; p256dh: string; auth: string };

/** The push services of Safari, Chrome, Firefox and Edge. The server never calls any other address. */
const HOSTS = [/^([\w-]+\.)*push\.apple\.com$/, /^fcm\.googleapis\.com$/, /^([\w-]+\.)*push\.services\.mozilla\.com$/, /^([\w-]+\.)*notify\.windows\.com$/];

/** `testOrigin` is only for the click-through test's stand-in. */
export function pushAddressOk(endpoint: string, testOrigin = ""): boolean {
  if (endpoint.length > 2000) return false;
  try {
    const url = new URL(endpoint);
    if (testOrigin && url.origin === testOrigin) return true;
    return url.protocol === "https:" && !url.port && !url.username && HOSTS.some((h) => h.test(url.hostname));
  } catch {
    return false;
  }
}

/** The phone's subscription as its browser sends it, or null if it isn't one. */
export function readSubscription(raw: unknown, testOrigin = ""): WebSubscription | null {
  const s = raw as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null;
  const key = (v: unknown, bytes: number) => typeof v === "string" && /^[\w-]+=*$/.test(v) && Buffer.from(v, "base64url").length === bytes;
  if (typeof s?.endpoint !== "string" || !pushAddressOk(s.endpoint, testOrigin)) return null;
  if (!key(s.keys?.p256dh, 65) || !key(s.keys?.auth, 16)) return null;
  return { endpoint: s.endpoint, p256dh: String(s.keys!.p256dh), auth: String(s.keys!.auth) };
}

/** Only what an owner wants to stop for: a customer signed, said no, paid, or needs another day. */
export function worthAnAlert(event: PushEvent): boolean {
  return ["estimateAccepted", "estimateDeclined", "documentSigned", "documentDeclined", "invoicePaid", "paymentProcessing", "rescheduleAsked"].includes(event.kind);
}
