import Link from "next/link";
import { getT } from "@/lib/i18n";
import { fill } from "@/lib/dictionary";
import { isDemoEmail } from "@/lib/demo";
import { ownerIsStashed } from "@/lib/owner-stash-server";
import { getSupportSession } from "@/lib/support";
import { createClient } from "@/lib/supabase/server";
import { NextField } from "./NextField";

type Who = { kind: "nobody" | "demo" | "support" | "account"; name: string };

/** Which account this phone is using right now. Never sends anyone to sign in. */
export async function whoIsHere(): Promise<Who> {
  try {
    const { data } = await (await createClient()).auth.getClaims();
    const claims = data?.claims;
    if (!claims?.sub) return { kind: "nobody", name: "" };
    if (isDemoEmail(claims.email as string | undefined)) return { kind: "demo", name: "" };
    if (await getSupportSession()) return { kind: "support", name: "" };
    return { kind: "account", name: String(claims.email || (claims.phone ? `+${claims.phone}` : "")) };
  } catch {
    return { kind: "nobody", name: "" };
  }
}

/**
 * Shown instead of a bare "404". The usual reason is a link from WhatsApp opened in a browser
 * that is in the demo or in another account, so it offers the way to the right one and then
 * straight to the link. It never says whether the thing exists in some other account.
 */
export async function NotFoundCard({ next }: { next?: string }) {
  const [{ t }, who, stashed] = await Promise.all([getT(), whoIsHere(), ownerIsStashed()]);
  const wrongPlace = who.kind === "demo" || who.kind === "support";
  const title = who.kind === "demo" ? t.lostDemoTitle : who.kind === "support" ? t.lostSupportTitle : t.lostTitle;
  const body = who.kind === "demo" ? (stashed ? t.lostDemoBody : t.lostDemoSignIn)
    : who.kind === "support" ? t.lostSupportBody
    : who.kind === "account" ? t.lostBody
    : t.lostNobody;
  const home = <Link href="/home" className={wrongPlace ? "btn-secondary mt-3" : "btn-primary mt-6"}>{t.lostHome}</Link>;
  return (
    <main className="mx-auto max-w-md px-6 py-12 text-center" data-testid="not-found">
      <p className="text-4xl" aria-hidden="true">🔎</p>
      <h1 className="mt-3 text-xl font-bold">{title}</h1>
      <p className="mt-2 text-[15px] text-gray-700">{body}</p>
      {who.kind === "account" && who.name && (
        <p className="mt-3 text-sm wrap-anywhere text-gray-600">{fill(t.lostSignedInAs, who.name)}</p>
      )}
      {!wrongPlace && home}
      {who.kind !== "nobody" && (
        <form action={who.kind === "support" ? "/founder/exit-support" : "/auth/signout"} method="post">
          <NextField path={next} />
          <button className={wrongPlace ? "btn-primary mt-6" : "btn-secondary mt-3"}>
            {who.kind === "account" ? t.lostSwitch : t.lostToMine}
          </button>
        </form>
      )}
      {wrongPlace && !next && home}
    </main>
  );
}
