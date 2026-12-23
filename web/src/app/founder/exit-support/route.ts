import { cookies } from "next/headers";
import { siteOrigin } from "@/lib/origin";
import { safeNext } from "@/lib/next-path";
import { SUPPORT_COOKIE } from "@/lib/support";

/** Leave an owner's app and go back to their page in Cuadrix HQ, or on to `next` (a link that isn't from that business). */
async function exit(next: string | null) {
  const origin = await siteOrigin();
  const id = (await cookies()).get(SUPPORT_COOKIE)?.value ?? "";
  const back = next ?? (/^[0-9a-f-]{36}$/i.test(id) ? `/founder/owners/${id}` : "/founder");
  return new Response(null, {
    status: 303,
    headers: { Location: `${origin}${back}`, "Set-Cookie": `${SUPPORT_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax` },
  });
}

export const GET = () => exit(null);
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  return exit(safeNext(form?.get("next")));
}
