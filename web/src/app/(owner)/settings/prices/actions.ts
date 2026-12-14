"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { parseMoney } from "@/lib/money";
import { MATERIALS, MATERIAL_KEYS, SETTING_DEFAULTS, type SettingKey } from "@/lib/calculators";

export async function savePrices(formData: FormData) {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return;

  // Only keep numbers that differ from the starting estimates, so better
  // estimates in a future update still reach prices the owner never touched.
  const priceBook: Record<string, number> = {};
  for (const key of MATERIAL_KEYS) {
    const cents = parseMoney(String(formData.get(`price_${key}`) ?? ""));
    if (cents !== null && cents !== MATERIALS[key].cents) priceBook[key] = cents;
  }
  const settings: Record<string, number> = {};
  for (const key of Object.keys(SETTING_DEFAULTS) as SettingKey[]) {
    const raw = String(formData.get(`setting_${key}`) ?? "").replace(",", ".").trim();
    const n = Number(raw);
    if (raw !== "" && Number.isFinite(n) && n >= 0 && n <= 100000 && n !== SETTING_DEFAULTS[key]) settings[key] = n;
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("businesses")
    .update({ price_book: priceBook, calc_settings: settings })
    .eq("id", business.id);
  if (error) {
    console.error("savePrices failed", error);
    redirect("/settings/prices?error=1");
  }
  revalidatePath("/", "layout");
  redirect("/settings/prices?saved=1");
}
