import "server-only";
import { cookies } from "next/headers";
import { adminClient } from "@/lib/supabase/admin";

/** Remembers which push token belongs to this phone, so its sign-out can remove it. */
export const PUSH_COOKIE = "cx_push";

/** This phone stops getting the signed-out person's notifications. */
export async function forgetThisPhone() {
  const jar = await cookies();
  const token = jar.get(PUSH_COOKIE)?.value;
  if (!token) return;
  jar.delete(PUSH_COOKIE);
  const db = adminClient();
  if (db) await db.from("push_devices").delete().eq("token", token).then(({ error }) => { if (error) console.error("push forget failed", error.message); });
}
