import type { Metadata } from "next";
import { customerText } from "@/lib/estimate-text";
import { esignConsent, sections, stampET } from "@/lib/esign/common";
import { requestMeta } from "@/lib/esign/server";
import { formatMoney } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { adminClient } from "@/lib/supabase/admin";
import { businessContact, docByToken, docEvents, initialParts, signedMoney, type CustomerDoc } from "@/lib/customer-docs";
import { linkPreview } from "@/lib/link-preview";
import { SignDoc } from "./SignDoc";
import { ListenButton } from "@/components/ListenButton";
import { listenVoice } from "@/lib/listen";
import { docSpeech, sentencesOf } from "@/lib/page-speech";

export async function generateMetadata({ params }: PageProps<"/s/[token]">): Promise<Metadata> {
  const { token } = await params;
  const db = adminClient();
  const doc = db ? await docByToken(db, token) : null;
  if (!doc) return { title: "Sign", robots: { index: false, follow: false } };
  const business = doc.businesses?.name ?? "";
  return linkPreview({ title: business ? `${doc.title} · ${business}` : doc.title, description: customerText[doc.language].previewDoc, business });
}

/** Notes that the customer opened it (at most every 30 minutes). */
async function noteOpened(doc: CustomerDoc) {
  const db = adminClient()!;
  const since = new Date(Date.now() - 30 * 60_000).toISOString();
  const recent = (await docEvents(db, doc.id)).some((e) => e.event === "opened" && e.created_at >= since);
  if (recent) return;
  const meta = await requestMeta();
  await db.from("customer_document_events").insert({ document_id: doc.id, business_id: doc.business_id, event: "opened", actor: "customer", ip: meta.ip, user_agent: meta.userAgent });
  if (!doc.viewed_at) await db.from("customer_documents").update({ viewed_at: new Date().toISOString() }).eq("id", doc.id);
}

