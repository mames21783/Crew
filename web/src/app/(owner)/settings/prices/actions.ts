"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { parseMoney } from "@/lib/money";
import { MATERIALS, PACKS } from "@/lib/packs";

export async function savePrices(formData: FormData) {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return;

  // Only keep numbers that differ from the starting estimates, so better
  // estimates in a future update still reach prices the owner never touched.
  const priceBook: Record<string, number> = {};
  for (const key of Object.keys(MATERIALS)) {
    const cents = parseMoney(String(formData.get(`price_${key}`) ?? ""));
    if (cents !== null && cents !== MATERIALS[key].cents) priceBook[key] = cents;
  }
  const settings: Record<string, number> = {};
  for (const pack of PACKS) {
    for (const [key, setting] of Object.entries(pack.settings)) {
      const raw = String(formData.get(`setting_${key}`) ?? "").replace(",", ".").trim();
      const n = Number(raw);
      if (raw !== "" && Number.isFinite(n) && n >= 0 && n <= 100000 && n !== setting.value) settings[key] = n;
    }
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
