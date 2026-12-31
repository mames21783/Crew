import { SupportLocked } from "../../SupportLocked";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getInvoice, getPaymentSetup, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { feeBreakdown, MIN_ONLINE_PAYMENT_CENTS } from "@/lib/fees";
import { customerText } from "@/lib/estimate-text";
import { siteOrigin } from "@/lib/origin";
import { shareLinks } from "@/lib/share";
import { paymentsConfigured } from "@/lib/stripe";
import { isDemoViewer } from "@/lib/demo-server";
import { Guide, GuideMark } from "@/components/Guide";
import { voiceConfigured } from "@/lib/voice";
import { afterChapter } from "@/lib/tutorial-server";
import { PageHeader } from "@/components/PageHeader";
import { ShareButtons } from "../../estimates/[id]/ShareButtons";
import { InvoiceStatusBadge, methodLabel } from "../../money/InvoiceList";
import { markInvoicePaid, markInvoiceUnpaid } from "../../money/actions";
import { DeleteInvoiceButton } from "./DeleteInvoiceButton";
import { formatDay } from "@/lib/dates";
import { jobsFor } from "@/lib/jobs";
import { whatsappConfigured } from "@/lib/whatsapp";

function formatDate(iso: string, lang: "es" | "en") {
  return formatDay(iso, lang);
}

