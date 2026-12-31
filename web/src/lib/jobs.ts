import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getMembership, getViewer, readDb, requireBusiness } from "@/lib/data";
import type { JobStatus } from "@/lib/schedule";
import { loadTexts } from "@/lib/bilingual";
import { getLang } from "@/lib/i18n";
import { adminClient } from "@/lib/supabase/admin";
import { jobTitle, readTexts } from "@/lib/texts";

export type CrewRole = "office" | "crew_lead" | "worker";

export type CrewMember = {
  id: string;
  business_id: string;
  name: string;
  phone: string;
  role: CrewRole;
  hourly_cents: number;
  /** "daily" = paid day_cents for each day they clock in (0042). Missing before 0042. */
  pay_type?: "hourly" | "daily";
  day_cents?: number;
  user_id: string | null;
  invite_token: string | null;
  invited_at: string | null;
  joined_at: string | null;
  active: boolean;
};

export type Job = {
  id: string;
  business_id: string;
  customer_id: string | null;
  estimate_id: string | null;
  title: string;
  address: string;
  day: string;
  start_time: string | null;
  days: number;
  notes: string;
  status: JobStatus;
  quoted_cents: number;
  started_at: string | null;
  finished_at: string | null;
  /** What the customer was last emailed about this job, and when (0064). Missing before 0064. */
  told_for?: string;
  told_at?: string | null;
  /** The secret in the customer's link to this job, and their request for another day (0066). Missing before 0066. */
  public_token?: string;
  resched_at?: string | null;
  resched_day?: string | null;
  resched_note?: string;
  resched_note_tr?: string;
  resched_note_lang?: string;
  customer: { id: string; name: string; phone: string; address: string; language: "en" | "es" } | null;
  crew: { id: string; name: string }[];
};

const JOB_SELECT = "*, customers (id, name, phone, address, language), job_crew (crew_members (id, name))";

type JobRow = Omit<Job, "customer" | "crew"> & {
  customers: Job["customer"] | Job["customer"][];
  job_crew: { crew_members: { id: string; name: string } | { id: string; name: string }[] | null }[] | null;
};

function toJob(row: JobRow): Job {
  const { customers, job_crew, ...rest } = row;
  const customer = Array.isArray(customers) ? customers[0] ?? null : customers ?? null;
  const crew = (job_crew ?? [])
    .flatMap((c) => (Array.isArray(c.crew_members) ? c.crew_members : c.crew_members ? [c.crew_members] : []))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { ...rest, customer, crew };
}

/** Read with the owner's jobs, so their titles can be shown in the app's language without a second trip. */
const JOB_SELECT_TEXTS = `${JOB_SELECT}, estimates (estimate_texts (texts))`;

/** The owner's jobs, with titles copied from an estimate in the app's language. */
async function ownerJobs(rows: unknown): Promise<Job[]> {
  const lang = await getLang();
  const one = (v: unknown) => (Array.isArray(v) ? v[0] : v) as Record<string, unknown> | null | undefined;
  return (rows as (JobRow & { estimates?: unknown })[]).map(({ estimates, ...row }) => {
    const job = toJob(row as JobRow);
    return { ...job, title: jobTitle(job.title, readTexts(one(one(estimates)?.estimate_texts)?.texts), lang) };
  });
}

/** The crew's jobs, the same way. Crew can't read estimates, so the server reads only the titles, for jobs already shown to be theirs. */
async function crewTitles(jobs: Job[]): Promise<Job[]> {
  const ids = jobs.flatMap((j) => (j.estimate_id ? [j.estimate_id] : []));
  const admin = adminClient();
  if (!ids.length || !admin) return jobs;
  const [lang, texts] = await Promise.all([getLang(), loadTexts(admin as never, ids)]);
  return jobs.map((j) => ({ ...j, title: jobTitle(j.title, texts.get(j.estimate_id ?? ""), lang) }));
}

/** True when the jobs setup file (0021) hasn't been run yet. */
export function jobsMissing(error: { code?: string; message?: string } | null): boolean {
  return Boolean(error && (error.code === "42P01" || error.code === "PGRST205" || /jobs|crew_members/.test(error.message ?? "") && /does not exist|schema cache/.test(error.message ?? "")));
}

