import { createClient } from "@/lib/supabase/server";
import { guided } from "@/lib/guide";
import Link from "next/link";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n";
import { CustomerViewBar } from "@/components/CustomerViewBar";
import { customerText } from "@/lib/estimate-text";
import { publicInvoiceJobPhotos } from "@/lib/job-photos";
import { formatMoney } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { MIN_ONLINE_PAYMENT_CENTS } from "@/lib/fees";
import { confirmReturn, refreshForInvoice } from "@/lib/payments";
import { paymentsConfigured } from "@/lib/stripe";
import { PrintButton } from "../../e/[token]/PrintButton";
import { ListenButton } from "@/components/ListenButton";
import { listenVoice } from "@/lib/listen";
import { invoiceSpeech } from "@/lib/page-speech";
import { getPublicInvoice, isToken } from "./data";
import { demoPayInvoice, payInvoice } from "./actions";
import { isDemoToken } from "@/lib/demo-server";
import { formatDay } from "@/lib/dates";
import { getPublicLogo } from "@/lib/branding";
import { linkPreview } from "@/lib/link-preview";
import { BusinessBrand, ViaBrand } from "@/components/BusinessBrand";
import { TextOptIn } from "@/components/TextOptIn";
import { optInState } from "@/lib/text-optin";
import { nextForCustomer } from "@/lib/customer-note";
import { smsReady } from "@/lib/whatsapp";

export async function generateMetadata({ params }: PageProps<"/i/[token]">): Promise<Metadata> {
  const { token } = await params;
  const invoice = await getPublicInvoice(token);
  if (!invoice) return { title: "Invoice", robots: { index: false, follow: false } };
  const words = customerText[invoice.customer.language];
  return linkPreview({
    title: `${words.invoice} #${invoice.number} · ${invoice.business.name}`,
    description: words.previewInvoice,
    business: invoice.business.name,
    logo: await getPublicLogo(token),
  });
}

function formatDate(iso: string, lang: "es" | "en") {
  return formatDay(iso, lang, "long");
}

