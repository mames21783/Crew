"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireBusiness } from "@/lib/data";
import { createClient } from "@/lib/supabase/server";
import { cleanReviewLink } from "@/lib/auto-reminders";

/** Saves the switches, how to send (WhatsApp, text, email) and the Google review link. */
export async function saveReminderSettings(formData: FormData) {
  const { business, role } = await requireBusiness();
  if (role !== "owner" && role !== "office") return;
  const reviewLink = cleanReviewLink(String(formData.get("review_link") ?? ""));
  if (reviewLink === null) redirect("/settings/reminders?bad=link");
  const reviews = formData.get("reviews") === "on";
  if (reviews && !reviewLink) redirect("/settings/reminders?bad=nolink");
  const channels = { by_whatsapp: formData.get("by_whatsapp") === "on", by_sms: formData.get("by_sms") === "on", by_email: formData.get("by_email") === "on" };
  if (!channels.by_whatsapp && !channels.by_sms && !channels.by_email) redirect("/settings/reminders?bad=nochannel");
  const supabase = await createClient();
  const row = {
    ...channels,
    business_id: business.id,
    estimates: formData.get("estimates") === "on",
    invoices: formData.get("invoices") === "on",
    appointments: formData.get("appointments") === "on",
    reviews,
    review_link: reviewLink,
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from("reminder_settings").upsert(row, { onConflict: "business_id" });
  if (error) console.error("saveReminderSettings failed", error);
  // Before 0052 has run there are no channel columns yet: save the rest.
  if (error && /by_(whatsapp|sms|email)/.test(error.message)) {
    const rest: Partial<typeof row> = { ...row };
    delete rest.by_whatsapp;
    delete rest.by_sms;
    delete rest.by_email;
    await supabase.from("reminder_settings").upsert(rest, { onConflict: "business_id" });
  }
  revalidatePath("/settings/reminders");
  revalidatePath("/settings");
  redirect("/settings/reminders?saved=1");
}