export default async function InvoicePage({ params, searchParams }: PageProps<"/invoices/[id]">) {
  if ((await requireBusiness()).role === "support") return <SupportLocked what="This invoice" />;
  const { id } = await params;
  const query = await searchParams;
  const waProblem = String(query.wa ?? "");
  const { t, lang } = await getT();
  const guide = query.guia === "1";
  const seen = query.visto === "1";
  const [{ business }, invoice, setup] = await Promise.all([requireBusiness(), getInvoice(id), getPaymentSetup()]);
  if (!invoice) notFound();

  const customer = invoice.customers;
  const url = `${await siteOrigin()}/i/${invoice.public_token}`;
  const words = customerText[customer?.language ?? "en"];
  const firstName = customer?.name.trim().split(/\s+/)[0] ?? "";
  const body = words.invoiceTextMessage(firstName, business.name, url);
  const { smsHref, whatsappHref, mailHref } = shareLinks(customer, body, words.invoiceEmailSubject(business.name, invoice.number));

  const onlineReady = (paymentsConfigured || (await isDemoViewer())) && Boolean(setup?.charges_enabled) && invoice.total_cents >= MIN_ONLINE_PAYMENT_CENTS;
  const card = feeBreakdown(invoice.total_cents, "card");
  const bank = feeBreakdown(invoice.total_cents, "bank");
  const paidOnline = invoice.status === "paid" && (invoice.paid_method === "card" || invoice.paid_method === "bank");
  const paidByHand = invoice.status === "paid" && !paidOnline;
  const money = (c: number) => formatMoney(c, lang);
  // Paid, so the job can go on the schedule (unless it's there already).
  const canSchedule = invoice.status === "paid" && invoice.kind !== "balance" && Boolean(invoice.estimate_id)
    && !(await jobsFor({ estimateId: invoice.estimate_id! }).catch(() => [])).some((j) => j.status !== "canceled");

  const next = guide && invoice.status === "paid" ? await afterChapter("paid") : "/learn";

  return (
    <main className="pb-6">
      {guide && invoice.status === "open" && <Guide kind={seen ? "pay" : "invoice"} t={t} lang={lang} serverVoice={voiceConfigured} />}
      <PageHeader title={`${t.invoiceNo}${invoice.number}`} backHref="/money" backLabel={t.back} />

      {guide && invoice.status === "open" && !seen && (
        <div className="mx-4 mb-3"><Link href={`/i/${invoice.public_token}?practica=1`} data-guide="see" className="btn-primary">👀 {t.tutSeeInvoice}</Link></div>
      )}
      {guide && invoice.status === "paid" && (
        <div className="mx-4 mb-3"><Link href={next} data-testid="tutorial-next" className="btn-primary">{t.tutNext} →</Link></div>
      )}

      <div className="card mx-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {customer && (
              <Link href={`/customers/${customer.id}`} className="block truncate text-lg font-bold text-brand">{customer.name}</Link>
            )}
            {invoice.kind !== "full" && (
              <p className="text-sm font-semibold text-amber-800">{invoice.kind === "deposit" ? t.kindDeposit : t.kindBalance}</p>
            )}
            {invoice.title && <p className="text-gray-700">{invoice.title}</p>}
          </div>
          <InvoiceStatusBadge status={invoice.status} t={t} />
        </div>
        {invoice.status === "paid" && invoice.paid_at && (
          <p className="mt-2 text-sm font-semibold text-brand-dark">
            {t.paidWith} {methodLabel(invoice.paid_method, t)} · {formatDate(invoice.paid_at, lang)}
            {invoice.paid_note && <span className="block font-normal text-gray-600">{invoice.paid_note}</span>}
          </p>
        )}
        {invoice.status === "processing" && <p className="mt-2 text-sm text-blue-800">🏦 {t.bankOnTheWay}</p>}
        {invoice.status === "open" && invoice.viewed_at && (
          <p className="mt-2 text-sm text-gray-600">{t.viewedByCustomer} · {formatDate(invoice.viewed_at, lang)}</p>
        )}
        {invoice.estimate_id && (
          <Link href={`/estimates/${invoice.estimate_id}`} className="mt-2 block text-sm font-semibold text-brand">
            {t.estimates} →
          </Link>
        )}
      </div>

      {canSchedule && (
        <div className="mx-4 mt-3">
          <Link href={`/schedule/new?estimate=${invoice.estimate_id}`} data-testid="schedule-job" className="btn-primary">📅 {t.jobScheduleIt}</Link>
        </div>
      )}

      <ul className="card mx-4 mt-3 divide-y divide-gray-100 py-1">
        {invoice.invoice_items.map((item) => (
          <li key={item.id} className="flex gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="whitespace-pre-wrap">{item.description}</p>
              {item.quantity !== 1 && (
                <p className="text-sm text-gray-500 tabular-nums">{item.quantity} × {money(item.unit_price_cents)}</p>
              )}
            </div>
            <p className="font-semibold tabular-nums">{money(Math.round(item.quantity * item.unit_price_cents))}</p>
          </li>
        ))}
      </ul>

      <dl className="card mx-4 mt-3 space-y-1">
        {(invoice.tax_cents > 0 || invoice.discount_cents > 0) && (
          <div className="flex justify-between text-gray-600"><dt>{t.subtotal}</dt><dd className="tabular-nums">{money(invoice.subtotal_cents)}</dd></div>
        )}
        {invoice.discount_cents > 0 && (
          <div className="flex justify-between text-brand-dark"><dt>{t.discount}</dt><dd className="tabular-nums">−{money(invoice.discount_cents)}</dd></div>
        )}
        {invoice.tax_cents > 0 && (
          <div className="flex justify-between text-gray-600"><dt>{t.tax} ({invoice.tax_percent}%)</dt><dd className="tabular-nums">{money(invoice.tax_cents)}</dd></div>
        )}
        {invoice.kind === "balance" && invoice.deposit_cents > 0 && (
          <>
            <div className="flex justify-between text-gray-600"><dt>{t.jobTotal}</dt><dd className="tabular-nums">{money(invoice.total_cents + invoice.deposit_cents)}</dd></div>
            <div className="flex justify-between text-brand-dark"><dt>{t.lessDeposit}</dt><dd className="tabular-nums">−{money(invoice.deposit_cents)}</dd></div>
          </>
        )}
        <div className="flex justify-between text-xl font-bold">
          <dt>{invoice.kind === "balance" ? t.balanceDue : t.total}</dt><dd className="tabular-nums">{money(invoice.total_cents)}</dd>
        </div>
      </dl>

      {paidOnline && invoice.stripe_fee_cents != null && (
        <dl className="card mx-4 mt-3 space-y-1 text-sm">
          <div className="flex justify-between text-gray-600"><dt>Stripe</dt><dd className="tabular-nums">−{money(invoice.stripe_fee_cents)}</dd></div>
          {invoice.platform_fee_cents > 0 && (
            <div className="flex justify-between text-gray-600"><dt>{t.feesCuadrix}</dt><dd className="tabular-nums">−{money(invoice.platform_fee_cents)}</dd></div>
          )}
          <div className="flex justify-between font-bold">
            <dt>{t.feesActual}</dt>
            <dd className="tabular-nums">{money(invoice.total_cents - invoice.stripe_fee_cents - invoice.platform_fee_cents)}</dd>
          </div>
        </dl>
      )}

      {invoice.status === "open" && onlineReady && (
        <section className="card mx-4 mt-3">
          <h2 className="text-sm font-bold">{t.feesTitle}</h2>
          <table className="mt-2 w-full text-sm tabular-nums">
            <thead>
              <tr className="text-xs text-muted">
                <th className="text-left font-semibold"></th>
                <th className="text-right font-semibold">💳 {t.feesCard}</th>
                {setup?.bank_enabled && <th className="text-right font-semibold">🏦 {t.feesBank}</th>}
              </tr>
            </thead>
            <tbody className="text-gray-600">
              <tr>
                <td>Stripe</td>
                <td className="text-right">−{money(card.stripe)}</td>
                {setup?.bank_enabled && <td className="text-right">−{money(bank.stripe)}</td>}
              </tr>
              <tr>
                <td>{t.feesCuadrix}</td>
                <td className="text-right">−{money(card.cuadrix)}</td>
                {setup?.bank_enabled && <td className="text-right">{money(bank.cuadrix)}</td>}
              </tr>
              <tr className="font-bold text-gray-900">
                <td>{t.feesYouGet}</td>
                <td className="text-right">{money(card.net)}</td>
                {setup?.bank_enabled && <td className="text-right">{money(bank.net)}</td>}
              </tr>
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted">{t.feesNote}</p>
        </section>
      )}

      {(invoice.status === "open" || invoice.status === "processing") && (
        <div className="mx-4 mt-4">
          <ShareButtons kind="invoice" id={invoice.id} url={url} message={body} whatsappHref={whatsappHref} smsHref={smsHref} mailHref={mailHref} t={t}
            cuadrix={whatsappConfigured || (await isDemoViewer())} waProblem={waProblem} />
        </div>
      )}
      {(invoice.status === "paid" || invoice.status === "void") && (
        <div className="mx-4 mt-4">
          <a href={`${url}?vista=1`} className="btn-secondary">{t.seeAsCustomer}</a>
        </div>
      )}

      {invoice.status === "open" && (
        <details id="mark-paid" className="card mx-4 mt-4" open={query.anotar === "1" || (guide && seen)}>
        <summary className="cursor-pointer font-semibold text-gray-700">{t.markPaidTitle}</summary>
        <form action={markInvoicePaid} className="mt-3 space-y-3">
          <p className="text-sm text-muted">{t.markPaidHelp}</p>
          <input type="hidden" name="$id" value={invoice.id} />
          {guide && <GuideMark />}
          <div>
            <label htmlFor="method" className="field-label">{t.markPaidMethod}</label>
            <select id="method" name="method" className="field-input" defaultValue="cash">
              <option value="cash">{t.methodCash}</option>
              <option value="check">{t.methodCheck}</option>
              <option value="zelle">{t.methodZelle}</option>
              <option value="venmo">{t.methodVenmo}</option>
              <option value="other">{t.methodOther}</option>
            </select>
          </div>
          <div>
            <label htmlFor="note" className="field-label">{t.markPaidNote}</label>
            <input id="note" name="note" maxLength={300} placeholder={t.markPaidNotePh} className="field-input" />
          </div>
          <button data-guide="pay" className="btn-secondary">✓ {t.markPaid}</button>
        </form>
        </details>
      )}

      {paidByHand && (
        <form action={markInvoiceUnpaid} className="px-4 pt-4">
          <input type="hidden" name="$id" value={invoice.id} />
          <button className="w-full rounded-xl py-3 font-semibold text-gray-600 active:bg-gray-100">{t.markUnpaid}</button>
        </form>
      )}

      {invoice.status === "open" && (
        <div className="px-4 pt-2">
          <DeleteInvoiceButton id={invoice.id} t={t} />
        </div>
      )}
    </main>
  );
}
