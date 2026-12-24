"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { LANG_COOKIE } from "@/lib/i18n";
import { rememberOwnerLang } from "@/lib/owner-lang";

/** Switch the owner's screens between Spanish and English. */
export async function setLanguage(lang: "es" | "en") {
  const value = lang === "en" ? "en" : "es";
  (await cookies()).set(LANG_COOKIE, value, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  after(() => rememberOwnerLang(value));
  revalidatePath("/", "layout");
}
