import { cookies } from "next/headers";
import { siteOrigin } from "@/lib/origin";
import { SUPPORT_COOKIE } from "@/lib/support";

/** Leave an owner's app and go back to their page in Cuadrix HQ. */
async function exit() {
  const origin = await siteOrigin();
  const id = (await cookies()).get(SUPPORT_COOKIE)?.value ?? "";
  const back = /^[0-9a-f-]{36}$/i.test(id) ? `/founder/owners/${id}` : "/founder";
  return new Response(null, {
    status: 303,
    headers: { Location: `${origin}${back}`, "Set-Cookie": `${SUPPORT_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax` },
  });
}

export const GET = exit;
export const POST = exit;
