"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { readDb, requireBusiness, writeDb } from "@/lib/data";
import { CUSTOMER_SOURCES } from "@/config/sources";
import { getPack } from "@/lib/packs";
import { MAX_CUSTOM_ITEMS, newCustomId, type CustomItem } from "@/lib/custom-items";
import { MAX_IMPORT_CUSTOMERS, splitDuplicates } from "@/lib/import/build";
import { norm } from "@/lib/import/table";
import { recordSwitch } from "@/lib/switch-offer";

export type ImportResult =
  | { ok: true; added: number; skipped: number; full?: number; offer?: string }
  | { ok: false; error: "generic" | "notready" | "empty" | "role" };

const customerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(40),
  email: z.union([z.literal(""), z.email().max(200)]).catch(""),
  address: z.string().trim().max(300),
  notes: z.string().max(2000),
  source: z.enum(["", ...CUSTOMER_SOURCES]).catch(""),
});

const canImport = (role: string) => role === "owner" || role === "office" || role === "support";

/** Adds the customers from a file. Ones the owner already has are skipped. */
export async function importCustomers(rows: unknown, fromApp: string, language: "en" | "es"): Promise<ImportResult> {
  const { business, role } = await requireBusiness();
  if (!canImport(role)) return { ok: false, error: "role" };
  const parsed = z.array(customerSchema).max(MAX_IMPORT_CUSTOMERS).safeParse(rows);
  if (!parsed.success || !parsed.data.length) return { ok: false, error: "empty" };

  // Everyone the owner already has, archived too, so a removed customer doesn't come back.
  const read = await readDb();
  const existing: { name: string; phone: string; email: string; address: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await read.from("customers").select("name, phone, email, address")
      .eq("business_id", business.id).order("id").range(from, from + 999);
    if (error) {
      console.error("importCustomers read failed", error);
      return { ok: false, error: "generic" };
    }
    existing.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const { fresh, dupes } = splitDuplicates(parsed.data, existing);
  if (!fresh.length) return { ok: true, added: 0, skipped: dupes.length };

  const supabase = await writeDb(role, "customers", `imported ${fresh.length} customers${fromApp ? ` from ${fromApp}` : ""}`);
  if (!supabase) return { ok: false, error: "generic" };
  const lang = language === "es" ? "es" : "en";
  let withSource = true;
  let added = 0;
  for (let i = 0; i < fresh.length; i += 500) {
    const chunk = fresh.slice(i, i + 500).map((c) => {
      const row: Record<string, unknown> = { ...c, business_id: business.id, language: lang };
      if (!withSource) delete row.source;
      return row;
    });
    let { error } = await supabase.from("customers").insert(chunk);
    // Before the customer-history setup file (0011), there's no "source" column.
    if (error && (error.code === "PGRST204" || error.code === "42703") && error.message?.includes("source")) {
      withSource = false;
      chunk.forEach((r) => delete r.source);
      ({ error } = await supabase.from("customers").insert(chunk));
    }
    if (error) {
      console.error("importCustomers insert failed", error);
      if (!added) return { ok: false, error: "generic" };
      break;
    }
    added += chunk.length;
  }
  revalidatePath("/customers");
  revalidatePath("/", "layout");
  // Brought customers over from another app: 2 months free on their first plan.
  const offer = (await recordSwitch(business.id, fromApp, added)) ? fromApp : undefined;
  return { ok: true, added, skipped: dupes.length + (fresh.length - added), offer };
}

const itemSchema = z.object({
  name: z.string().trim().min(1).max(80),
  unit: z.string().trim().max(20),
  cents: z.number().int().min(0).max(1_000_000_000),
  kind: z.enum(["material", "labor", "other"]),
});

/** Adds the owner's price list to one trade's "your own items". */
export async function importPrices(items: unknown, packId: string): Promise<ImportResult> {
  const { business, role } = await requireBusiness();
  if (!canImport(role)) return { ok: false, error: "role" };
  if (!business.custom_items_ready) return { ok: false, error: "notready" };
  const pack = getPack(packId);
  const parsed = z.array(itemSchema).max(2000).safeParse(items);
  if (!pack || !parsed.success || !parsed.data.length) return { ok: false, error: "empty" };

  const list: CustomItem[] = [...business.custom_items];
  const have = new Set(list.filter((i) => i.pack === pack.id).map((i) => norm(i.name)));
  let added = 0;
  let skipped = 0;
  let full = 0;
  for (const item of parsed.data) {
    const key = norm(item.name);
    if (have.has(key)) { skipped++; continue; }
    if (list.length >= MAX_CUSTOM_ITEMS) { full++; continue; }
    have.add(key);
    list.push({ id: newCustomId(), pack: pack.id, ...item });
    added++;
  }
  if (added) {
    const supabase = await writeDb(role, "prices", `imported ${added} price-list items into ${pack.id}`);
    if (!supabase) return { ok: false, error: "generic" };
    const { error } = await supabase.from("businesses").update({ custom_items: list }).eq("id", business.id);
    if (error) {
      console.error("importPrices failed", error);
      return { ok: false, error: "generic" };
    }
    revalidatePath("/", "layout");
  }
  return { ok: true, added, skipped, full };
}
