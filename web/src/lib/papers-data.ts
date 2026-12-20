import "server-only";
import { readDb, requireBusiness } from "@/lib/data";
import { sortPapers, totals1099, type Paper, type Person1099 } from "@/lib/papers";
import type { TimeEntry } from "@/lib/hours";
import { nyToIso } from "@/lib/hours";

const missing = (e: { code?: string } | null) => e?.code === "42P01" || e?.code === "PGRST205" || e?.code === "42703";

export async function listPapers(): Promise<Paper[]> {
  const { business } = await requireBusiness();
  const db = await readDb();
  const { data, error } = await db.from("business_papers").select("id, kind, name, number, expires_on, notes").eq("business_id", business.id).limit(500);
  if (error) {
    if (missing(error)) return [];
    throw error;
  }
  return sortPapers(data as Paper[]);
}

export async function getPaper(id: string): Promise<Paper | null> {
  const { business } = await requireBusiness();
  const db = await readDb();
  const { data, error } = await db.from("business_papers").select("id, kind, name, number, expires_on, notes").eq("business_id", business.id).eq("id", id).maybeSingle();
  if (error) return null;
  return data as Paper | null;
}

/** What each person earned in a year from the time clock, and who needs a 1099-NEC. */
export async function yearTotals(year: number) {
  const { business } = await requireBusiness();
  const db = await readDb();
  const [{ data: people, error }, { data: entries }] = await Promise.all([
    db.from("crew_members").select("id, name, hourly_cents, employee, w9_on_file, pay_type, day_cents").eq("business_id", business.id).order("name"),
    db.from("time_entries").select("id, crew_member_id, job_id, clock_in, clock_out").eq("business_id", business.id)
      .gte("clock_in", nyToIso(`${year}-01-01`, "00:00")).lt("clock_in", nyToIso(`${year + 1}-01-01`, "00:00")).limit(20000),
  ]);
  if (error) {
    if (missing(error)) return { ready: false as const, rows: [] };
    throw error;
  }
  return { ready: true as const, rows: totals1099((entries ?? []) as TimeEntry[], (people ?? []) as Person1099[], year) };
}
