// Push notification rules for the App Store / Google Play app, with no database
// or network, so they can be tested. Sending lives in push.ts.
import { createSign, sign as cryptoSign } from "node:crypto";

export type PushPlatform = "ios" | "android" | "web";
export type PushLang = "es" | "en";

/** What happened, for the owner. Each kind has its own words in both languages. */
export type PushEvent =
  | { kind: "estimateAccepted"; customer: string; url: string }
  | { kind: "estimateDeclined"; customer: string; url: string }
  | { kind: "documentSigned"; doc: "change_order" | "agreement"; customer: string; amount: string; url: string }
  | { kind: "documentDeclined"; doc: "change_order" | "agreement"; customer: string; url: string }
  | { kind: "invoicePaid"; customer: string; amount: string; url: string }
  | { kind: "paymentProcessing"; customer: string; amount: string; url: string }
  | { kind: "customerMessage"; customer: string; text: string; url: string }
  /** They asked for another day. Nothing moved yet. */
  | { kind: "rescheduleAsked"; customer: string; url: string }
  | { kind: "missedCall"; customer: string; url: string }
  | { kind: "helpReply"; text: string; url: string }
  /** Right after turning alerts on, so the owner sees one. */
  | { kind: "alertsOn"; url: string };

export type PushMessage = { title: string; body: string; url: string };

const clip = (s: string, max: number) => {
  const flat = s.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};

/** The words on the phone's lock screen, in the language that phone uses Cuadrix in. */
export function pushText(event: PushEvent, lang: PushLang): PushMessage {
  const name = clip(("customer" in event && event.customer) || (lang === "es" ? "Un cliente" : "A customer"), 60);
  const es = lang === "es";
  switch (event.kind) {
    case "estimateAccepted":
      return { title: es ? "✅ Estimado aceptado" : "✅ Estimate accepted", body: es ? `${name} firmó y aceptó tu estimado.` : `${name} signed and accepted your estimate.`, url: event.url };
    case "estimateDeclined":
      return { title: es ? "Estimado rechazado" : "Estimate declined", body: es ? `${name} rechazó tu estimado.` : `${name} declined your estimate.`, url: event.url };
    case "documentSigned": {
      const what = event.doc === "change_order" ? (es ? "la orden de cambio" : "the change order") : (es ? "el acuerdo" : "the agreement");
      const amount = event.amount ? ` (${event.amount})` : "";
      return { title: es ? "✍️ Tu cliente firmó. Falta tu firma." : "✍️ Your customer signed. Your signature is next.", body: es ? `${name} firmó ${what}${amount}. Ábrelo para firmar tú.` : `${name} signed ${what}${amount}. Open it to sign for your business.`, url: event.url };
    }
    case "documentDeclined": {
      const what = event.doc === "change_order" ? (es ? "la orden de cambio" : "the change order") : (es ? "el acuerdo" : "the agreement");
      return { title: event.doc === "change_order" ? (es ? "Orden de cambio rechazada" : "Change order declined") : (es ? "Acuerdo rechazado" : "Agreement declined"), body: es ? `${name} no aceptó ${what}.` : `${name} declined ${what}.`, url: event.url };
    }
    case "invoicePaid":
      return { title: es ? "💵 Te pagaron" : "💵 You got paid", body: es ? `${name} pagó ${event.amount}.` : `${name} paid ${event.amount}.`, url: event.url };
    case "paymentProcessing":
      return { title: es ? "🏦 Pago en camino" : "🏦 Payment on the way", body: es ? `${name} pagó ${event.amount} por banco. Llega en unos días.` : `${name} paid ${event.amount} by bank. It clears in a few days.`, url: event.url };
    case "customerMessage":
      return { title: name, body: clip(event.text || "📎", 180), url: event.url };
    case "rescheduleAsked":
      return { title: es ? "📅 Piden cambiar el día" : "📅 Need to Reschedule", body: es ? `${name} necesita cambiar el día de su trabajo. Ábrelo para elegir otro.` : `${name} needs to reschedule their job. Open it to pick a new day.`, url: event.url };
    case "missedCall":
      return { title: es ? "📞 Llamada perdida" : "📞 Missed call", body: es ? `${name} te llamó por Cuadrix.` : `${name} called you through Cuadrix.`, url: event.url };
    case "alertsOn":
      return { title: es ? "🔔 Avisos activados" : "🔔 Alerts are on", body: es ? "Te avisamos cuando un cliente firme, pague o necesite otro día." : "We'll tell you when a customer signs, pays or needs another day.", url: event.url };
    case "helpReply":
      return { title: es ? "Respuesta de Cuadrix" : "An answer from Cuadrix", body: clip(event.text, 180), url: event.url };
  }
}

