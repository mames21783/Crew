import { requireFounder } from "@/lib/founder";
import { siteOrigin } from "@/lib/origin";
import { SUPPORT_COOKIE, SUPPORT_HOURS, logSupportVisit } from "@/lib/support";

/** "Open their app" from Cuadrix HQ: admin mode for this business. */
export async function POST(_request: Request, { params }: RouteContext<"/founder/view/[id]">) {
  const { db } = await requireFounder();
  const { id } = await params;
  const origin = await siteOrigin();
  if (!db || !/^[0-9a-f-]{36}$/i.test(id)) return Response.redirect(`${origin}/founder/owners`, 303);
  const { data } = await db.from("businesses").select("id").eq("id", id).maybeSingle();
  if (!data) return Response.redirect(`${origin}/founder/owners`, 303);

  await logSupportVisit({ businessId: id }, "opened the app");
  const secure = origin.startsWith("https://") ? "; Secure" : "";
  return new Response(null, {
    status: 303,
    headers: {
      Location: `${origin}/home`,
      "Set-Cookie": `${SUPPORT_COOKIE}=${id}; Path=/; Max-Age=${SUPPORT_HOURS * 3600}; HttpOnly; SameSite=Lax${secure}`,
    },
  });
}
