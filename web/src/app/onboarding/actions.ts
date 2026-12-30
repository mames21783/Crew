"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getViewer } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { formValues, type FormState } from "@/lib/forms";
import { TRADES, inTradeOrder } from "@/config/trades";
import { REF_COOKIE, linkNewBusiness } from "@/lib/referrals";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  owner_name: z.string().trim().max(120).default(""),
  phone: z.string().trim().max(40).default(""),
  trades: z.array(z.enum(TRADES)).max(40).default([]),
});

export async function createBusiness(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await getViewer(); // must be signed in
  const values = formValues(formData);
  const trades = formData.getAll("trades").map(String);
  values.trades = trades.join(",");
  const parsed = schema.safeParse({ ...values, trades });
  if (!parsed.success) {
    const fieldErrors: Record<string, boolean> = {};
    parsed.error.issues.forEach((i) => (fieldErrors[String(i.path[0])] = true));
    return { fieldErrors, error: "required", values };
  }

  const main = inTradeOrder(parsed.data.trades);
  const supabase = await createClient();
  const lang = formData.get("lang") === "en" ? "en" : "es";
  const { error } = await supabase.rpc("create_business", {
    p_name: parsed.data.name,
    p_owner_name: parsed.data.owner_name,
    p_phone: parsed.data.phone,
    p_trade: main[0] ?? "other",
    p_trades: main.length ? main : ["other"],
    p_owner_language: lang,
  });
  // "already has a business" means a double tap; just continue.
  if (error && error.code !== "23505") {
    console.error("create_business failed", error);
    return { error: "errorGeneric", values };
  }
  // Was this owner referred by a friend? Link them so the friend earns credit.
  const { data: member } = await supabase.from("business_members").select("business_id").eq("user_id", viewer.id).limit(1).maybeSingle();
  if (member?.business_id) {
    const jar = await cookies();
    await linkNewBusiness({
      businessId: member.business_id as string,
      businessName: parsed.data.name,
      businessPhone: parsed.data.phone,
      viewer,
      refCode: jar.get(REF_COOKIE)?.value ?? null,
    });
    jar.delete(REF_COOKIE);
  }
  redirect("/home");
}
