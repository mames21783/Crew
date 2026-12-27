"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireBusiness, writeDb } from "@/lib/data";
import { parseMoney, typedNumber } from "@/lib/money";
import { MATERIALS, PACKS } from "@/lib/packs";
import { MAX_CUSTOM_ITEMS, cleanName, cleanUnit, newCustomId, type CustomItem } from "@/lib/custom-items";
import type { MaterialKind } from "@/lib/packs/types";

const kindOf = (v: FormDataEntryValue | null): MaterialKind => (v === "labor" || v === "other" ? v : "material");

/** The owner's own items after this save: edits, the one they removed, and any new ones typed in. */
function readCustom(formData: FormData, before: CustomItem[]) {
  const removeId = String(formData.get("remove") ?? "");
  const addPack = String(formData.get("add") ?? "");
  const items: CustomItem[] = [];
  for (const item of before) {
    if (item.id === removeId) continue;
    const name = cleanName(formData.get(`ci_${item.id}_name`));
    const cents = parseMoney(String(formData.get(`ci_${item.id}_price`) ?? ""));
    const hasForm = formData.has(`ci_${item.id}_name`);
    items.push(hasForm ? {
      ...item,
      name: name || item.name,
      unit: cleanUnit(formData.get(`ci_${item.id}_unit`)),
      kind: kindOf(formData.get(`ci_${item.id}_kind`)),
      cents: cents ?? item.cents,
    } : item);
  }
  let added = false;
  let missing = false;
  let full = false;
  for (const pack of PACKS) {
    const name = cleanName(formData.get(`new_${pack.id}_name`));
    const rawPrice = String(formData.get(`new_${pack.id}_price`) ?? "").trim();
    const cents = parseMoney(rawPrice);
    if (!name && !rawPrice) {
      // "Add" tapped on an empty row.
      if (addPack === pack.id) missing = true;
      continue;
    }
    if (!name || cents === null) { missing = true; continue; }
    if (items.length >= MAX_CUSTOM_ITEMS) { full = true; continue; }
    items.push({ id: newCustomId(), pack: pack.id, name, unit: cleanUnit(formData.get(`new_${pack.id}_unit`)), kind: kindOf(formData.get(`new_${pack.id}_kind`)), cents });
    added = true;
  }
  return { items, added, removed: Boolean(removeId), missing, full, focus: addPack || before.find((i) => i.id === removeId)?.pack || "" };
}

export async function savePrices(formData: FormData) {
  const { business, role } = await requireBusiness();

  // Only keep numbers that differ from the starting estimates, so better
  // estimates in a future update still reach prices the owner never touched.
  const priceBook: Record<string, number> = {};
  for (const key of Object.keys(MATERIALS)) {
    const raw = String(formData.get(`price_${key}`) ?? "");
    // A price that can't be read keeps the one the owner had.
    const cents = parseMoney(raw) ?? (raw.trim() ? business.price_book[key] ?? null : null);
    if (cents !== null && cents !== MATERIALS[key].cents) priceBook[key] = cents;
  }
  const settings: Record<string, number> = {};
  for (const pack of PACKS) {
    for (const [key, setting] of Object.entries(pack.settings)) {
      const raw = String(formData.get(`setting_${key}`) ?? "").trim();
      const n = typedNumber(raw);
      if (raw !== "" && Number.isFinite(n) && n >= 0 && n <= 100000 && n !== setting.value) settings[key] = n;
    }
  }

  const custom = readCustom(formData, business.custom_items);
  const changesCustom = custom.added || custom.removed || business.custom_items.length > 0;

  const supabase = await writeDb(role, "prices", "saved prices and calculator settings");
  if (!supabase) return;
  const { error } = await supabase
    .from("businesses")
    .update({ price_book: priceBook, calc_settings: settings })
    .eq("id", business.id);
  if (error) {
    console.error("savePrices failed", error);
    redirect("/settings/prices?error=1");
  }
  // Saved on its own, so prices still save if the 0013 database step hasn't been run.
  let customError = "";
  if (changesCustom) {
    if (!business.custom_items_ready) customError = "notready";
    else {
      const res = await supabase.from("businesses").update({ custom_items: custom.items }).eq("id", business.id);
      if (res.error) {
        console.error("save custom items failed", res.error);
        customError = "notready";
      }
    }
  }
  revalidatePath("/", "layout");
  const q = new URLSearchParams({ saved: "1" });
  if (customError) q.set("custom", customError);
  else if (custom.full) q.set("custom", "full");
  else if (custom.missing) q.set("custom", "missing");
  else if (custom.added) q.set("custom", "added");
  else if (custom.removed) q.set("custom", "removed");
  if (custom.focus) q.set("at", custom.focus);
  redirect(`/settings/prices?${q}${custom.focus ? `#pack-${custom.focus}` : ""}`);
}
