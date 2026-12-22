"use server";

import { getCustomer, getViewer, requireBusiness } from "@/lib/data";
import { startCall, type StartProblem } from "@/lib/calls";
import { isDemoViewer } from "@/lib/demo-server";
import { getT } from "@/lib/i18n";
import { siteOrigin } from "@/lib/origin";
import { adminClient } from "@/lib/supabase/admin";

export type CallState = { problem: StartProblem | "demo" | null; ringing: boolean };

/** "Call with translator": rings the owner's own phone, then the customer's. Never in admin mode. */
export async function startTranslatedCall(_prev: CallState, form: FormData): Promise<CallState> {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return { problem: "config", ringing: false };
  if (await isDemoViewer()) return { problem: "demo", ringing: false };
  const db = adminClient();
  const customer = await getCustomer(String(form.get("$customer") ?? ""));
  const you = String(form.get("$you") ?? "");
  const ownerLang = you === "es" || you === "en" ? you : (await getT()).lang;
  if (!db || !customer || customer.archived) return { problem: "other", ringing: false };
  try {
    const out = await startCall(db, { business, customer, userId: (await getViewer()).id, origin: await siteOrigin(), ownerLang });
    return out.ok ? { problem: null, ringing: true } : { problem: out.problem, ringing: false };
  } catch (error) {
    console.error("startTranslatedCall failed", error);
    return { problem: "other", ringing: false };
  }
}
