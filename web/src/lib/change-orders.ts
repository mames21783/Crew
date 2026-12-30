// What change orders do to a job's price, the same way everywhere. Pure, so it can be tested.
// Rule: a change counts only once the customer signed it (0062 bills it the same way).

export type ChangeOrder = { status: string; amount_cents: number | null };

/** Signed by the customer; the owner's signature may still be missing. */
export const isSignedChange = (c: Pick<ChangeOrder, "status">) => c.status === "signed" || c.status === "complete";

/** What the signed change orders add to (or take off) the job. */
export const signedChangeCents = (changes: ChangeOrder[]) =>
  changes.filter(isSignedChange).reduce((sum, c) => sum + Number(c.amount_cents ?? 0), 0);

/** The job's price now. Change orders belong to an accepted estimate; an open one shows its own total. */
export function jobTotal(e: { status: string; total_cents: number; changes?: ChangeOrder[] }): number {
  return e.status === "accepted" ? Math.max(e.total_cents + signedChangeCents(e.changes ?? []), 0) : e.total_cents;
}

export type ChangeLine = { state: "sent" | "signed" | "complete"; count: number; cents: number };

/** The lines under an estimate in the list: what needs the owner first, then what waits for the customer, then finished. */
export function changeLines(e: { status: string; changes?: ChangeOrder[] }): ChangeLine[] {
  if (e.status !== "accepted") return [];
  return (["signed", "sent", "complete"] as const).flatMap((state) => {
    const some = (e.changes ?? []).filter((c) => c.status === state);
    return some.length ? [{ state, count: some.length, cents: some.reduce((sum, c) => sum + Number(c.amount_cents ?? 0), 0) }] : [];
  });
}
