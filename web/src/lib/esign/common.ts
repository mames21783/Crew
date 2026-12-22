// Shared pieces for signing on the phone (no server or browser APIs here,
// so tests and both sides can use them).
import { brand } from "../../config/brand.ts";
import type { Lang } from "../dictionary.ts";

/** "Miguel Ángel Prueba" -> "MÁP". At most 4 letters. */
export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => Array.from(w)[0] ?? "")
    .join("")
    .toLocaleUpperCase("es")
    .slice(0, 4);
}

/** Largest drawn signature we keep (a PNG data URL). */
export const MAX_SIGNATURE_CHARS = 300_000;
const PNG_PREFIX = "data:image/png;base64,";

/** True for an empty string (typed signature only) or a real PNG data URL. */
export function validSignaturePng(value: string): boolean {
  if (value === "") return true;
  if (!value.startsWith(PNG_PREFIX) || value.length > MAX_SIGNATURE_CHARS) return false;
  const b64 = value.slice(PNG_PREFIX.length);
  if (!/^[A-Za-z0-9+/]+=*$/.test(b64)) return false;
  // The first bytes of every PNG file: 89 50 4E 47.
  return b64.startsWith("iVBORw0KGgo");
}

/** The consent to sign electronically (US E-SIGN Act style). Shown above the signature, and kept in the signing record. */
export function esignConsent(lang: Lang, contact: string = brand.contactEmail): string {
  const email = contact.includes("@");
  if (lang === "es") {
    return `Acepto usar firmas e iniciales electrónicas y recibir este documento en forma electrónica. Mi firma electrónica vale igual que mi firma en papel. Puedo pedir una copia en papel gratis o dejar de usar la firma electrónica ${email ? "escribiendo a" : "avisando a"} ${contact}; eso no cambia lo que ya firmé. Necesito un teléfono o computadora con navegador para ver y guardar el PDF.`;
  }
  return `I agree to use electronic signatures and initials and to receive this document electronically. My electronic signature counts the same as my signature on paper. I can ask for a free paper copy, or stop using electronic signatures, by ${email ? "writing to" : "telling"} ${contact}; that doesn't change what I already signed. I need a phone or computer with a web browser to see and save the PDF.`;
}

/** Splits a document's text into sections at blank lines. */
export function sections(body: string): string[] {
  return body.replace(/\r\n?/g, "\n").split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
}

/** "December 20, 2026" / "20 de diciembre de 2026", New York time. */
export function longDate(date: Date, lang: Lang): string {
  return date.toLocaleDateString(lang === "es" ? "es-US" : "en-US", {
    year: "numeric", month: "long", day: "numeric", timeZone: "America/New_York",
  });
}

/** "Dec 20, 2026, 9:41 PM ET" for the signing record. */
export function stampET(iso: string, lang: Lang = "en"): string {
  return `${new Date(iso).toLocaleString(lang === "es" ? "es-US" : "en-US", {
    year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit",
    timeZone: "America/New_York",
  })} ET`;
}

/** Today's date in New York as YYYY-MM-DD. */
export function todayNY(now = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

/** A short, readable kind of device from a browser's user agent, for the signing record. */
export function deviceLabel(ua: string): string {
  if (!ua) return "unknown device";
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android"
    : /Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  const browser = /EdgA?\//.test(ua) ? "Edge" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox"
    : /Safari\//.test(ua) ? "Safari" : "";
  return [browser, os].filter(Boolean).join(" on ") || ua.slice(0, 60);
}
