import "server-only";
import { cookies } from "next/headers";
import { DEMO_DAYS } from "@/lib/demo";
import { hasStash, restorePlan, stashPlan } from "@/lib/owner-stash";

const DAY_SECONDS = 24 * 3600;
const secure = process.env.NODE_ENV === "production";

/** True when this phone has a real owner's sign-in put aside while the demo is open. */
export async function ownerIsStashed(): Promise<boolean> {
  return hasStash((await cookies()).getAll());
}

/** Puts the signed-in owner's session aside (no sign-out on the server) and clears it from this phone. */
export async function stashOwnerSession() {
  const store = await cookies();
  const plan = stashPlan(store.getAll());
  plan.clear.forEach((name) => store.delete(name));
  plan.set.forEach(({ name, value }) =>
    store.set(name, value, { path: "/", httpOnly: true, secure, sameSite: "lax", maxAge: DEMO_DAYS * DAY_SECONDS }));
}

/** Brings the put-aside owner's session back. Returns false if there was none. */
export async function restoreOwnerSession(): Promise<boolean> {
  const store = await cookies();
  const plan = restorePlan(store.getAll());
  plan.clear.forEach((name) => store.delete(name));
  // Same settings Supabase gives its own sign-in cookies.
  plan.set.forEach(({ name, value }) =>
    store.set(name, value, { path: "/", httpOnly: false, secure, sameSite: "lax", maxAge: 400 * DAY_SECONDS }));
  return plan.set.length > 0;
}

/** Forgets any put-aside session (a real sign-out). */
export async function clearOwnerStash() {
  const store = await cookies();
  restorePlan(store.getAll()).clear.forEach((name) => store.delete(name));
}