export default async function SignPage({ params, searchParams }: PageProps<"/s/[token]">) {
  const { token } = await params;
  const { inperson } = await searchParams;
  const db = adminClient();
  const doc = db ? await docByToken(db, token) : null;
  if (!doc) {
    return (
      <main className="mx-auto max-w-xl px-5 py-16 text-center">
        <p className="text-gray-700">{customerText.en.docNotFound}</p>
        <p className="mt-2 text-gray-500">{customerText.es.docNotFound}</p>
      </main>
    );
  }
  const lang = doc.language;
  const w = customerText[lang];
  const business = doc.businesses;
  if (doc.status === "sent") await noteOpened(doc).catch((e) => console.error("noteOpened failed", e));
  const parts = sections(doc.body);
  const voice = (sentences: string[]) => listenVoice({ kind: "s", token }, lang, sentences);
  const consent = esignConsent(lang, businessContact(doc));
  const speech = docSpeech({
    kind: doc.kind, title: doc.title, body: doc.body, amount_cents: doc.amount_cents, new_total_cents: doc.new_total_cents,
    initials: initialParts(doc).length, business: { name: business?.name ?? "", phone: business?.phone ?? "" },
    customer: doc.customers?.name ?? "", lang,
  });
  const initialed = new Set(doc.initialed.map((i) => i.part));

  return (
    <main lang={lang} className="mx-auto max-w-xl space-y-3 px-4 pt-[max(env(safe-area-inset-top),1.5rem)] pb-12">
      <header className="border-b-2 border-brand pb-2.5">
        <p className="text-base font-bold text-brand-dark">{business?.name}</p>
        {business?.phone && <a href={`tel:${business.phone.replace(/[^\d+]/g, "")}`} className="text-xs text-muted">{formatPhone(business.phone)}</a>}
        <p className="mt-2 font-sans text-xs font-bold tracking-[2px] text-muted uppercase">{doc.kind === "change_order" ? w.changeOrder : w.agreement}</p>
        <h1 className="text-xl font-bold">{doc.title}</h1>
        <p className="text-sm text-muted">{w.forJob}: {doc.customers?.name}{doc.estimates?.title ? ` · ${doc.estimates.title}` : ""}</p>
      </header>

      {doc.status === "void" ? (
        <p className="card">{w.docVoid}</p>
      ) : doc.status === "sent" ? (
        <>
        <ListenButton lang={lang} label={w.listenDoc} stopLabel={w.stopListening}
          sentences={speech} voice={voice(speech)} />
        <SignDoc token={token} kind={doc.kind} parts={parts} wants={initialParts(doc)}
          priceChange={doc.amount_cents !== null ? signedMoney(doc.amount_cents, lang) : null}
          newTotal={doc.new_total_cents !== null ? formatMoney(doc.new_total_cents, lang) : null}
          consent={consent} consentVoice={voice(sentencesOf(consent))}
          partVoices={doc.kind === "agreement" ? parts.map((p) => voice(sentencesOf(p))) : []} inPerson={inperson === "1"}
          words={{
            tapToInitial: w.tapToInitial, initialed: w.initialed, needInitials: w.needInitials, yourName: w.yourName, yourInitials: w.yourInitials,
            drawSignature: w.drawSignature, drawHint: w.drawHint, clear: w.clear, consentCheck: w.consentCheck, consentNeeded: w.consentNeeded,
            nameNeeded: w.nameNeeded, tryAgain: w.tryAgain, signDoc: w.signDoc, signing: w.signing, declineDoc: w.declineDoc,
            docThanks: w.docThanks.replace("{business}", business?.name ?? ""), docDeclined: w.docDeclined, approveChange: w.approveChange,
            priceChange: w.priceChange, newTotal: w.newTotal,
            iAm: w.iAm, listenTerms: w.listenTerms, listenPart: w.listenPart, stopListening: w.stopListening,
          }} customer={doc.customers?.name ?? ""} lang={lang} />
        </>
      ) : (
        <>
          <p className={`card font-semibold ${doc.status === "declined" ? "text-gray-700" : "text-brand-dark"}`}>
            {doc.status === "declined" ? w.docDeclined : doc.status === "complete" ? `✅ ${w.docComplete}` : `✅ ${w.docThanks.replace("{business}", business?.name ?? "")}`}
          </p>
          {doc.signed_at && <a href={`/s/${token}/pdf`} target="_blank" className="btn-primary flex items-center justify-center gap-2">📄 {w.downloadPdf}</a>}
          <article className="card space-y-3 font-serif text-[15px] leading-relaxed">
            {parts.map((p, i) => (
              <div key={i}>
                <p className="whitespace-pre-wrap">{p}</p>
                {initialed.has(i + 1) && <span className="mt-1 inline-block rounded-lg border border-brand px-2 py-0.5 italic text-brand-dark">{doc.signer_initials}</span>}
              </div>
            ))}
            {doc.kind === "change_order" && doc.amount_cents !== null && (
              <div className="rounded-xl bg-page p-3 font-sans">
                <p className="flex justify-between font-bold"><span>{w.priceChange}</span><span>{signedMoney(doc.amount_cents, lang)}</span></p>
                {doc.new_total_cents !== null && <p className="flex justify-between"><span>{w.newTotal}</span><span>{formatMoney(doc.new_total_cents, lang)}</span></p>}
                {initialed.has(0) && <span className="mt-1 inline-block rounded-lg border border-brand px-2 py-0.5 font-serif italic text-brand-dark">{doc.signer_initials}</span>}
              </div>
            )}
            {doc.signed_at && (
              <div className="border-t border-line pt-2 font-sans text-sm">
                {doc.signature_png
                  // eslint-disable-next-line @next/next/no-img-element -- a small data URL
                  ? <img src={doc.signature_png} alt={w.docSignedBy} className="h-16" />
                  : <p className="font-serif text-2xl italic">{doc.signer_name}</p>}
                <p>{w.docSignedBy} {doc.signer_name} · {stampET(doc.signed_at, lang)}</p>
                {doc.owner_signed_at && <p className="mt-1">{w.docSignedBy} {doc.owner_sign_name} ({business?.name}) · {stampET(doc.owner_signed_at, lang)}</p>}
              </div>
            )}
          </article>
        </>
      )}
    </main>
  );
}
