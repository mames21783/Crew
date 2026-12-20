import "server-only";
import { createClient } from "@/lib/supabase/server";
import { readDb, requireBusiness } from "@/lib/data";
import { getCrewSelf, jobsMissing } from "@/lib/jobs";
import type { TimeEntry } from "@/lib/hours";

export type TimeEntryRow = TimeEntry & {
  out_lat: number | null;
  out_lng: number | null;
  note: string;
};

const missing = (error: { code?: string; message?: string } | null) =>
  jobsMissing(error) || Boolean(error && /time_entries/.test(error.message ?? "") && /does not exist|schema cache/.test(error.message ?? ""));

/** Shifts that started between two instants, for owners and office. Empty before 0022 is run. */
export async function listEntries(fromIso: string, toIso: string): Promise<TimeEntryRow[]> {
  const { business } = await requireBusiness();
  const db = await readDb();
  const { data, error } = await db.from("time_entries").select("*").eq("business_id", business.id)
    .gte("clock_in", fromIso).lt("clock_in", toIso).order("clock_in").limit(2000);
  if (error) {
    if (missing(error)) return [];
    throw error;
  }
  return data as TimeEntryRow[];
}

/** Everyone clocked in right now. */
export async function openEntries(): Promise<TimeEntryRow[]> {
  const { business } = await requireBusiness();
  const db = await readDb();
  const { data, error } = await db.from("time_entries").select("*").eq("business_id", business.id).is("clock_out", null);
  if (error) {
    if (missing(error)) return [];
    throw error;
  }
  return data as TimeEntryRow[];
}

/** Every shift on a job, for its labor cost. */
export async function entriesForJob(jobId: string): Promise<TimeEntryRow[]> {
  const { business } = await requireBusiness();
  const db = await readDb();
  const { data, error } = await db.from("time_entries").select("*").eq("business_id", business.id).eq("job_id", jobId);
  if (error) {
    if (missing(error)) return [];
    throw error;
  }
  return data as TimeEntryRow[];
}

/** The signed-in crew member's open shift and the shifts of the last `days` days. Null before 0022 is run. */
export async function myClock(days = 7) {
  const fromIso = new Date(Date.now() - days * 86_400_000).toISOString();
  const self = await getCrewSelf();
  if (!self?.member) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("time_entries").select("*")
    .eq("crew_member_id", self.member.id).or(`clock_out.is.null,clock_in.gte.${fromIso}`).order("clock_in", { ascending: false }).limit(100);
  if (error) return null;
  const entries = data as TimeEntryRow[];
  return { member: self.member, open: entries.find((e) => !e.clock_out) ?? null, entries };
}
