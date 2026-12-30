// The path of a job: sent, accepted, deposit invoice, paid, scheduled.
// Rule (Michael, Dec 30 2026): a job from an estimate is not scheduled before its deposit
// (or the whole job, when there is no deposit) is paid, online or noted by the owner.

type Inv = { status: string; kind: string };
type JobLike = { status: string };

/** What has to happen now. "done" = on the schedule (or already worked). */
export type NextStep = "send" | "waitAnswer" | "bill" | "waitPayment" | "bankOnTheWay" | "schedule" | "done";

export type EstimateSteps = {
  next: NextStep;
  /** sent, accepted, invoiced, paid, scheduled */
  done: [boolean, boolean, boolean, boolean, boolean];
  /** True when the whole job was billed at once instead of a deposit. */
  whole: boolean;
};

/** The money that lets the job go on the schedule has come in. A free job has nothing to wait for. */
export function paidToSchedule(totalCents: number, invoices: Inv[]): boolean {
  return totalCents === 0 || invoices.some((i) => i.status === "paid");
}

export function estimateSteps(status: string, totalCents: number, invoices: Inv[], jobs: JobLike[]): EstimateSteps {
  const live = invoices.filter((i) => i.status !== "void");
  const accepted = status === "accepted";
  const sent = accepted || status === "sent";
  const paid = accepted && paidToSchedule(totalCents, live);
  const invoiced = accepted && (live.length > 0 || paid);
  const scheduled = accepted && jobs.some((j) => j.status !== "canceled");
  const next: NextStep = !sent ? "send"
    : !accepted ? "waitAnswer"
      : !invoiced ? "bill"
        : !paid ? (live.some((i) => i.status === "processing") ? "bankOnTheWay" : "waitPayment")
          : scheduled ? "done" : "schedule";
  return { next, done: [sent, accepted, invoiced, paid, scheduled], whole: live.some((i) => i.kind === "full") };
}

/** The line the customer reads after accepting: always what really happens next, or nothing. */
export type CustomerNote =
  | "nextInvoice" | "nextPay" | "nextBank" | "nextSchedule" | "nextScheduled" | "nextScheduleFree"
  // The whole job billed at once: it may be a job already finished, so nothing about scheduling.
  | "nextPayWhole" | "nextBankWhole" | "nextPaidWhole";

export function customerNote(totalCents: number, invoices: Inv[], jobs: JobLike[]): CustomerNote | null {
  const active = jobs.filter((j) => j.status !== "canceled");
  if (active.some((j) => j.status !== "scheduled")) return null; // the work began: nothing left to announce
  if (active.length) return "nextScheduled";
  if (totalCents === 0) return "nextScheduleFree";
  const { next, whole } = estimateSteps("accepted", totalCents, invoices, []);
  if (next === "bill") return "nextInvoice";
  if (next === "waitPayment") return whole ? "nextPayWhole" : "nextPay";
  if (next === "bankOnTheWay") return whole ? "nextBankWhole" : "nextBank";
  return whole ? "nextPaidWhole" : "nextSchedule";
}
