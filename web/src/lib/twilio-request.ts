import "server-only";
import { twilioAuthToken, whatsappConfigured } from "./whatsapp";
import { validTwilioSignature } from "./whatsapp-rules";

/** This site's public address, as Twilio called it. */
export function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? url.host;
  const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  return `${proto}://${host}`;
}

/**
 * Reads Twilio's form and checks its signature. Null when the request didn't come
 * from Twilio (or Twilio isn't set up), so nobody can fake a customer's reply.
 */
export async function readTwilioForm(request: Request): Promise<Record<string, string> | null> {
  if (!whatsappConfigured) return null;
  // Twilio always posts a form. Anything else (a bot, a scanner, a wrong setting) is
  // refused quietly here, before the signature check, instead of crashing the route.
  if (!(request.headers.get("content-type") ?? "").toLowerCase().includes("application/x-www-form-urlencoded")) return null;
  const form = await request.formData().catch(() => null);
  if (!form) return null;
  const params: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") params[k] = v;
  const url = new URL(request.url);
  const path = `${url.pathname}${url.search}`;
  const urls = [request.url, `${requestOrigin(request)}${path}`];
  return validTwilioSignature(twilioAuthToken(), request.headers.get("x-twilio-signature"), urls, params) ? params : null;
}
