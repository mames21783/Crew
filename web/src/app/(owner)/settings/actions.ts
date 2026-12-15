"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { TRADES } from "@/config/trades";

export async function updateTrades(formData: FormData) {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return;
  const parsed = z.array(z.enum(TRADES)).max(40).safeParse(formData.getAll("trades").map(String));
  if (!parsed.success) redirect("/settings");
  const trades = parsed.data.length ? parsed.data : ["other" as const];
  const supabase = await createClient();
  const { error } = await supabase
    .from("businesses")
    .update({ trades, trade: trades[0] })
    .eq("id", business.id);
  if (error) console.error("updateTrades failed", error);
  revalidatePath("/", "layout");
  redirect("/settings?saved=trades");
}
