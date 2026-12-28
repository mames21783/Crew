import Link from "next/link";
import { FileButton } from "@/components/FileButton";
import { fileLabels } from "@/lib/shopping-labels";
import { notFound } from "next/navigation";
import { readDb, requireBusiness } from "@/lib/data";
import { customerText } from "@/lib/estimate-text";
import { deviceLabel, esignConsent, sections, stampET } from "@/lib/esign/common";
import { getT } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { siteOrigin } from "@/lib/origin";
import { shareLinks } from "@/lib/share";
import { businessContact, DOC_FIELDS, docEvents, EVENT_WORDS, initialParts, ownerDocTitle, signedMoney, toDoc } from "@/lib/customer-docs";
import { PageHeader } from "@/components/PageHeader";
import { SignaturePad } from "@/components/SignaturePad";
import { DocShare } from "./DocShare";
import { ReadInMyLanguage } from "./ReadInMyLanguage";
import { countersignDocument, voidDocument } from "../actions";

export default async function DocumentPage({ params, searchParams }: PageProps<"/documents/[id]">) {
  const { id } = await params;
  const { error } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { business, role } = await requireBusiness();
  const { t, lang } = await getT();
  const db = await readDb();
  const { data } = await db.from("customer_documents").select(DOC_FIELDS).eq("id", id).eq("business_id", business.id).maybeSingle();
  if (!data) notFound();
  const doc = toDoc(data);
  const events = await docEvents(db, doc.id);
  // The message goes out in the customer's language; the screen around the document is in the owner's.
  const w = customerText[doc.language];
  const mine = customerText[lang];
  const url = `${await siteOrigin()}/s/${doc.public_token}`;
  const customer = doc.customers;
  const firstName = customer?.name.trim().split(/\s+/)[0] ?? "";
  const message = w.docTextMessage(firstName, business.name, doc.title, url);
  const links = shareLinks(customer, message, w.docEmailSubject(business.name, doc.title));
  const parts = sections(doc.body);
  const initialed = new Set(doc.initialed.map((i) => i.part));
  const wants = new Set(initialParts(doc));
  const canAct = role === "owner" || role === "office";
  const status = {
    sent: `⏳ ${t.docStatusSent}`, signed: `✍️ ${t.docStatusSigned}`, complete: `✅ ${t.docStatusComplete}`,
    declined: `✖️ ${t.docStatusDeclined}`, void: `🚫 ${t.docStatusVoid}`,
  }[doc.status];
  const opened = events.find((e) => e.event === "opened");

  return (
    <main className="space-y-3 pb-6">
      <PageHeader title={doc.kind === "change_order" ? mine.changeOrder : mine.agreement}
        backHref={doc.estimate_id ? `/estimates/${doc.estimate_id}` : `/customers/${doc.customer_id}`} backLabel={t.back} />

      <section className={`mx-4 rounded-2xl px-4 py-3 font-semibold ${doc.status === "complete" ? "bg-brand-light text-brand-dark" : doc.status === "signed" || doc.status === "sent" ? "bg-amber-50 text-amber-900" : "bg-gray-100 text-gray-700"}`}>
        {status}
        {doc.status === "sent" && opened && <span className="block text-sm font-normal">{t.docOpened} · {stampET(opened.created_at, lang)}</span>}
        {doc.signed_at && (
          <span className="block text-sm font-normal">
            {t.docSignedByCustomer.replace("{n}", doc.signer_name)} · {stampET(doc.signed_at, lang)}{doc.in_person ? ` · ${t.docInPerson}` : ""}
          </span>
        )}
      </section>

      {doc.signed_at && (
        <div className="mx-4"><FileButton href={`/documents/${doc.id}/pdf`} fallbackName="signed.pdf" labels={fileLabels(t)} testId="document-pdf" className="btn-primary flex w-full items-center justify-center gap-2">📄 {t.agreementDownload}</FileButton></div>
      )}

      <article className="card mx-4 space-y-3 text-[15px] leading-relaxed">
        <h2 className="text-lg font-bold">{ownerDocTitle(doc, lang)}</h2>
        <p className="text-sm text-muted">{customer?.name}{doc.estimates ? ` · ${t.estimateNo}${doc.estimates.number}` : ""}</p>
        {doc.language !== lang && canAct && (
          <ReadInMyLanguage id={doc.id} showTitle={doc.kind === "agreement"} words={{ read: t.docRead, reading: t.docReading, note: t.docReadNote, failed: t.docReadFailed }} />
        )}
        {parts.map((p, i) => (
          <div key={i}>
            <p className="whitespace-pre-wrap">{p}</p>
            {doc.kind === "agreement" && wants.has(i + 1) && (
              <span className={`mt-1 inline-block rounded-lg border px-2 py-0.5 font-serif text-sm italic ${initialed.has(i + 1) ? "border-brand text-brand-dark" : "border-dashed border-amber-400 text-amber-800"}`}>
                {initialed.has(i + 1) ? doc.signer_initials : "__"}
              </span>
            )}
          </div>
        ))}
        {doc.kind === "change_order" && doc.amount_cents !== null && (
          <div className="rounded-xl bg-page p-3">
            <p className="flex justify-between font-semibold"><span>{mine.priceChange}</span><span className="tabular-nums">{signedMoney(doc.amount_cents, lang)}</span></p>
            {doc.new_total_cents !== null && (
              <p className="flex justify-between"><span>{mine.newTotal}</span><span className="tabular-nums">{formatMoney(doc.new_total_cents, lang)}</span></p>
            )}
            {wants.has(0) && (
              <span className={`mt-1 inline-block rounded-lg border px-2 py-0.5 font-serif text-sm italic ${initialed.has(0) ? "border-brand text-brand-dark" : "border-dashed border-amber-400 text-amber-800"}`}>
                {initialed.has(0) ? doc.signer_initials : "__"}
              </span>
            )}
          </div>
        )}
        {doc.signature_png && (
          // eslint-disable-next-line @next/next/no-img-element -- a small data URL
          <img src={doc.signature_png} alt={t.estimateSignature} className="h-20 rounded bg-white" />
        )}
      </article>

      {doc.status === "sent" && canAct && (
        <section className="mx-4 space-y-2">
          <h2 className="text-sm font-bold tracking-wide text-gray-500 uppercase">{t.docSendTitle}</h2>
          <Link href={`/s/${doc.public_token}?inperson=1`} className="card flex items-center gap-3 border-2 border-brand py-3 font-semibold text-brand-dark active:bg-gray-50">
            <span className="text-2xl" aria-hidden="true">📱</span>
            <span className="flex-1">{t.docSignHere}<span className="block text-xs font-normal text-muted">{t.docSignHereSub}</span></span>
          </Link>
          <DocShare message={message} whatsappHref={links.whatsappHref} smsHref={links.smsHref} mailHref={customer?.email ? links.mailHref : null} t={t} />
        </section>
      )}

      {doc.status === "signed" && canAct && (
        <form action={countersignDocument} className="card mx-4 space-y-3 border-2 border-brand">
          <input type="hidden" name="$id" value={doc.id} />
          <h2 className="text-lg font-bold">✍️ {t.docCountersign}</h2>
          {error && <p role="alert" className="text-sm font-medium text-red-600">{t.agreementNeedConsent}</p>}
          <div>
            <label htmlFor="sign_name" className="field-label">{t.agreementYourName}</label>
            <input id="sign_name" name="sign_name" className="field-input" required maxLength={120} defaultValue={business.owner_name} autoComplete="name" />
          </div>
          <SignaturePad name="signature" label={t.agreementDraw} clearLabel={t.agreementClear} hint={t.agreementDrawHint} />
          <p className="text-xs text-muted">{esignConsent(lang, businessContact(doc))}</p>
          <label className="flex items-start gap-3 text-[15px] font-medium">
            <input type="checkbox" name="consent" required className="mt-1 h-5 w-5 accent-[var(--color-brand)]" />
            <span>{t.agreementConsentCheck}</span>
          </label>
          <button className="btn-primary">{t.docCountersign}</button>
        </form>
      )}

      {role === "support" && <p className="mx-4 text-sm text-muted">🔒 Admin mode can&apos;t send or sign documents.</p>}

      <details className="card mx-4 text-xs">
        <summary className="cursor-pointer text-sm font-semibold">{lang === "es" ? "Registro de firma" : "Signing record"}</summary>
        <ul className="mt-2 divide-y divide-line">
          {events.map((e) => (
            <li key={e.id} className="py-1">
              <span className="text-muted">{stampET(e.created_at, lang)}</span> · {e.actor === "customer" ? customer?.name : business.name}: {EVENT_WORDS[lang][e.event] ?? e.event}
              {e.detail ? ` (${e.detail})` : ""} · {deviceLabel(e.user_agent)}
            </li>
          ))}
        </ul>
      </details>

      {canAct && ["sent", "signed", "declined"].includes(doc.status) && (
        <details className="card mx-4 text-sm">
          <summary className="cursor-pointer font-semibold text-red-700">{t.docVoid}</summary>
          <form action={voidDocument} className="mt-2 space-y-2">
            <input type="hidden" name="$id" value={doc.id} />
            <p className="text-xs text-muted">{t.docVoidHelp}</p>
            <button className="btn-secondary text-red-700">{t.docVoid}</button>
          </form>
        </details>
      )}
    </main>
  );
}
