import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import type { EstimateInvoice } from "@/lib/data";
import type { EstimateSteps } from "@/lib/estimate-steps";
import { formatMoney } from "@/lib/money";
import { GuideMark } from "@/components/Guide";
import { createInvoice } from "../../money/actions";

/** Sent, accepted, deposit, paid, scheduled: where this job is, and the one thing to do now. */
export function NextStepCard({ estimateId, totalCents, name, steps, invoice, canAct, depositFailed, invoiceFailed, guided = false, t, lang }: {
  /** From the tutorial, with the pointers on. */
  guided?: boolean;
  estimateId: string;
  totalCents: number;
  /** The customer's first name. */
  name: string;
  steps: EstimateSteps;
  /** The deposit (or whole-job) invoice, once made. */
  invoice?: EstimateInvoice;
  canAct: boolean;
  depositFailed: boolean;
  invoiceFailed: boolean;
  t: Dict;
  lang: Lang;
}) {
  const { next, done, whole } = steps;
  const labels = [t.stepSent, t.stepAccepted, whole ? t.stepInvoice : t.stepDeposit, t.stepPaid, t.stepScheduled];
  const current = done.indexOf(false);
  const say = (text: string) => text.replace("{name}", name || t.customer)
    .replace("{amount}", invoice ? formatMoney(invoice.total_cents, lang) : "");
  const unsent = invoice && !invoice.sent_at;

  return (
    <section className="card mx-4 mt-3" data-testid="next-step" data-step={next}>
      <ol className="isolate flex" aria-label={t.stepsTitle}>
        {labels.map((label, i) => (
          <li key={i} aria-current={i === current ? "step" : undefined} className="relative flex-1 text-center">
            {i > 0 && <span aria-hidden="true" className={`absolute top-3 right-1/2 h-0.5 w-full ${done[i] ? "bg-brand" : "bg-line"}`} />}
            <span aria-hidden="true" className={`relative z-10 mx-auto grid h-6 w-6 place-items-center rounded-full border-2 text-xs font-bold ${
              done[i] ? "border-brand bg-brand text-white" : i === current ? "border-brand bg-white text-brand" : "border-line bg-white text-muted"}`}>
              {done[i] ? "✓" : i + 1}
            </span>
            <span className={`mt-1 block text-[11px] leading-tight ${i === current ? "font-bold text-brand" : done[i] ? "font-semibold" : "text-muted"}`}>{label}</span>
          </li>
        ))}
      </ol>

      {next === "send" && <p className="mt-3 text-sm font-semibold">{t.nextSend}</p>}
      {next === "waitAnswer" && <p className="mt-3 text-sm font-semibold">{say(t.nextWaitAnswer)}</p>}

      {next === "bill" && canAct && (
        <>
          <form action={createInvoice} className="mt-4 space-y-3">
            <h2 className="font-bold">{t.nextDeposit}</h2>
            <input type="hidden" name="$estimate" value={estimateId} />
            <input type="hidden" name="kind" value="deposit" />
            {guided && <GuideMark />}
            <div className="grid grid-cols-3 gap-2">
              {[10, 25, 50].map((pct) => (
                <label key={pct} className="flex cursor-pointer flex-col items-center rounded-xl border border-line p-2 has-checked:border-brand has-checked:bg-brand-light">
                  <input type="radio" name="percent" value={pct} defaultChecked={pct === 25} className="sr-only" />
                  <span className="font-bold">{pct}%</span>
                  <span className="text-xs text-gray-600 tabular-nums">{formatMoney(Math.round((totalCents * pct) / 100), lang)}</span>
                </label>
              ))}
            </div>
            <label className="block text-sm font-semibold text-gray-700">
              {t.depositOther}
              <input name="amount" inputMode="decimal" placeholder="0.00" className="field-input mt-1" />
            </label>
            {depositFailed && <p role="alert" className="text-sm font-medium text-red-600">{t.depositError}</p>}
            <button data-guide="bill" className="btn-primary">💵 {t.createDeposit}</button>
            <p className="text-xs text-gray-500">{t.depositLawHint}</p>
          </form>
          <form action={createInvoice} className="mt-3 border-t border-line pt-3">
            <input type="hidden" name="$estimate" value={estimateId} />
            <p className="text-sm text-gray-600">{t.nextWholeHint}</p>
            <button className="btn-secondary mt-2">{t.createInvoice}</button>
          </form>
        </>
      )}

      {next === "waitPayment" && invoice && (
        <div className="mt-4 space-y-2">
          <h2 className="font-bold">{say(unsent ? t.nextSendInvoice : t.nextWaitPayment)}</h2>
          <p className="text-sm text-gray-600">{t.nextPayFirst}</p>
          {canAct && (
            <>
              <Link href={`/invoices/${invoice.id}`} className={unsent ? "btn-primary" : "btn-secondary"}>
                📤 {unsent ? t.nextSendInvoiceButton : t.nextSendInvoiceAgain}
              </Link>
              <Link href={`/invoices/${invoice.id}?anotar=1#mark-paid`} data-testid="record-payment" className={unsent ? "btn-secondary" : "btn-primary"}>
                ✓ {t.nextRecordPayment}
              </Link>
            </>
          )}
        </div>
      )}

      {next === "bankOnTheWay" && (
        <p className="mt-3 text-sm font-semibold text-blue-800">🏦 {t.bankOnTheWay} {t.nextPayFirst}</p>
      )}

      {next === "schedule" && (
        <div className="mt-4 space-y-2">
          <h2 className="font-bold">✅ {invoice?.status === "paid" ? say(t.nextPaid) : t.nextReady}</h2>
          {canAct && <Link href={`/schedule/new?estimate=${estimateId}`} data-testid="schedule-job" className="btn-primary">📅 {t.jobScheduleIt}</Link>}
        </div>
      )}

      {invoiceFailed && <p role="alert" className="mt-3 text-sm font-medium text-red-600">{t.invoiceError}</p>}
    </section>
  );
}
