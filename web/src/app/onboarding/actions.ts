"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getViewer } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { formValues, type FormState } from "@/lib/forms";
import { TRADES } from "@/config/trades";

const schema = z.object({
  name: z.string().trim().min(1).max(120),
  owner_name: z.string().trim().max(120).default(""),
  phone: z.string().trim().max(40).default(""),
  trades: z.array(z.enum(TRADES)).max(40).default([]),
});

export async function createBusiness(_prev: FormState, formData: FormData): Promise<FormState> {
  await getViewer(); // must be signed in
  const values = formValues(formData);
  const trades = formData.getAll("trades").map(String);
  values.trades = trades.join(",");
  const parsed = schema.safeParse({ ...values, trades });
  if (!parsed.success) {
    const fieldErrors: Record<string, boolean> = {};
    parsed.error.issues.forEach((i) => (fieldErrors[String(i.path[0])] = true));
    return { fieldErrors, error: "required", values };
  }

  const supabase = await createClient();
  const lang = formData.get("lang") === "en" ? "en" : "es";
  const { error } = await supabase.rpc("create_business", {
    p_name: parsed.data.name,
    p_owner_name: parsed.data.owner_name,
    p_phone: parsed.data.phone,
    p_trade: parsed.data.trades[0] ?? "other",
    p_trades: parsed.data.trades.length ? parsed.data.trades : ["other"],
    p_owner_language: lang,
  });
  // "already has a business" means a double tap; just continue.
  if (error && error.code !== "23505") {
    console.error("create_business failed", error);
    return { error: "errorGeneric", values };
  }
  redirect("/home");
}