export default async function PublicInvoicePage({ params, searchParams }: PageProps<"/i/[token]">) {
  const { token } = await params;
  const query = await searchParams;
  const returned = typeof query.paid === "string" ? query.paid : null;
  if (returned && returned !== "demo" && paymentsConfigured) await confirmReturn(token, returned);
  else if (paymentsConfigured && isToken(token)) await refreshForInvoice(token);
  const invoice = await getPublicInvoice(token);

  if (!invoice) {
    return (
      <main className="mx-auto max-w-xl px-5 py-16 text-center">
        <p className="text-gray-700">{customerText.en.invoiceNotFound}</p>
        <p className="mt-2 text-gray-500">{customerText.es.invoiceNotFound}</p>
      </main>
    );
  }

  const lang = invoice.customer.language;
  const words = customerText[lang];
  const { t } = await getT();
  const { business, customer } = invoice;
  const money = (c: number) => formatMoney(c, lang);
  const invoiceWord = invoice.kind === "deposit" ? words.depositInvoice : invoice.kind === "balance" ? words.finalInvoice : words.invoice;
  const canPayOnline = paymentsConfigured && invoice.can_pay_card && invoice.total_cents >= MIN_ONLINE_PAYMENT_CENTS;
  const payError = query.pay === "error";
  const demo = invoice.status === "open" && (await isDemoToken("invoices", token));
  // From the tutorial: the owner looks at it as the customer, then goes back.
  const practiceId = invoice.preview && query.practica === "1"
    ? (await (await createClient()).from("invoices").select("id").eq("public_token", token).maybeSingle()).data?.id as string | undefined : undefined;
  const jobShots = await publicInvoiceJobPhotos(token);
  // Customers can ask for texts here (the 10DLC opt-in). The owner sees it, but can't tick it for them.
  const textOptIn = await optInState("invoice", token);
  const phoneHref = business.phone ? `tel:${business.phone.replace(/[^\d+]/g, "")}` : null;

  // On the deposit invoice, what happens after paying it.
  const next = invoice.kind === "deposit" ? await nextForCustomer("invoice", token) : null;
  const note = !next?.note ? "" : next.note === "nextPay" ? words.depositThenSchedule : next.note === "nextBank" ? words.bankThenSchedule
    : next.note === "nextSchedule" ? words.paidThenSchedule : next.note === "nextScheduled" ? words.nextScheduled : "";
  const speech = invoiceSpeech(invoice, { card: demo || canPayOnline, bank: demo || (canPayOnline && invoice.can_pay_bank) }, note);

  const payButton = (method: "card" | "bank", label: string, sub: string, icon: string, primary: boolean) => (
    <form action={payInvoice}>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="method" value={method} />
      <button disabled={invoice.preview}
        className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left font-semibold disabled:opacity-60 ${primary ? "border-brand bg-brand text-white active:bg-brand-dark" : "border-line bg-white text-gray-900 active:bg-gray-50"}`}>
        <span className="text-2xl" aria-hidden="true">{icon}</span>
        <span className="flex-1">
          {label}
          <span className={`block text-xs font-medium ${primary ? "opacity-90" : "text-muted"}`}>{sub}</span>
        </span>
      </button>
    </form>
  );

  return (
    <main lang={lang} className="mx-auto max-w-xl px-4 pt-[max(env(safe-area-inset-top),1.5rem)] pb-12 print:pt-0">
      {/* Only when the owner tapped "Vista del cliente" in the app; from WhatsApp it looks like the customer's page. */}
      {invoice.preview && query.vista === "1" && (
        <CustomerViewBar title={t.customerView} back={t.back} fallback="/money" />
      )}

      <ListenButton lang={lang} label={words.listenInvoice} stopLabel={words.stopListening}
        sentences={speech} voice={listenVoice({ kind: "i", token }, lang, speech)} />

      {practiceId && (
        <div data-testid="practice-note" className="mb-3 rounded-xl bg-brand-light p-3 font-sans text-[15px] font-semibold text-brand-dark print:hidden">
          <p>👀 {t.tutInvoiceSeen}</p>
          <Link href={guided(`/invoices/${practiceId}?visto=1`)} className="btn-primary mt-2">{t.practiceBack}</Link>
        </div>
      )}
      {invoice.preview && invoice.status === "open" && !demo && !practiceId && (
        <p role="note" className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 font-sans text-[15px] font-semibold text-amber-900 print:hidden">🔒 {t.ownerSignedInNote}</p>
      )}

      {invoice.status === "open" && (
        <section className="card mb-3 space-y-2.5 print:hidden">
          <p className="text-sm font-semibold text-muted">{words.amountDue}</p>
          <p className="-mt-2 text-3xl font-extrabold tracking-tight tabular-nums">{money(invoice.total_cents)}</p>
          {payError && <p role="alert" className="text-sm font-medium text-red-600">{words.payError}</p>}
          {demo ? (
            <>
              {([["card", "💳", words.demoPay, words.demoPaySub], ["bank", "🏦", words.demoPayBank, words.demoPayBankSub]] as const).map(([method, icon, label, sub]) => (
                <form key={method} action={demoPayInvoice}>
                  <input type="hidden" name="token" value={token} />
                  <input type="hidden" name="method" value={method} />
                  <button className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left font-semibold ${method === "card" ? "border-brand bg-brand text-white active:bg-brand-dark" : "border-line bg-white text-gray-900 active:bg-gray-50"}`}>
                    <span className="text-2xl" aria-hidden="true">{icon}</span>
                    <span className="flex-1">
                      {label}
                      <span className={`block text-xs font-medium ${method === "card" ? "opacity-90" : "text-muted"}`}>{sub}</span>
                    </span>
                  </button>
                </form>
              ))}
              <p className="text-xs text-muted">🔒 {words.paySecure}</p>
            </>
          ) : canPayOnline ? (
            <>
              {payButton("card", words.payCard, words.payCardSub, "💳", true)}
              {invoice.can_pay_bank && payButton("bank", words.payBank, words.payBankSub, "🏦", false)}
              <p className="text-xs text-muted">🔒 {words.paySecure}</p>
            </>
          ) : (
            <p className="text-sm text-gray-700">{words.payOffline(business.name)}</p>
          )}
          {note && <p data-testid="customer-next" className="text-sm font-semibold text-brand-dark">📅 {note}</p>}
        </section>
      )}
      {invoice.status === "processing" && (
        <p role="status" className="mb-3 rounded-xl bg-blue-50 px-4 py-3 font-semibold text-blue-800">🏦 {words.processing} {note}</p>
      )}
      {invoice.status === "paid" && (
        <p role="status" className="mb-3 rounded-xl bg-brand-light px-4 py-3 font-semibold text-brand-dark">
          ✓ {returned ? words.thanksPaid : `${words.paidOn} ${invoice.paid_at ? formatDate(invoice.paid_at, lang) : ""}`}
          {note && <span data-testid="customer-next" className="mt-1 block font-medium">📅 {note}</span>}
        </p>
      )}
      {invoice.status === "void" && (
        <p className="mb-3 rounded-xl bg-gray-100 px-4 py-3 font-semibold text-gray-700">{words.voided}</p>
      )}

      <article className="relative overflow-hidden rounded-[14px] border border-line bg-white p-[18px] font-serif shadow-[0_4px_16px_rgba(0,0,0,.06)]">
        {invoice.status === "paid" && (
          <div className="absolute top-32 -right-2 rotate-12 rounded-lg border-[3px] border-brand bg-white/85 px-3.5 py-1 font-sans text-xl font-black tracking-[3px] text-brand opacity-85">
            {words.paid.toUpperCase()}
          </div>
        )}
        <header className="mb-3 flex items-start justify-between gap-4 border-b-2 border-brand pb-2.5">
          <BusinessBrand name={business.name} phone={business.phone} logoUrl={await getPublicLogo(token)} />
          <div className="text-right">
            <p className="font-sans text-xs font-bold tracking-[2px] text-muted uppercase">{invoiceWord}</p>
            <p className="text-xs text-muted">#{invoice.number}</p>
            <p className="text-xs text-muted">{formatDate(invoice.created_at, lang)}</p>
          </div>
        </header>

        <p className="text-sm">
          <b>{words.billedTo}:</b> {customer.name}
          {customer.address && <><br /><span className="text-xs text-muted">{customer.address}</span></>}
        </p>
        {invoice.title && <p className="mt-2 text-base font-bold">{invoice.title}</p>}

        <table className="mt-2 w-full border-collapse text-sm">
          <tbody>
            {invoice.items.map((item, index) => (
              <tr key={index} className="border-b border-dotted border-[#ddd] align-top">
                <td className="py-[7px] pr-2.5">
                  <p className="whitespace-pre-wrap">{item.description}</p>
                  {item.quantity !== 1 && (
                    <p className="text-xs text-muted tabular-nums">{item.quantity} × {money(item.unit_price_cents)}</p>
                  )}
                </td>
                <td className="py-[7px] text-right whitespace-nowrap tabular-nums">{money(Math.round(item.quantity * item.unit_price_cents))}</td>
              </tr>
            ))}
            {(invoice.tax_cents > 0 || invoice.discount_cents > 0) && (
              <tr className="border-b border-dotted border-[#ddd]">
                <td className="py-[7px]">{words.subtotal}</td>
                <td className="py-[7px] text-right tabular-nums">{money(invoice.subtotal_cents)}</td>
              </tr>
            )}
            {invoice.discount_cents > 0 && (
              <tr className="border-b border-dotted border-[#ddd] text-brand-dark">
                <td className="py-[7px]">{words.discount}</td>
                <td className="py-[7px] text-right tabular-nums">−{money(invoice.discount_cents)}</td>
              </tr>
            )}
            {invoice.tax_cents > 0 && (
              <tr className="border-b border-dotted border-[#ddd]">
                <td className="py-[7px]">{words.tax} ({invoice.tax_percent}%)</td>
                <td className="py-[7px] text-right tabular-nums">{money(invoice.tax_cents)}</td>
              </tr>
            )}
            {invoice.kind === "balance" && invoice.deposit_cents > 0 && (
              <>
                <tr className="border-b border-dotted border-[#ddd]">
                  <td className="py-[7px]">{words.jobTotal}</td>
                  <td className="py-[7px] text-right tabular-nums">{money(invoice.total_cents + invoice.deposit_cents)}</td>
                </tr>
                <tr className="border-b border-dotted border-[#ddd] text-brand-dark">
                  <td className="py-[7px]">{words.lessDeposit}</td>
                  <td className="py-[7px] text-right tabular-nums">−{money(invoice.deposit_cents)}</td>
                </tr>
              </>
            )}
            <tr className="text-base font-bold">
              <td className="pt-2.5">{invoice.kind === "balance" ? words.balanceDue : words.total}</td>
              <td className="pt-2.5 text-right tabular-nums">{money(invoice.total_cents)}</td>
            </tr>
          </tbody>
        </table>
        {jobShots.length > 0 && (
          <section className="mt-4 border-t border-line pt-3" data-testid="invoice-job-photos">
            <h2 className="font-sans text-xs font-bold tracking-[2px] text-muted uppercase">{words.beforeAfter}</h2>
            {(["before", "after"] as const).map((kind) => {
              const list = jobShots.filter((p) => p.kind === kind);
              if (!list.length) return null;
              return (
                <div key={kind} className="mt-2">
                  <p className="font-sans text-sm font-semibold">{kind === "before" ? words.before : words.after}</p>
                  <ul className="mt-1 grid grid-cols-2 gap-2">
                    {list.map((p) => (
                      <li key={p.id} className="break-inside-avoid">
                        <a href={p.url!} target="_blank" rel="noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element -- a signed private link */}
                          <img src={p.url!} alt={kind === "before" ? words.before : words.after} className="aspect-[4/3] w-full rounded-lg border border-line object-cover" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </section>
        )}
      </article>

      {textOptIn && (
        <TextOptIn kind="invoice" token={token} lang={lang} business={business.name} phone={textOptIn.phone} on={textOptIn.on} live={smsReady}
          disabled={invoice.preview && !(await isDemoToken("invoices", token))} />
      )}

      {phoneHref && (
        <p className="mt-4 text-center text-sm text-gray-600">
          {words.questions} <a href={phoneHref} className="font-semibold text-brand">{formatPhone(business.phone)}</a>
        </p>
      )}
      <div className="mt-2"><PrintButton label={words.print} /></div>
      <ViaBrand />
    </main>
  );
}
