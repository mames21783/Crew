"use server";

import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";

/** The owner messaged the customer (or chose "Done"): hide it from "Para hoy" for a few days. */
export async function markFollowedUp(kind: "estimate" | "invoice", id: string) {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return;
  const supabase = await createClient();
  const { error } = await supabase
    .from(kind === "invoice" ? "invoices" : "estimates")
    .update({ followup_at: new Date().toISOString() })
    .eq("id", id)
    .eq("business_id", business.id);
  if (error) console.error("markFollowedUp failed", error);
  revalidatePath("/home");
  revalidatePath("/today");
}