/** Jobs that touch the days from..to (inclusive), for owners and office. Empty before 0021 is run. */
export async function listJobs(from: string, to: string): Promise<Job[]> {
  const { business } = await requireBusiness();
  const db = await readDb();
  // A job that started up to 60 days earlier can still run into this range.
  const earliest = new Date(Date.parse(`${from}T12:00:00Z`) - 60 * 86_400_000).toISOString().slice(0, 10);
  const { data, error } = await db.from("jobs").select(JOB_SELECT_TEXTS)
    .eq("business_id", business.id).gte("day", earliest).lte("day", to)
    .order("day").order("start_time", { nullsFirst: false }).limit(500);
  if (error) {
    if (jobsMissing(error)) return [];
    throw error;
  }
  return (await ownerJobs(data)).filter((j) => {
    const last = new Date(Date.parse(`${j.day}T12:00:00Z`) + (j.days - 1) * 86_400_000).toISOString().slice(0, 10);
    return last >= from;
  });
}

export async function getJob(id: string): Promise<Job | null> {
  const { business } = await requireBusiness();
  const db = await readDb();
  const { data, error } = await db.from("jobs").select(JOB_SELECT_TEXTS).eq("business_id", business.id).eq("id", id).maybeSingle();
  if (error) {
    if (error.code === "22P02" || jobsMissing(error)) return null;
    throw error;
  }
  return data ? (await ownerJobs([data]))[0] : null;
}

/** Jobs for a customer or an estimate, newest first. */
export async function jobsFor(filter: { customerId?: string; estimateId?: string }): Promise<Job[]> {
  const { business } = await requireBusiness();
  const db = await readDb();
  let query = db.from("jobs").select(JOB_SELECT_TEXTS).eq("business_id", business.id);
  if (filter.customerId) query = query.eq("customer_id", filter.customerId);
  if (filter.estimateId) query = query.eq("estimate_id", filter.estimateId);
  const { data, error } = await query.order("day", { ascending: false }).limit(50);
  if (error) {
    if (jobsMissing(error)) return [];
    throw error;
  }
  return ownerJobs(data);
}

/** The team roster. Empty before 0021 is run. */
export async function listCrew(includeInactive = false): Promise<CrewMember[]> {
  const { business } = await requireBusiness();
  const db = await readDb();
  let query = db.from("crew_members").select("*").eq("business_id", business.id);
  if (!includeInactive) query = query.eq("active", true);
  const { data, error } = await query.order("name");
  if (error) {
    if (jobsMissing(error)) return [];
    throw error;
  }
  return data as CrewMember[];
}

// ---------- the crew's own view ----------

/** The signed-in crew member's roster row and business. Null for owners and office. */
export const getCrewSelf = cache(async () => {
  const membership = await getMembership();
  if (!membership || (membership.role !== "crew_lead" && membership.role !== "worker")) return null;
  const viewer = await getViewer();
  const supabase = await createClient();
  const { data } = await supabase.from("crew_members").select("*")
    .eq("business_id", membership.business.id).eq("user_id", viewer.id).maybeSingle();
  return { business: membership.business, role: membership.role, member: (data as CrewMember | null) };
});

/** The jobs a crew member is on, from..to. Uses the access rules, so they only get their own. */
export async function crewJobs(from: string, to: string): Promise<Job[]> {
  const self = await getCrewSelf();
  if (!self) return [];
  const supabase = await createClient();
  const earliest = new Date(Date.parse(`${from}T12:00:00Z`) - 60 * 86_400_000).toISOString().slice(0, 10);
  const { data, error } = await supabase.from("jobs").select(JOB_SELECT)
    .eq("business_id", self.business.id).gte("day", earliest).lte("day", to).order("day").limit(200);
  if (error) {
    if (jobsMissing(error)) return [];
    throw error;
  }
  return crewTitles((data as JobRow[]).map(toJob));
}

export async function crewJob(id: string): Promise<Job | null> {
  const self = await getCrewSelf();
  if (!self) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("jobs").select(JOB_SELECT).eq("business_id", self.business.id).eq("id", id).maybeSingle();
  if (error) return null;
  return data ? (await crewTitles([toJob(data as JobRow)]))[0] : null;
}
