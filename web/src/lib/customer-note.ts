import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { customerNote, type CustomerNote } from "@/lib/estimate-steps";

export type NextForCustomer = { note: CustomerNote | null; /** An invoice is waiting to be paid. */ payable: boolean };

/**
 * What really happens next on this job, for the line on the customer's page. Read with the server
 * key, like the signature, because the public invoice call would count as the customer opening it.
 * Null when it can't be read or the estimate isn't accepted: then the page says nothing.
 */
export async function nextForCustomer(kind: "estimate" | "invoice", token: string): Promise<NextForCustomer | null> {
  const db = adminClient();
  if (!db) return null;
  const select = "id, status, total_cents, invoices (status, kind)";
  let query = db.from("estimates").select(select).eq("public_token", token);
  if (kind === "invoice") {
    const { data: invoice } = await db.from("invoices").select("estimate_id").eq("public_token", token).maybeSingle();
    if (!invoice?.estimate_id) return null;
    query = db.from("estimates").select(select).eq("id", invoice.estimate_id);
  }
  const { data: estimate, error } = await query.maybeSingle();
  if (error || !estimate || estimate.status !== "accepted") return null;
  const { data: jobs, error: jobsError } = await db.from("jobs").select("status").eq("estimate_id", estimate.id);
  if (jobsError) return null;
  const invoices = (estimate.invoices ?? []) as { status: string; kind: string }[];
  return {
    note: customerNote(Number(estimate.total_cents), invoices, (jobs ?? []) as { status: string }[]),
    payable: invoices.some((i) => i.status === "open"),
  };
}
