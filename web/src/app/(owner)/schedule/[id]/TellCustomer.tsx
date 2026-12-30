import Link from "next/link";
import type { Dict } from "@/lib/dictionary";
import type { Job } from "@/lib/jobs";
import { formatDay } from "@/lib/dates";
import { customerText } from "@/lib/estimate-text";
import { formatTime, startPassed } from "@/lib/schedule";
import { shareLinks } from "@/lib/share";

/** The day and time for the customer, in their language, ready in the owner's own WhatsApp, texts or email. */
export function TellCustomer({ job, business, address, t }: { job: Job; business: string; address: string; t: Dict }) {
  const customer = job.customer;
  if (!customer || job.status !== "scheduled") return null;
  const words = customerText[customer.language];
  const first = customer.name.trim().split(/\s+/)[0] ?? "";
  const body = words.jobScheduledMessage(first, business, formatDay(job.day, customer.language, "long"), formatTime(job.start_time, customer.language), address);
  const { whatsappHref, smsHref } = shareLinks({ phone: customer.phone, email: "" }, body, "");
  return (
    <section className="card" data-testid="tell-customer">
      <h2 className="font-bold">📣 {t.tellCustomerTitle.replace("{name}", first)}</h2>
      {startPassed(job) ? (
        <p className="mt-1 text-sm font-medium text-amber-900">
          {t.tellCustomerPassed} <Link href={`/schedule/${job.id}/edit`} className="font-semibold text-brand underline">{t.edit}</Link>
        </p>
      ) : (
        <>
          <p className="mt-1 rounded-xl bg-page px-3 py-2 text-sm" lang={customer.language}>{body}</p>
          {customer.phone ? (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <a href={whatsappHref} target="_blank" rel="noreferrer" data-testid="tell-customer-wa"
                className="flex min-h-12 items-center justify-center rounded-[14px] bg-[#25d366] px-2 py-3 text-center font-bold text-white active:bg-[#1da851]">WhatsApp</a>
              <a href={smsHref!} data-testid="tell-customer-sms" className="btn-secondary">{t.sendByText}</a>
            </div>
          ) : (
            <p className="mt-2 text-sm text-muted">{t.noPhoneForText}</p>
          )}
        </>
      )}
    </section>
  );
}
