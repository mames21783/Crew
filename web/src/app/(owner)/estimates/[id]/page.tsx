import Link from "next/link";
import { priceCheck } from "@/lib/price-check-server";
import { notFound } from "next/navigation";
import { estimateDelivery, getEstimate, invoicesForEstimate, readDb, requireBusiness } from "@/lib/data";
import { listDocs, ownerDocTitle, signedMoney } from "@/lib/customer-docs";
import { isSignedChange, jobTotal, signedChangeCents } from "@/lib/change-orders";
import { DocList } from "../../documents/DocList";
import { siteOrigin } from "@/lib/origin";
import { shareLinks } from "@/lib/share";
import { getT } from "@/lib/i18n";
import { formatPhone } from "@/lib/phone";
import { formatMoney } from "@/lib/money";
import { customerText } from "@/lib/estimate-text";
import { repeatedLines } from "@/lib/estimate-rows";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "../StatusBadge";
import { ShareButtons } from "./ShareButtons";
import { DeleteEstimateButton } from "./DeleteEstimateButton";
import { createInvoice } from "../../money/actions";
import { formatDay } from "@/lib/dates";
import { WHATSAPP_NUMBER, whatsappConfigured } from "@/lib/whatsapp";
import { isDemoViewer } from "@/lib/demo-server";
import { listEstimatePhotos, PHOTO_LIMIT } from "@/lib/estimate-photos";
import { EstimatePhotos, type PhotoWords } from "./EstimatePhotos";
import { jobsFor } from "@/lib/jobs";
import { estimateSteps } from "@/lib/estimate-steps";
import { PriceFlags } from "./PriceFlags";
import { NextStepCard } from "./NextStepCard";
import { hasEstimates } from "@/lib/data";
import { Guide } from "@/components/Guide";
import { guided } from "@/lib/guide";
import { voiceConfigured } from "@/lib/voice";
import { isPractice } from "@/app/e/[token]/data";
import { FirstStepsDone } from "./FirstStepsDone";

function formatDate(iso: string, lang: "es" | "en") {
  return formatDay(iso, lang);
}

