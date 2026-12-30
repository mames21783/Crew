import "server-only";
import { generateRequestDetails, generateVAPIDKeys } from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import { safePath, type PushMessage } from "@/lib/push-rules";
import type { WebSubscription } from "@/lib/web-push-rules";

// Alerts for Cuadrix on the home screen (public/sw.js shows them). Free, and nothing to set up:
// the key pair is made here the first time and kept in push_keys (0065).

/** Only the click-through test sets this: its stand-in for Apple's push service. */
export const pushTestOrigin = process.env.WEB_PUSH_TEST_ORIGIN ?? "";

type Keys = { public_key: string; private_key: string };
let kept: Keys | null = null;

export async function webPushKeys(db: SupabaseClient): Promise<Keys | null> {
  if (kept) return kept;
  const read = async () => (await db.from("push_keys").select("public_key, private_key").maybeSingle()).data as Keys | null;
  kept = await read();
  if (kept) return kept;
  const made = generateVAPIDKeys();
  // Two first times at once: the first one saved is the one both use.
  const { error } = await db.from("push_keys").upsert({ id: true, public_key: made.publicKey, private_key: made.privateKey }, { onConflict: "id", ignoreDuplicates: true });
  if (error) { console.error("push keys not saved", error.message); return null; }
  kept = await read();
  return kept;
}

export async function sendWeb(keys: Keys, to: WebSubscription, message: PushMessage): Promise<{ ok: boolean; dead: boolean }> {
  try {
    const req = generateRequestDetails(
      { endpoint: to.endpoint, keys: { p256dh: to.p256dh, auth: to.auth } },
      JSON.stringify({ ...message, url: safePath(message.url) }),
      { vapidDetails: { subject: "https://cuadrix.app", publicKey: keys.public_key, privateKey: keys.private_key }, TTL: 24 * 3600, urgency: "high", contentEncoding: "aes128gcm" },
    );
    const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => k.toLowerCase() !== "content-length").map(([k, v]) => [k, String(v)]));
    const res = await fetch(req.endpoint, { method: "POST", headers, body: new Uint8Array(req.body), redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!res.ok) console.error("web push refused", res.status, (await res.text()).slice(0, 200));
    return { ok: res.ok, dead: res.status === 404 || res.status === 410 };
  } catch (e) {
    console.error("web push failed", e);
    return { ok: false, dead: false };
  }
}
