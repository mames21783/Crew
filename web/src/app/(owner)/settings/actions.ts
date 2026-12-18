"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireBusiness, writeDb } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { TRADES } from "@/config/trades";

export async function updateTrades(formData: FormData) {
  const { business, role } = await requireBusiness();
  const parsed = z.array(z.enum(TRADES)).max(40).safeParse(formData.getAll("trades").map(String));
  if (!parsed.success) redirect("/settings");
  const trades = parsed.data.length ? parsed.data : ["other" as const];
  const supabase = await writeDb(role, "trades", trades.join(", "));
  if (!supabase) return;
  const { error } = await supabase
    .from("businesses")
    .update({ trades, trade: trades[0] })
    .eq("id", business.id);
  if (error) console.error("updateTrades failed", error);
  revalidatePath("/", "layout");
  redirect("/settings?saved=trades");
}

const businessFields = z.object({
  name: z.string().trim().min(1).max(120),
  owner_name: z.string().trim().max(120).default(""),
  phone: z.string().trim().max(40).default(""),
});

/** The business name, owner name and phone can change over time. */
export async function updateBusiness(formData: FormData) {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return;
  const parsed = businessFields.safeParse({
    name: formData.get("name") ?? "",
    owner_name: formData.get("owner_name") ?? "",
    phone: formData.get("phone") ?? "",
  });
  if (!parsed.success) redirect("/settings?error=business");
  const supabase = await createClient();
  const { error } = await supabase.from("businesses").update(parsed.data).eq("id", business.id);
  if (error) {
    console.error("updateBusiness failed", error);
    redirect("/settings?error=business");
  }
  revalidatePath("/", "layout");
  redirect("/settings?saved=business");
}
