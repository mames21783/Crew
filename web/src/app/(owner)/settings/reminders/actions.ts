"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { cleanReviewLink } from "@/lib/auto-reminders";

/** Saves the switches and the Google review link. */
export async function saveReminderSettings(formData: FormData) {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return;
  const reviewLink = cleanReviewLink(String(formData.get("review_link") ?? ""));
  if (reviewLink === null) redirect("/settings/reminders?bad=link");
  const reviews = formData.get("reviews") === "on";
  if (reviews && !reviewLink) redirect("/settings/reminders?bad=nolink");
  const supabase = await createClient();
  const { error } = await supabase.from("reminder_settings").upsert({
    business_id: business.id,
    estimates: formData.get("estimates") === "on",
    invoices: formData.get("invoices") === "on",
    appointments: formData.get("appointments") === "on",
    reviews,
    review_link: reviewLink,
    updated_at: new Date().toISOString(),
  }, { onConflict: "business_id" });
  if (error) console.error("saveReminderSettings failed", error);
  revalidatePath("/settings/reminders");
  revalidatePath("/settings");
  redirect("/settings/reminders?saved=1");
}
