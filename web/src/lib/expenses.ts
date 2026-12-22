import "server-only";
import { readDb, requireBusiness } from "@/lib/data";
import { jobsMissing } from "@/lib/jobs";
import type { ExpenseCategory } from "@/lib/profit";

export type Expense = {
  id: string;
  business_id: string;
  job_id: string | null;
  vendor: string;
  category: ExpenseCategory;
  amount_cents: number;
  spent_on: string;
  note: string;
  receipt_path: string | null;
  crew_member_id: string | null;
  created_at: string;
};

const missing = (error: { code?: string; message?: string } | null) =>
  jobsMissing(error) || Boolean(error && /expenses/.test(error.message ?? "") && /does not exist|schema cache/.test(error.message ?? ""));

/** Expenses, newest first: for a job, or between two days. Empty before 0023 is run. */
export async function listExpenses(filter: { jobId?: string; from?: string; to?: string; jobIds?: string[] }): Promise<Expense[]> {
  const { business } = await requireBusiness();
  const db = await readDb();
  let query = db.from("expenses").select("*").eq("business_id", business.id);
  if (filter.jobId) query = query.eq("job_id", filter.jobId);
  if (filter.jobIds) query = query.in("job_id", filter.jobIds.length ? filter.jobIds : ["00000000-0000-0000-0000-000000000000"]);
  if (filter.from) query = query.gte("spent_on", filter.from);
  if (filter.to) query = query.lte("spent_on", filter.to);
  const { data, error } = await query.order("spent_on", { ascending: false }).order("created_at", { ascending: false }).limit(1000);
  if (error) {
    if (missing(error)) return [];
    throw error;
  }
  return (data ?? []).map((e) => ({ ...e, amount_cents: Number(e.amount_cents) })) as Expense[];
}
