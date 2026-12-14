import "server-only";
import { cookies } from "next/headers";
import { dict, type Lang } from "./dictionary";

export const LANG_COOKIE = "lang";

/** The owner's chosen language. Spanish unless they switched to English. */
export async function getLang(): Promise<Lang> {
  const value = (await cookies()).get(LANG_COOKIE)?.value;
  return value === "en" ? "en" : "es";
}

export async function getT() {
  const lang = await getLang();
  return { lang, t: dict[lang] };
}
