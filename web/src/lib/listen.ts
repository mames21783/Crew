import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { clean } from "@/lib/env";
import { listenParts } from "@/lib/listen-parts";
import { speechConfigured } from "@/lib/speech";
import { hasAdminKey } from "@/lib/supabase/admin";

// The natural voice on customers' pages (/e, /i, /s, /j), where nobody is signed in.
// It costs money, so it only reads what our own page wrote: each piece of text goes out
// with a seal made with a server key, and /api/listen refuses anything without it.

type Lang = "es" | "en";

/** Where a customer's link points: its table and secret token. */
export type ListenLink = { kind: "e" | "i" | "s" | "j"; token: string };
/** What a Listen button needs to use the natural voice. */
export type ListenVoice = ListenLink & { parts: { text: string; seal: string }[] };

export const LISTEN_TABLES = { e: "estimates", i: "invoices", s: "customer_documents", j: "jobs" } as const;

const secret = clean(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY, "SUPABASE_SECRET_KEY");

const sealFor = (link: ListenLink, lang: Lang, text: string) =>
  createHmac("sha256", secret).update(JSON.stringify(["listen", link.kind, link.token, lang, text])).digest("hex");

/** Undefined when the voice isn't set up: the button then uses the phone's own. */
export function listenVoice(link: ListenLink, lang: Lang, sentences: string[]): ListenVoice | undefined {
  if (!speechConfigured || !hasAdminKey) return undefined;
  return { ...link, parts: listenParts(sentences).map((text) => ({ text, seal: sealFor(link, lang, text) })) };
}

export function sealed(link: ListenLink, lang: Lang, text: string, seal: string): boolean {
  if (!secret || !/^[0-9a-f]{64}$/.test(seal)) return false;
  return timingSafeEqual(Buffer.from(seal, "hex"), Buffer.from(sealFor(link, lang, text), "hex"));
}

/** One recording per business, voice and text, so listening again costs nothing. */
export const recordingPath = (businessId: string, voice: string, text: string) =>
  `${businessId}/listen/${createHash("sha256").update(JSON.stringify([voice, text])).digest("hex")}.mp3`;
