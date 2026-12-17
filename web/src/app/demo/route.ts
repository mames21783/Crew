import { type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { isConfigured } from "@/lib/env";
import { DEMO_EMAIL_DOMAIN, cleanDemoText, isDemoEmail } from "@/lib/demo";
import { DEMO_TRADES } from "@/lib/demo-seed";
import { cleanupOldDemos, deleteDemoUser, seedDemoBusiness } from "@/lib/demo-server";
import { stashOwnerSession } from "@/lib/owner-stash-server";

export const maxDuration = 60;

/** Most new demos per hour, so nobody can fill the database. */
const DEMOS_PER_HOUR = 200;

function goTo(path: string) {
  return new Response(null, { status: 303, headers: { Location: path } });
}

/**
 * "Probar demo": opens the real app with a private sample business, no sign-up.
 * /demo?negocio=Luis%20Family%20Construction&dueno=Luis puts the owner's own names on it.
 * Opening the link again on the same phone goes back to the same demo; add &nuevo=1 for a fresh one.
 */
export async function GET(request: NextRequest) {
  const db = adminClient();
  if (!isConfigured || !db) return goTo("/login?error=demo");
  const params = request.nextUrl.searchParams;
  const businessName = cleanDemoText(params.get("negocio")) || "Pintura y Remodelación Demo";
  const ownerName = cleanDemoText(params.get("dueno"), 60) || "Luis";
  const fresh = params.has("nuevo");

  const { data: current } = await (await createClient()).auth.getClaims();
  const email = current?.claims?.email as string | undefined;
  if (current?.claims?.sub) {
    if (isDemoEmail(email) && !fresh) return goTo("/home");
    if (isDemoEmail(email)) {
      // A fresh demo replaces the old one. A real owner put aside earlier stays put aside.
      await deleteDemoUser(db, current.claims.sub);
      await (await createClient()).auth.signOut({ scope: "local" });
    } else {
      // A real owner opening the demo link: put their sign-in aside (never sign it out),
      // so "Volver a mi cuenta" in the demo brings them straight back.
      await stashOwnerSession();
    }
  }
  const supabase = await createClient();

  const recent = await cleanupOldDemos(db);
  if (recent >= DEMOS_PER_HOUR) return goTo("/login?error=demo-busy");

  try {
    const { data: created, error: createError } = await db.auth.admin.createUser({
      email: `${crypto.randomUUID()}@${DEMO_EMAIL_DOMAIN}`,
      email_confirm: true,
      user_metadata: { demo: true },
    });
    if (createError || !created.user?.email) throw createError ?? new Error("no demo user");

    // Sign in on this phone without an email: make a one-time link and use it right here.
    const { data: link, error: linkError } = await db.auth.admin.generateLink({ type: "magiclink", email: created.user.email });
    if (linkError || !link.properties?.hashed_token) throw linkError ?? new Error("no demo link");
    const { error: signInError } = await supabase.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: "magiclink" });
    if (signInError) throw signInError;

    // Set up the business the normal way, as that demo owner.
    const { data: businessId, error: businessError } = await supabase.rpc("create_business", {
      p_name: businessName,
      p_owner_name: ownerName,
      p_phone: "(914) 555-0187",
      p_trade: DEMO_TRADES[0],
      p_owner_language: "es",
      p_trades: DEMO_TRADES,
    });
    if (businessError || !businessId) throw businessError ?? new Error("no demo business");

    await seedDemoBusiness(db, businessId as string);
    return goTo("/home");
  } catch (error) {
    console.error("demo start failed", error);
    return goTo("/login?error=demo");
  }
}
