import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import type { Job } from "@/lib/jobs";
import { formatDayTime } from "@/lib/dates";
import { jobEmailWords, newsKey } from "@/lib/job-email-rules";
import { startPassed } from "@/lib/schedule";
import { shareLinks } from "@/lib/share";
import { emailJobToCustomer } from "../actions";
import { EmailButton } from "./EmailButton";

/**
 * The day and time for the customer, in their language. Cuadrix emails it by itself when the job is
 * scheduled; here the owner sees that it went, or sends it by WhatsApp or text.
 */
export function TellCustomer({ job, business, address, email, link, justSent, canEmail, t, lang }: {
  job: Job; business: string; address: string;
  /** The customer's email address, if there is a good one. */
  email: string | null;
  /** The customer's page for this job, where they can ask for another day. */
  link: string;
  /** Right after tapping an email button: how it went (Told). */
  justSent: string;
  /** Cuadrix can send email (never from a demo). */
  canEmail: boolean;
  t: Dict; lang: Lang;
}) {
  const customer = job.customer;
  if (!customer || job.status !== "scheduled") return null;
  const first = customer.name.trim().split(/\s+/)[0] ?? "";
  const { text } = jobEmailWords("scheduled", { name: customer.name, business, lang: customer.language, job: { ...job, address }, toldFor: "", link });
  const { whatsappHref, smsHref } = shareLinks({ phone: customer.phone, email: "" }, text, "");
  const emailed = job.told_for === newsKey(job) && job.told_at;
  const say = (words: string) => words.replaceAll("{name}", first);
  return (
    <section id="tell-customer" className="card scroll-mt-24" data-testid="tell-customer">
      <h2 className="font-bold">📣 {say(t.tellCustomerTitle)}</h2>
      {startPassed(job) ? (
        <p className="mt-1 text-sm font-medium text-amber-900">
          {t.tellCustomerPassed} <Link href={`/schedule/${job.id}/edit`} className="font-semibold text-brand underline">{t.edit}</Link>
        </p>
      ) : (
        <>
          {emailed ? (
            <>
            <p className="mt-1 text-sm font-semibold text-brand-dark" data-testid="customer-emailed">
              ✓ {say(t.tellCustomerEmailed)} · {formatDayTime(job.told_at!, lang)}
              <span className="block font-normal text-muted">{say(t.tellCustomerAgain)}</span>
            </p>
            {canEmail && email && (
              <form action={emailJobToCustomer} className="mt-2" data-testid="email-again">
                <input type="hidden" name="id" value={job.id} />
                <input type="hidden" name="again" value="1" />
                <p className="text-sm break-words text-muted">✉️ {email} · <Link href={`/customers/${customer.id}/edit`} className="font-semibold text-brand">{t.edit}</Link></p>
                <EmailButton label={t.tellCustomerEmailAgain} sending={t.sending} />
              </form>
            )}
            </>
          ) : canEmail && (email ? (
            <form action={emailJobToCustomer} className="mt-1">
              <input type="hidden" name="id" value={job.id} />
              <p className="text-sm text-muted">{say(t.tellCustomerNotYet)}</p>
              <EmailButton label={`✉️ ${t.tellCustomerEmail}`} sending={t.sending} />
            </form>
          ) : (
            <p className="mt-1 text-sm text-muted">
              {say(t.tellCustomerNoEmail)} <Link href={`/customers/${customer.id}/edit`} className="font-semibold text-brand">{t.tellCustomerAddEmail}</Link>
            </p>
          ))}
          {(justSent === "sent" || justSent === "already") && emailed && <p role="status" className="mt-2 rounded-xl bg-brand-light px-3 py-2 text-sm font-semibold text-brand-dark">✓ {justSent === "sent" ? t.tellCustomerSentNow : t.tellCustomerAlready}</p>}
          {justSent === "failed" && <p role="alert" className="mt-2 text-sm font-medium text-red-600">{t.tellCustomerNotSent}</p>}
          <p className="mt-2 rounded-xl bg-page px-3 py-2 text-sm" lang={customer.language}>{text}</p>
          {customer.phone && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <a href={whatsappHref} target="_blank" rel="noreferrer" data-testid="tell-customer-wa"
                className="flex min-h-12 items-center justify-center rounded-[14px] bg-[#25d366] px-2 py-3 text-center font-bold text-white active:bg-[#1da851]">WhatsApp</a>
              <a href={smsHref!} data-testid="tell-customer-sms" className="btn-secondary text-center">{t.sendByText}</a>
            </div>
          )}
        </>
      )}
    </section>
  );
}
