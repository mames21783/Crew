import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { isDemoEmail } from "@/lib/demo";
import { deleteDemoUser } from "@/lib/demo-server";

export async function POST() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  await supabase.auth.signOut();
  // Leaving a demo throws its sample business away.
  const db = adminClient();
  if (db && data?.claims?.sub && isDemoEmail(data.claims.email as string | undefined)) {
    await deleteDemoUser(db, data.claims.sub).catch((error) => console.error("demo delete failed", error));
  }
  return new Response(null, { status: 303, headers: { Location: "/login" } });
}
