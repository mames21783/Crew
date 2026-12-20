import type { Metadata } from "next";
import { brand } from "@/config/brand";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { getT } from "@/lib/i18n";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { isInviteToken } from "@/lib/crew-rules";
import { acceptInvite, signInToJoin } from "./actions";

export const metadata: Metadata = { title: "Cuadrix", robots: { index: false, follow: false } };

/** The invite link a crew member gets on WhatsApp: join the owner's team in Cuadrix. */
export default async function JoinPage({ params, searchParams }: PageProps<"/unirse/[token]">) {
  const { token } = await params;
  const error = (await searchParams).error;
  const { t, lang } = await getT();
  const db = adminClient();
  const { data: invite } = isInviteToken(token) && db
    ? await db.from("crew_members").select("name, role, active, businesses (name)").eq("invite_token", token).maybeSingle()
    : { data: null };
  const business = invite ? (Array.isArray(invite.businesses) ? invite.businesses[0] : invite.businesses) as { name: string } | null : null;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const signedIn = Boolean(claims?.claims?.sub);

  return (
    <main className="mx-auto max-w-md px-5 pt-[max(env(safe-area-inset-top),2rem)] pb-10">
      <div className="flex items-center justify-between">
        <span className="text-2xl font-extrabold tracking-tight text-brand">{brand.name}</span>
        <LanguageSwitch lang={lang} />
      </div>
      <div className="card mt-6 space-y-3 text-center">
        {!invite || !invite.active || !business ? (
          <>
            <p className="text-3xl" aria-hidden="true">🔗</p>
            <p className="font-bold">{t.joinGone}</p>
            <p className="text-sm text-muted">{t.joinGoneSub}</p>
          </>
        ) : (
          <>
            <p className="text-3xl" aria-hidden="true">👷</p>
            <h1 className="text-xl font-bold">{t.joinTitle.replace("{business}", business.name)}</h1>
            <p className="text-sm text-gray-700">{t.joinIntro.replace("{name}", invite.name.split(" ")[0])}</p>
            {error === "other" && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{t.joinOtherBusiness}</p>}
            {error === "1" && <p className="text-sm text-red-600">{t.errorGeneric}</p>}
            <form action={signedIn ? acceptInvite : signInToJoin}>
              <input type="hidden" name="token" value={token} />
              <button className="btn-primary w-full">{signedIn ? t.joinButton : t.joinSignIn}</button>
            </form>
            {!signedIn && <p className="text-xs text-muted">{t.joinSignInHelp}</p>}
          </>
        )}
      </div>
    </main>
  );
}
