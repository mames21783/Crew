import type { Metadata } from "next";
import Link from "next/link";
import { guided } from "@/lib/guide";
import { getT } from "@/lib/i18n";
import { CustomerViewBar } from "@/components/CustomerViewBar";
import { customerText } from "@/lib/estimate-text";
import { formatMoney } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { answerLocked, getPublicEstimate, ownerEstimateId } from "./data";
import { isDemoToken } from "@/lib/demo-server";
import { ResponseForm } from "./ResponseForm";
import { PrintButton } from "./PrintButton";
import { ListenButton } from "@/components/ListenButton";
import { listenVoice } from "@/lib/listen";
import { estimateSpeech, sentencesOf } from "@/lib/page-speech";
import { formatDay } from "@/lib/dates";
import { getPublicLogo } from "@/lib/branding";
import { linkPreview } from "@/lib/link-preview";
import { BusinessBrand, ViaBrand } from "@/components/BusinessBrand";
import { TextOptIn } from "@/components/TextOptIn";
import { optInState } from "@/lib/text-optin";
import { nextForCustomer } from "@/lib/customer-note";
import { esignConsent, stampET } from "@/lib/esign/common";
import { adminClient } from "@/lib/supabase/admin";
import { smsReady } from "@/lib/whatsapp";
import { publicEstimatePhotos } from "@/lib/estimate-photos";

export async function generateMetadata({ params }: PageProps<"/e/[token]">): Promise<Metadata> {
  const { token } = await params;
  const estimate = await getPublicEstimate(token);
  if (!estimate) return { title: "Estimate", robots: { index: false, follow: false } };
  const words = customerText[estimate.customer.language];
  return linkPreview({
    title: `${words.estimate} #${estimate.number} · ${estimate.business.name}`,
    description: words.previewEstimate,
    business: estimate.business.name,
    logo: await getPublicLogo(token),
  });
}

/** The customer's e-signature on an accepted estimate (0018), read with the server key. */
async function estimateSignature(token: string) {
  const db = adminClient();
  if (!db) return null;
  const { data } = await db.from("estimates").select("signature_png, signature_consent_at").eq("public_token", token).maybeSingle();
  return data as { signature_png: string; signature_consent_at: string | null } | null;
}

function formatDate(iso: string, lang: "es" | "en") {
  return formatDay(iso, lang, "long");
}

