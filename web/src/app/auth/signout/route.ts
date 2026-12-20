import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { isDemoEmail } from "@/lib/demo";
import { deleteDemoUser } from "@/lib/demo-server";
import { clearOwnerStash, restoreOwnerSession } from "@/lib/owner-stash-server";
import { forgetThisPhone } from "@/lib/push-device";

export async function POST() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const demo = Boolean(data?.claims?.sub && isDemoEmail(data.claims.email as string | undefined));
  // This phone stops getting notifications for the account that is leaving.
  await forgetThisPhone();
  // "local" signs out this phone only. Supabase's default ("global") would also sign the
  // owner out on every other phone and computer they use.
  await supabase.auth.signOut({ scope: "local" });
  if (!demo) {
    await clearOwnerStash();
    return new Response(null, { status: 303, headers: { Location: "/login" } });
  }
  // Leaving a demo throws its sample business away.
  const db = adminClient();
  if (db) await deleteDemoUser(db, data!.claims.sub).catch((error) => console.error("demo delete failed", error));
  // If the owner's own account was put aside when they opened the demo, go back to it.
  const back = await restoreOwnerSession();
  return new Response(null, { status: 303, headers: { Location: back ? "/home" : "/login" } });
}
