import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { jobAddress } from "@/lib/address";
import { EMAIL_COST } from "@/lib/costs";
import { isDemoBusiness } from "@/lib/demo-server";
import { emailConfigured, sendEmail } from "@/lib/email";
import { jobEmailWords, jobNews, newsKey, type JobFacts } from "@/lib/job-email-rules";
import { emailBody, goodEmail } from "@/lib/reminder-channels";
import { spendCeilingReached } from "@/lib/safety";
import { adminClient } from "@/lib/supabase/admin";
import { logUsage } from "@/lib/usage";

export type JobMail = JobFacts & {
  id: string; business_id: string; told_for: string;
  customer: { name: string; email: string; language: "es" | "en" } | null; business: string;
};

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);

/** The job as its email needs it. Null when it can't be read (also before 0064 has run). */
export async function loadJobMail(jobId: string, businessId: string): Promise<JobMail | null> {
  const db = adminClient();
  if (!db) return null;
  const { data, error } = await db.from("jobs")
    .select("id, business_id, customer_id, day, start_time, status, address, told_for, customers (name, email, address, language), businesses (name)")
    .eq("id", jobId).eq("business_id", businessId).maybeSingle();
  if (error || !data) {
    if (error) console.error("job email: job not read", error.message);
    return null;
  }
  const customer = one(data.customers as unknown as (JobMail["customer"] & { address: string }) | null);
  return {
    ...(data as unknown as JobMail), address: jobAddress((data.address as string) ?? "", customer?.address ?? ""), customer,
    business: one(data.businesses as unknown as { name: string } | null)?.name ?? "",
  };
}

/** The owner's sign-in email, or null (many sign in with their phone only). */
export async function ownerEmail(db: SupabaseClient, businessId: string): Promise<string | null> {
  const { data: owner } = await db.from("business_members").select("user_id").eq("business_id", businessId).eq("role", "owner").limit(1).maybeSingle();
  if (!owner) return null;
  const { data } = await db.auth.admin.getUserById(owner.user_id as string).catch(() => ({ data: null }));
  return goodEmail(data?.user?.email);
}

/**
 * Emails the customer what changed about their job (scheduled, moved or canceled), if anything.
 * Never throws: the job is saved either way. What was told is written first, so a double tap can't
 * send twice, and put back if the email fails, so the owner can try again.
 */
export async function tellCustomerByEmail(job: JobMail | null, deleted = false): Promise<void> {
  try {
    const db = adminClient();
    const to = goodEmail(job?.customer?.email);
    if (!job || !db || !to || !emailConfigured || !job.customer) return;
    const news = jobNews(deleted && job.status === "scheduled" ? { ...job, status: "canceled" } : job, job.told_for);
    if (!news || (await isDemoBusiness(job.business_id)) || (await spendCeilingReached(job.business_id))) return;
    if (!deleted) {
      const { data: claimed } = await db.from("jobs").update({ told_for: news === "canceled" ? "" : newsKey(job), told_at: new Date().toISOString() })
        .eq("id", job.id).eq("told_for", job.told_for).select("id");
      if (!claimed?.length) return;
    }
    const lang = job.customer.language === "es" ? "es" : "en";
    const { subject, text } = jobEmailWords(news, { name: job.customer.name, business: job.business, lang, job, toldFor: job.told_for });
    const replyTo = await ownerEmail(db, job.business_id);
    const res = await sendEmail({ to, fromName: job.business, replyTo, subject, ...emailBody({ business: job.business, text, lang, canReply: Boolean(replyTo) }) });
    if (res.ok) await logUsage(job.business_id, "email", 1, Math.round(EMAIL_COST * 1_000_000));
    else if (!deleted) await db.from("jobs").update({ told_for: job.told_for }).eq("id", job.id);
  } catch (error) {
    console.error("job email failed", error);
  }
}