export default async function PublicEstimatePage({ params, searchParams }: PageProps<"/e/[token]">) {
  const { token } = await params;
  // The owner bar shows only when the owner tapped "Vista del cliente" in the app.
  // Opening the link any other way (like from WhatsApp) looks exactly like the customer's page.
  const fromApp = (await searchParams).vista === "1";
  const estimate = await getPublicEstimate(token);

  if (!estimate) {
    return (
      <main className="mx-auto max-w-xl px-5 py-16 text-center">
        <p className="text-gray-700">{customerText.en.notFound}</p>
        <p className="mt-2 text-gray-500">{customerText.es.notFound}</p>
      </main>
    );
  }

  const lang = estimate.customer.language;
  const words = customerText[lang];
  const { t } = await getT();
  const { business, customer } = estimate;
  // One line about what really happens next, on the page and out loud.
  const next = estimate.status === "accepted" ? await nextForCustomer("estimate", token) : null;
  const note = next?.note ? words[next.note] : "";
  const speech = estimateSpeech(estimate, { note, payable: next?.payable });
  const consent = esignConsent(lang, `${business.name}${business.phone ? ` (${formatPhone(business.phone)})` : ""}`);
  const answered = estimate.status === "accepted" || estimate.status === "declined";
  const formLocked = await answerLocked(token, estimate.preview);
  // They sent it to themselves in the first steps: the real thing, and then the way back.
  const practice = estimate.preview && !formLocked && !(await isDemoToken("estimates", token));
  const signature = estimate.status === "accepted" ? await estimateSignature(token) : null;
  const photos = await publicEstimatePhotos(token);
  // Customers can ask for texts here (the 10DLC opt-in). The owner sees it, but can't tick it for them.
  const textOptIn = await optInState("estimate", token);

  const practiceId = practice && answered ? await ownerEstimateId(token) : null;
  const practiceNote = practice && (
    <div data-testid="practice-note" className="mt-3 mb-3 rounded-xl bg-brand-light p-3 font-sans text-[15px] font-semibold text-brand-dark print:hidden">
      <p>{answered ? `✅ ${t.practiceSigned}` : `👀 ${t.practiceSign}`}</p>
      {answered && <Link href={practiceId ? guided(`/estimates/${practiceId}`) : "/home"} className="btn-primary mt-2">{t.practiceBack}</Link>}
    </div>
  );

  return (
    <main lang={lang} className="mx-auto max-w-xl px-4 pt-[max(env(safe-area-inset-top),1.5rem)] pb-12 print:pt-0">
      {estimate.preview && fromApp && (
        <CustomerViewBar title={t.customerView} back={t.back} fallback="/estimates" />
      )}

      {!answered && practiceNote}

      <ListenButton sentences={speech} voice={listenVoice({ kind: "e", token }, lang, speech)} lang={lang} label={words.listenEstimate} stopLabel={words.stopListening} />

      <article className="relative overflow-hidden rounded-[14px] border border-line bg-white p-[18px] font-serif shadow-[0_4px_16px_rgba(0,0,0,.06)]">
        {estimate.status === "accepted" && (
          <div className="absolute top-32 -right-2 rotate-12 rounded-lg border-[3px] border-brand bg-white/85 px-3.5 py-1 font-sans text-xl font-black tracking-[3px] text-brand opacity-85">
            {words.accepted.toUpperCase()}
          </div>
        )}
        <header className="mb-3 flex items-start justify-between gap-4 border-b-2 border-brand pb-2.5">
          <BusinessBrand name={business.name} phone={business.phone} logoUrl={await getPublicLogo(token)} />
          <div className="text-right">
            <p className="font-sans text-xs font-bold tracking-[2px] text-muted uppercase">{words.estimate}</p>
            <p className="text-xs text-muted">#{estimate.number}</p>
            <p className="text-xs text-muted">{formatDate(estimate.sent_at ?? new Date().toISOString(), lang)}</p>
          </div>
        </header>

        <p className="text-sm">
          <b>{words.preparedFor}:</b> {customer.name}
          {customer.address && <><br /><span className="text-xs text-muted">{customer.address}</span></>}
        </p>
        {estimate.title && <p className="mt-2 text-base font-bold">{estimate.title}</p>}
        {estimate.message && <p className="mt-2 text-sm whitespace-pre-wrap">{estimate.message}</p>}

        <table className="mt-2 w-full border-collapse text-sm">
          <tbody>
            {estimate.items.map((item, index) => (
              <tr key={index} className="border-b border-dotted border-[#ddd] align-top">
                <td className="py-[7px] pr-2.5">
                  <p className="whitespace-pre-wrap">{item.description}</p>
                  {item.quantity !== 1 && (
                    <p className="text-xs text-muted tabular-nums">
                      {item.quantity} × {formatMoney(item.unit_price_cents, lang)}
                    </p>
                  )}
                </td>
                <td className="py-[7px] text-right whitespace-nowrap tabular-nums">
                  {formatMoney(Math.round(item.quantity * item.unit_price_cents), lang)}
                </td>
              </tr>
            ))}
            {(estimate.tax_cents > 0 || estimate.discount_cents > 0) && (
              <tr className="border-b border-dotted border-[#ddd]">
                <td className="py-[7px]">{words.subtotal}</td>
                <td className="py-[7px] text-right tabular-nums">{formatMoney(estimate.subtotal_cents, lang)}</td>
              </tr>
            )}
            {estimate.discount_cents > 0 && (
              <tr className="border-b border-dotted border-[#ddd] text-brand-dark">
                <td className="py-[7px]">{words.discount}</td>
                <td className="py-[7px] text-right tabular-nums">−{formatMoney(estimate.discount_cents, lang)}</td>
              </tr>
            )}
            {estimate.tax_cents > 0 && (
              <tr className="border-b border-dotted border-[#ddd]">
                <td className="py-[7px]">{words.tax} ({estimate.tax_percent}%)</td>
                <td className="py-[7px] text-right tabular-nums">{formatMoney(estimate.tax_cents, lang)}</td>
              </tr>
            )}
            <tr className="text-base font-bold">
              <td className="pt-2.5">{words.total}</td>
              <td className="pt-2.5 text-right tabular-nums">{formatMoney(estimate.total_cents, lang)}</td>
            </tr>
          </tbody>
        </table>
        {estimate.valid_until && (
          <p className="mt-2 text-xs text-muted">{words.validUntil} {formatDate(estimate.valid_until, lang)}</p>
        )}
        {photos.length > 0 && (
          <section className="mt-4 border-t border-line pt-3" data-testid="customer-photos">
            <h2 className="font-sans text-xs font-bold tracking-[2px] text-muted uppercase">{words.photos}</h2>
            <ul className="mt-2 grid grid-cols-2 gap-2">
              {photos.map((p) => (
                <li key={p.id} className="break-inside-avoid">
                  <a href={p.url!} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a signed private link */}
                    <img src={p.url!} alt={p.caption || words.photos} className="aspect-[4/3] w-full rounded-lg border border-line object-cover" />
                  </a>
                  {p.caption && <p className="mt-0.5 text-xs">{p.caption}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>

      {estimate.invoice_token && (
        <a href={`/i/${estimate.invoice_token}${estimate.preview && fromApp ? "?vista=1" : ""}`} className="btn-primary mt-3 print:hidden">{next && !next.payable ? `📄 ${words.seeInvoiceLink}` : `💳 ${words.payInvoiceLink}`}</a>
      )}

      {formLocked && !answered && (
        <p role="note" data-testid="owner-cant-sign" className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 font-sans text-[15px] font-semibold text-amber-900 print:hidden">🔒 {t.ownerSignedInNote}</p>
      )}
      {answered && practiceNote}

      <section className="card mt-3">
        {answered ? (
          <>
            {signature?.signature_consent_at && (
              signature.signature_png
                // eslint-disable-next-line @next/next/no-img-element -- a small data URL
                ? <img src={signature.signature_png} alt={words.signedElectronically} className="h-16" />
                : <p className="font-serif text-2xl italic">{estimate.responder_name}</p>
            )}
            <p className={`font-semibold ${estimate.status === "accepted" ? "text-brand-dark" : "text-gray-700"}`}>
              {estimate.status === "accepted" ? words.acceptedBy : words.declinedBy} {estimate.responder_name}
              {estimate.responded_at && ` · ${formatDate(estimate.responded_at, lang)}`}
            </p>
            {signature?.signature_consent_at && (
              <p className="text-xs text-muted">{words.signedElectronically} · {stampET(signature.signature_consent_at, lang)}</p>
            )}
            {note && <p data-testid="customer-next" className="mt-3 rounded-xl bg-brand-light px-4 py-3 font-semibold text-brand-dark print:hidden">{note}</p>}
          </>
        ) : (
          <ResponseForm token={token} disabled={formLocked} customer={customer.name} lang={lang}
            consent={consent} consentVoice={listenVoice({ kind: "e", token }, lang, sentencesOf(consent))} words={{
            acceptTitle: words.acceptTitle, yourName: words.yourName, accept: words.signAndAccept,
            consentNeeded: words.consentNeeded, consentCheck: words.consentCheck, drawSignature: words.drawSignature,
            drawHint: words.drawHint, clear: words.clear, iAm: words.iAm, listenTerms: words.listenTerms, stopListening: words.stopListening,
            decline: words.decline, thanksAccepted: estimate.total_cents === 0 ? words.nextScheduleFree : words.nextInvoice,
            thanksDeclined: words.thanksDeclined, nameNeeded: words.nameNeeded, tryAgain: words.tryAgain,
          }} />
        )}
      </section>

      {textOptIn && (
        <TextOptIn kind="estimate" token={token} lang={lang} business={business.name} phone={textOptIn.phone} on={textOptIn.on} live={smsReady}
          disabled={formLocked} />
      )}

      {business.phone && (
        <p className="mt-4 text-center text-sm text-gray-600">
          {words.questions}{" "}
          <a href={`tel:${business.phone.replace(/[^\d+]/g, "")}`} className="font-semibold text-brand">
            {formatPhone(business.phone)}
          </a>
        </p>
      )}
      <div className="mt-2">
        <PrintButton label={words.print} />
      </div>
      <ViaBrand />
    </main>
  );
}
