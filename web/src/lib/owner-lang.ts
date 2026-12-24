import "server-only";
import { cookies } from "next/headers";
import { isDemoEmail } from "./demo";
import { LANG_COOKIE } from "./i18n";
import { createClient } from "./supabase/server";
import { getSupportSession } from "./support";

/**
 * Remembers the language the owner has the app in, for when there is no screen to ask:
 * a call to the Cuadrix number (0061). Only the owner's own choice counts: not the
 * office's, a demo visitor's or Michael's in admin mode. Never throws.
 */
export async function rememberOwnerLang(picked?: "es" | "en"): Promise<void> {
  try {
    const lang = picked ?? (await cookies()).get(LANG_COOKIE)?.value;
    if (lang !== "es" && lang !== "en") return;
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims;
    if (!claims?.sub || isDemoEmail(claims.email as string | undefined) || (await getSupportSession())) return;
    const { data: member } = await supabase.from("business_members").select("business_id").eq("user_id", claims.sub).eq("role", "owner").limit(1).maybeSingle();
    if (!member) return;
    const { error } = await supabase.from("businesses").update({ app_lang: lang }).eq("id", member.business_id).neq("app_lang", lang);
    if (error) console.error("app language not saved", error.message);
  } catch (error) {
    console.error("app language not saved", error);
  }
}