export default async function EstimatePage({ params, searchParams }: PageProps<"/estimates/[id]">) {
  const { id } = await params;
  const query = await searchParams;
  const invoiceFailed = query.invoice === "error";
  const depositFailed = query.invoice === "deposit";
  const justUpdated = query.updated === "1";
  const waProblem = String(query.wa ?? "");
  const { t, lang } = await getT();
  const [{ business, role }, estimate] = await Promise.all([requireBusiness(), getEstimate(id)]);
  const guide = query.guia === "1" && role !== "support";
  if (!estimate) notFound();

  const customer = estimate.customers;
  const url = `${await siteOrigin()}/e/${estimate.public_token}`;
  const words = customerText[customer?.language ?? "en"];
  const firstName = customer?.name.trim().split(/\s+/)[0] ?? "";
  const body = words.textMessage(firstName, business.name, url);
  const { smsHref, whatsappHref, mailHref } = shareLinks(customer, body, words.emailSubject(business.name, estimate.number));
  const answered = estimate.status === "accepted" || estimate.status === "declined";
  // Unpaid (or voided) invoices are removed when the estimate is changed; a paid one locks it.
  const invoices = estimate.status === "accepted" ? await invoicesForEstimate(estimate.id) : { list: [], locked: false };
  const jobs = estimate.status === "accepted" ? await jobsFor({ estimateId: estimate.id }).catch(() => []) : [];
  const locked = invoices.locked;
  const db = await readDb();
  const [docs, signature, photos, firstSent, delivery, practice] = await Promise.all([
    estimate.status === "accepted" ? listDocs(db, { estimateId: estimate.id }) : Promise.resolve([]),
    // The customer's drawn signature (0018). Missing column = no signature shown.
    db.from("estimates").select("signature_png, signature_consent_at").eq("id", estimate.id).maybeSingle()
      .then(({ data }) => data as { signature_png: string; signature_consent_at: string | null } | null),
    // Null until 0027_estimate_photos.sql is run: then the photo card stays hidden.
    listEstimatePhotos(db, [estimate.id]),
    // Their only estimate, just sent: that was the last of the first steps.
    estimate.status === "sent" && role !== "support" ? guide || hasEstimates(1) : false,
    // Not once the customer opened it: then it clearly arrived.
    !answered && !estimate.viewed_at ? estimateDelivery(estimate) : null,
    estimate.status === "sent" ? isPractice(estimate.public_token) : false,
  ]);
  // "Sent" isn't "arrived": say which number it went to, and what WhatsApp answered.
  const failed = role !== "support" && !answered && (delivery?.state === "failed" || Boolean(waProblem && waProblem !== "config"));
  const waiting = delivery?.state === "waiting";
  const sendAgain = failed && Boolean(delivery?.corrected);
  const sentTo = delivery ? formatPhone(delivery.phone) : "";
  const openChat = { href: `https://wa.me/${WHATSAPP_NUMBER.replace(/\D/g, "")}`, label: `💬 ${t.sentOpen}` };
  // The same page the customer gets, without leaving the app.
  const seeAs = { href: `/e/${estimate.public_token}`, label: `👀 ${t.tutSeeHere}` };
  const fixAt = `/customers/${customer?.id}/edit?estimate=${estimate.id}`;
  const fixNumber = customer && role !== "support"
    ? { href: guide ? guided(fixAt) : fixAt, label: t.sentFixNumber } : undefined;
  const canEditPhotos = role === "owner" || role === "office";
  // Price check (owner and office only, before the customer answers). Extra: never blocks the page.
  const check = canEditPhotos && !answered ? await priceCheck(estimate.id, new Map(estimate.estimate_items.map((i) => [i.position, i.description]))).catch(() => null) : null;
  const flags = check?.flags ?? null;
  const photoWords = Object.fromEntries(
    Object.entries(t).filter(([k]) => k.startsWith("photo")),
  ) as PhotoWords;
  const invoiceNumbers = invoices.list.map((i) => `#${i.number}`).join(", ");
  const live = invoices.list.filter((i) => i.status !== "void");
  const full = live.find((i) => i.kind === "full");
  const deposit = live.find((i) => i.kind === "deposit");
  const balance = live.find((i) => i.kind === "balance");
  const steps = estimateSteps(estimate.status, estimate.total_cents, live, jobs);
  // Change orders the customer signed are billed with the job, unless its last invoice was made before.
  const signedChanges = docs.filter((d) => d.kind === "change_order" && isSignedChange(d));
  const changesTotal = signedChangeCents(signedChanges);
  const lastInvoice = full ?? balance;
  const notBilled = lastInvoice
    ? signedChanges.filter((d) => d.signed_at && d.signed_at > lastInvoice.created_at).reduce((sum, d) => sum + (d.amount_cents ?? 0), 0)
    : 0;
  const repeats = repeatedLines(estimate.estimate_items.map((i) => ({
    description: i.description,
    description_customer: i.description_customer,
    quantity: String(i.quantity),
    price: String(i.unit_price_cents / 100),
  }))).length;

  return (
    <main className="pb-6">
      {guide && (sendAgain || (estimate.status === "draft" && !failed)) && <Guide kind="send" t={t} lang={lang} serverVoice={voiceConfigured} />}
      {guide && steps.next === "bill" && canEditPhotos && <Guide kind="bill" t={t} lang={lang} serverVoice={voiceConfigured} />}
      <PageHeader
        title={`${t.estimateNo}${estimate.number}`}
        backHref="/estimates"
        backLabel={t.back}
      />

      {failed ? (
        !sendAgain && <FirstStepsDone stage="failed" title={t.sentFailed} sub={t.sentFailedSub} to={sentTo} fix={fixNumber}
          home={firstSent ? t.firstDoneHome : undefined} speak={guide} lang={lang} serverVoice={voiceConfigured} />
      ) : firstSent && waiting ? (
        <FirstStepsDone stage="waiting" title={t.sentLook} sub={delivery.fresh ? t.sentLookSub : t.sentNoAnswer} to={sentTo} open={openChat} fix={fixNumber}
          see={practice ? seeAs : undefined} list={t.tutSteps} watch={delivery.fresh} speak={guide} lang={lang} serverVoice={voiceConfigured} />
      ) : firstSent ? (
        <FirstStepsDone stage="done" title={t.tutBeCustomer} sub={!practice ? t.tutNotYou : delivery ? t.firstDoneArrived : t.firstDoneSub} to={sentTo}
          open={delivery && practice ? openChat : undefined} fix={practice ? undefined : fixNumber} see={practice ? seeAs : undefined} list={t.tutSteps}
          watch speak={guide} lang={lang} serverVoice={voiceConfigured} />
      ) : null}

      <div className="card mx-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {customer && (
              <Link href={`/customers/${customer.id}`} className="block truncate text-lg font-bold text-brand">
                {customer.name}
              </Link>
            )}
            {estimate.title && <p className="text-gray-700">{estimate.title}</p>}
          </div>
          <StatusBadge status={estimate.status} t={t} />
        </div>
        {estimate.responded_at && (
          <p className="mt-2 text-sm text-gray-600">
            {estimate.status === "accepted" ? t.acceptedBy : t.declinedBy} {estimate.responder_name} ·{" "}
            {formatDate(estimate.responded_at, lang)}
          </p>
        )}
        {estimate.status === "accepted" && signature?.signature_consent_at && (
          <div className="mt-2 border-t border-line pt-2">
            <p className="text-xs font-semibold text-muted">✍️ {t.estimateSignature}</p>
            {signature.signature_png
              // eslint-disable-next-line @next/next/no-img-element -- a small data URL
              ? <img src={signature.signature_png} alt={t.estimateSignature} className="h-16" />
              : <p className="font-serif text-xl italic">{estimate.responder_name}</p>}
          </div>
        )}
        {!failed && !firstSent && delivery && (
          <p data-testid="delivery-line" className="mt-2 text-sm text-gray-600">
            {(waiting ? t.sentWaitingLine : t.sentArrivedLine).replace("{phone}", sentTo)}
          </p>
        )}
        {!estimate.responded_at && estimate.viewed_at && (
          <p className="mt-2 text-sm text-gray-600">
            {t.viewedByCustomer} · {formatDate(estimate.viewed_at, lang)}
          </p>
        )}
      </div>

      {estimate.status !== "declined" && (
        <NextStepCard guided={guide} estimateId={estimate.id} totalCents={estimate.total_cents} name={firstName} steps={steps} invoice={deposit ?? full}
          canAct={canEditPhotos} depositFailed={depositFailed} invoiceFailed={invoiceFailed} t={t} lang={lang} />
      )}

      {repeats > 0 && !locked && (
        <p role="note" className="mx-4 mt-3 rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-900">
          {t.repeatedOnEstimate.replace("{n}", String(repeats))}
        </p>
      )}

      <ul className="card mx-4 mt-3 divide-y divide-gray-100 py-1">
        {estimate.estimate_items.map((item) => (
          <li key={item.id} className="flex gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="whitespace-pre-wrap">{item.description}</p>
              {item.quantity !== 1 && (
                <p className="text-sm text-gray-500 tabular-nums">
                  {item.quantity} × {formatMoney(item.unit_price_cents, lang)}
                </p>
              )}
            </div>
            <p className="font-semibold tabular-nums">
              {formatMoney(Math.round(item.quantity * item.unit_price_cents), lang)}
            </p>
          </li>
        ))}
      </ul>

      <dl className="card mx-4 mt-3 space-y-1">
        {(estimate.tax_cents > 0 || estimate.discount_cents > 0) && (
          <div className="flex justify-between text-gray-600">
            <dt>{t.subtotal}</dt><dd className="tabular-nums">{formatMoney(estimate.subtotal_cents, lang)}</dd>
          </div>
        )}
        {estimate.discount_cents > 0 && (
          <div className="flex justify-between text-brand-dark">
            <dt>{t.discount}{estimate.discount_kind === "percent" ? ` (${estimate.discount_value}%)` : ""}</dt>
            <dd className="tabular-nums">−{formatMoney(estimate.discount_cents, lang)}</dd>
          </div>
        )}
        {estimate.tax_cents > 0 && (
          <div className="flex justify-between text-gray-600">
            <dt>{t.tax} ({estimate.tax_percent}%)</dt>
            <dd className="tabular-nums">{formatMoney(estimate.tax_cents, lang)}</dd>
          </div>
        )}
        <div className="flex justify-between text-xl font-bold">
          <dt>{t.total}</dt><dd className="tabular-nums">{formatMoney(estimate.total_cents, lang)}</dd>
        </div>
        {signedChanges.length > 0 && (
          <div data-testid="total-with-changes" className="mt-2 space-y-1 border-t border-line pt-2">
            {signedChanges.toReversed().map((d) => (
              <div key={d.id} className="flex justify-between gap-3 text-gray-600">
                <dt><Link href={`/documents/${d.id}`} className="text-brand">{ownerDocTitle(d, lang).split(" · ")[0]}</Link></dt>
                <dd className="tabular-nums">{signedMoney(d.amount_cents ?? 0, lang)}</dd>
              </div>
            ))}
            <div className="flex justify-between text-xl font-bold">
              <dt>{t.totalWithChanges}</dt><dd className="tabular-nums">{formatMoney(jobTotal({ ...estimate, changes: signedChanges }), lang)}</dd>
            </div>
          </div>
        )}
        {estimate.valid_until && (
          <p className="pt-1 text-sm text-gray-500">{t.validUntil}: {formatDate(estimate.valid_until, lang)}</p>
        )}
      </dl>

      {flags && (
        <section className={`card mx-4 mt-3 ${flags.length ? "border-amber-300 bg-amber-50" : ""}`} data-testid="price-check">
          <h2 className="font-bold">📊 {t.priceCheckTitle}</h2>
          <PriceFlags estimateId={estimate.id} flags={flags} lang={lang} t={t}
            sendAgain={estimate.status === "sent" ? t.updatedSendAgain.replace("{name}", firstName || t.customer) : ""} />
          {flags.length > 0 && !locked && <Link href={`/estimates/${estimate.id}/edit`} className="mt-2 block text-sm font-semibold text-brand">{t.priceCheckFix} →</Link>}
          {check?.area && <p className="mt-2 text-xs text-muted" data-testid="price-check-area">📍 {t.priceCheckArea.replace("{area}", check.area.name)}</p>}
          <p className="mt-2 text-xs text-muted">{t.priceCheckOnlyYou}</p>
        </section>
      )}

      {/* Sending is what this page is for, so it comes before the photos and notes. */}
      {!answered && (
        <div className="mx-4 mt-4">
          {justUpdated && (
            <p role="status" className="mb-3 rounded-xl bg-brand-light p-3 text-sm font-semibold text-brand-dark">
              {t.updatedSendAgain.replace("{name}", firstName || t.customer)}
            </p>
          )}
          {role === "support" ? (
            <p className="text-sm text-muted">🔒 Admin mode can&apos;t send estimates. The owner sends it from their phone.</p>
          ) : (
            <ShareButtons guided={guide} id={estimate.id} url={url} message={body} whatsappHref={whatsappHref} smsHref={smsHref} mailHref={mailHref} t={t}
              cuadrix={whatsappConfigured || (await isDemoViewer())} waProblem={waProblem} />
          )}
          <Link href={`/estimates/${estimate.id}/edit`} className="btn-secondary mt-2">✏️ {t.editEstimate}</Link>
        </div>
      )}

      {photos && (canEditPhotos || photos.length > 0) && (
        <EstimatePhotos estimateId={estimate.id} photos={photos} words={photoWords} canEdit={canEditPhotos} limit={PHOTO_LIMIT} />
      )}

      {(estimate.message || estimate.notes) && (
        <dl className="card mx-4 mt-3 space-y-3">
          {estimate.message && (
            <div>
              <dt className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{t.messageToCustomer}</dt>
              <dd className="mt-0.5 whitespace-pre-wrap">{estimate.message}</dd>
            </div>
          )}
          {estimate.notes && (
            <div>
              <dt className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{t.privateNotes}</dt>
              <dd className="mt-0.5 whitespace-pre-wrap">{estimate.notes}</dd>
            </div>
          )}
        </dl>
      )}

      <div className="mx-4 mt-4">
        {estimate.estimate_items.some((i) => i.kind === "material") && (
          <Link href={`/estimates/${estimate.id}/shopping`} data-testid="estimate-shopping"
            className="mb-2 flex items-center gap-3 rounded-[14px] border border-line bg-white p-3 active:bg-[#f8faf9]">
            <span className="text-lg" aria-hidden="true">🛒</span>
            <span className="min-w-0 flex-1 font-semibold">{t.shopButton}</span>
          </Link>
        )}
        {estimate.status === "accepted" && (
          <div className="mb-4 space-y-2">
            <DocList docs={docs} t={t} lang={lang} />
            {jobs.map((job) => (
              <Link key={job.id} href={`/schedule/${job.id}`} className="flex items-center gap-3 rounded-[14px] border border-line bg-white p-3 active:bg-[#f8faf9]">
                <span className="text-lg" aria-hidden="true">📅</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t.jobOnSchedule}</span>
                  <span className="block text-xs text-muted">{formatDay(job.day, lang, "long")}{job.crew.length ? ` · 👷 ${job.crew.map((c) => c.name.split(" ")[0]).join(", ")}` : ""}</span>
                </span>
              </Link>
            ))}
            {role !== "support" && (
              <Link href={`/documents/new?kind=change_order&estimate=${estimate.id}`}
                className="flex items-center gap-3 rounded-[14px] border border-dashed border-brand bg-white p-3 active:bg-[#f8faf9]">
                <span className="text-lg" aria-hidden="true">🔁</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-brand">{t.docChangeOrderNew}</span>
                  <span className="block text-xs text-muted">{t.docChangeOrderSub}</span>
                </span>
              </Link>
            )}
            {full ? (
              <Link href={`/invoices/${full.id}`} className="btn-primary">💵 {t.seeInvoice}{full.number}</Link>
            ) : deposit ? (
              <>
                <Link href={`/invoices/${deposit.id}`} className="btn-secondary">
                  {t.seeDepositInvoice}{deposit.number} · {formatMoney(deposit.total_cents, lang)}
                </Link>
                {balance ? (
                  <Link href={`/invoices/${balance.id}`} className="btn-primary">💵 {t.seeBalanceInvoice}{balance.number}</Link>
                ) : (
                  <form action={createInvoice}>
                    <input type="hidden" name="$estimate" value={estimate.id} />
                    <input type="hidden" name="kind" value="balance" />
                    <button className={steps.next === "done" ? "btn-primary" : "btn-secondary"}>
                      💵 {t.billRest} · {formatMoney(Math.max(estimate.total_cents + changesTotal - deposit.total_cents, 0), lang)}
                    </button>
                  </form>
                )}
              </>
            ) : null}
            {lastInvoice && notBilled !== 0 && (
              <p data-testid="change-not-billed" className="rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-900">
                {(lastInvoice.status === "open" ? t.changeNotBilledOpen : t.changeNotBilledPaid)
                  .replace("{amount}", signedMoney(notBilled, lang)).replaceAll("{n}", String(lastInvoice.number))}
              </p>
            )}
          </div>
        )}
        {answered && (
          <>
            {locked ? (
              <p className="text-sm text-gray-600">{t.estimateInvoiced}</p>
            ) : (
              <>
                <p className="text-sm text-gray-600">{t.changeAndResendHelp}</p>
                {invoiceNumbers && <p className="mt-1 text-sm text-gray-600">{t.invoiceWillBeRemoved.replace("{n}", invoiceNumbers)}</p>}
                <Link href={`/estimates/${estimate.id}/edit`} className="btn-secondary mt-3">✏️ {t.changeAndResend}</Link>
              </>
            )}
            <a href={`${url}?vista=1`} className="btn-secondary mt-3">{t.seeAsCustomer}</a>
          </>
        )}
      </div>

      <div className="px-4 pt-4">
        <DeleteEstimateButton id={estimate.id} t={t} />
      </div>
    </main>
  );
}