/** Only links inside Cuadrix ("/estimates/…"), so a tap can never open another site. */
export function safePath(url: string): string {
  return /^\/(?!\/)[\w\-./?=&%#]*$/.test(url) ? url : "/home";
}

const b64url = (input: Buffer | string) => Buffer.from(input).toString("base64url");

/** The signed token Apple wants with each push (ES256, from the .p8 key). */
export function apnsJwt(keyId: string, teamId: string, privateKeyPem: string, nowSeconds: number): string {
  const head = b64url(JSON.stringify({ alg: "ES256", kid: keyId }));
  const claims = b64url(JSON.stringify({ iss: teamId, iat: nowSeconds }));
  const data = `${head}.${claims}`;
  const sig = cryptoSign("sha256", Buffer.from(data), { key: privateKeyPem, dsaEncoding: "ieee-p1363" });
  return `${data}.${b64url(sig)}`;
}

/** The signed request for a Google access token (RS256, from the Firebase service account). */
export function googleAssertion(clientEmail: string, privateKeyPem: string, nowSeconds: number): string {
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claims = b64url(JSON.stringify({
    iss: clientEmail,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: nowSeconds,
    exp: nowSeconds + 3600,
  }));
  const data = `${head}.${claims}`;
  const signer = createSign("RSA-SHA256");
  signer.update(data);
  return `${data}.${b64url(signer.sign(privateKeyPem))}`;
}

/** What Apple receives for one phone. */
export function apnsPayload(msg: PushMessage) {
  return { aps: { alert: { title: msg.title, body: msg.body }, sound: "default" }, url: safePath(msg.url) };
}

/** What Firebase receives for one Android phone. */
export function fcmPayload(token: string, msg: PushMessage) {
  return {
    message: {
      token,
      notification: { title: msg.title, body: msg.body },
      data: { url: safePath(msg.url) },
      android: { priority: "high", notification: { channel_id: "cuadrix", sound: "default" } },
    },
  };
}

/** Apple or Google said this phone's token will never work again: forget it. */
export function deadToken(platform: "ios" | "android", status: number, reason: string): boolean {
  if (platform === "ios") return status === 410 || (status === 400 && /BadDeviceToken|DeviceTokenNotForTopic/.test(reason));
  return status === 404 || /UNREGISTERED/.test(reason) || (status === 400 && /registration token is not a valid|INVALID_ARGUMENT/.test(reason) && /token/i.test(reason));
}

/** A Firebase service account pasted into Vercel, as JSON (newlines in the key may come escaped). */
export function parseServiceAccount(raw: string): { projectId: string; clientEmail: string; privateKey: string } | null {
  if (!raw) return null;
  try {
    const j = JSON.parse(raw) as { project_id?: string; client_email?: string; private_key?: string };
    if (!j.project_id || !j.client_email || !j.private_key) return null;
    return { projectId: j.project_id, clientEmail: j.client_email, privateKey: j.private_key.replace(/\\n/g, "\n") };
  } catch {
    return null;
  }
}

/** Apple's .p8 key pasted into Vercel: whole file, or with "\n" typed for line breaks. */
export function normalizePem(raw: string): string {
  return raw.replace(/\\n/g, "\n").trim();
}
