// The link Michael sends a new owner: cuadrix.app/hola?dueno=Luis&negocio=Luis%20Family%20Construction
// The names greet them on the welcome page and are already filled in when they set up the business.
import { cleanDemoText } from "./demo.ts";

export const START_COOKIE = "cx-start";

export type StartNames = { owner: string; business: string };

/** The names in the link, or empty ones. */
export function startNames(owner: string | null | undefined, business: string | null | undefined): StartNames {
  return { owner: cleanDemoText(owner, 60), business: cleanDemoText(business, 80) };
}

export function packStart(names: StartNames): string {
  return encodeURIComponent(JSON.stringify([names.owner, names.business]));
}

/** Whatever is in the cookie, made safe again: the person can change it. */
export function readStart(value: string | undefined): StartNames {
  try {
    const [owner, business] = JSON.parse(decodeURIComponent(value ?? "")) as unknown[];
    return startNames(typeof owner === "string" ? owner : "", typeof business === "string" ? business : "");
  } catch {
    return { owner: "", business: "" };
  }
}

/** The invite link, in the owner's language. */
export function inviteLink(origin: string, names: StartNames, lang: "es" | "en"): string {
  const p = new URLSearchParams();
  if (names.owner) p.set("dueno", names.owner);
  if (names.business) p.set("negocio", names.business);
  p.set("lang", lang);
  // WhatsApp keeps %20 as part of the link; a "+" reads oddly.
  return `${origin}/hola?${p.toString().replace(/\+/g, "%20")}`;
}

/** The WhatsApp message that goes with it. */
export function inviteMessage(names: StartNames, lang: "es" | "en", link: string): string {
  const name = names.owner.split(" ")[0];
  return lang === "es"
    ? `Hola${name ? ` ${name}` : ""}. Este es tu enlace para empezar con Cuadrix, la app para tu negocio, en español. Tócalo y te guía paso a paso, también en voz alta. La prueba es gratis y no pedimos tarjeta.\n\n${link}`
    : `Hi${name ? ` ${name}` : ""}. This is your link to get started with Cuadrix, the app for your business. Tap it and it guides you step by step, out loud too. The pilot is free and we don't ask for a card.\n\n${link}`;
}
