"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireBusiness } from "@/lib/data";
import { isDemoViewer } from "@/lib/demo-server";
import { createClient } from "@/lib/supabase/server";

/** An owner (or anyone on their team) writes to Cuadrix. */
export async function sendSupportMessage(formData: FormData) {
  const { business } = await requireBusiness();
  const body = String(formData.get("body") ?? "").trim().slice(0, 4000);
  if (!body) redirect("/help");
  if (await isDemoViewer()) redirect("/help?sent=demo");
  const supabase = await createClient();
  const { error } = await supabase.from("support_tickets").insert({ business_id: business.id, body });
  if (error) {
    console.error("sendSupportMessage failed", error.message);
    redirect("/help?sent=error");
  }
  revalidatePath("/help");
  redirect("/help?sent=1");
}
