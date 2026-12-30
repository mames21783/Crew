import Link from "next/link";
import { FileButton } from "@/components/FileButton";
import { fileLabels } from "@/lib/shopping-labels";
import { pilotAgreement } from "@/config/pilot-agreement";
import { fill } from "@/lib/dictionary";
import { getViewer, readDb, requireBusiness } from "@/lib/data";
import { esignConsent, longDate, stampET } from "@/lib/esign/common";
import { requestMeta } from "@/lib/esign/server";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { adminClient } from "@/lib/supabase/admin";
import { loadPilotAgreement, parseStored } from "@/lib/pilot-agreement";
import { SignForm } from "./SignForm";
import { PrivacyBody } from "@/components/PrivacyBody";
import { viewerIsFounder } from "@/lib/founder";

/** Writes "opened" to the signing record, at most every 30 minutes. */
async function noteOpened(businessId: string) {
  const db = adminClient();
  if (!db) return;
  const since = new Date(Date.now() - 30 * 60_000).toISOString();
  const { count } = await db.from("cuadrix_agreement_events").select("id", { count: "exact", head: true })
    .eq("business_id", businessId).eq("event", "opened").gte("created_at", since);
  if (count) return;
  const [viewer, meta] = await Promise.all([getViewer(), requestMeta()]);
  await db.from("cuadrix_agreement_events").insert({
    business_id: businessId, event: "opened", actor: "owner",
    email: viewer.email ?? viewer.phone ?? "", ip: meta.ip, user_agent: meta.userAgent,
  });
}

export default async function AgreementPage({ searchParams }: PageProps<"/agreement">) {
  const { read, from } = await searchParams;
  const fromSettings = from === "settings";
  const { business, role } = await requireBusiness();
  const { t, lang } = await getT();
  const docLang = read === "en" || read === "es" ? read : lang;
  const row = await loadPilotAgreement(await readDb(), business.id);
  const notReady = row === "missing" || !adminClient();

  if (row && row !== "missing") {
    const doc = parseStored(row.body);
    const initialed = new Set(row.owner_initialed.map((i) => i.clause));
    const complete = row.status === "complete";
    return (
      <main className="space-y-4 px-4 pb-6">
        <PageHeader title={t.agreementTitle} backHref="/settings?open=team" backLabel={t.back} />
        <section className={`rounded-2xl px-4 py-3 text-[15px] font-semibold ${complete ? "bg-brand-light text-brand-dark" : "bg-amber-50 text-amber-900"}`}>
          {complete ? `✅ ${t.agreementComplete}` : `⏳ ${fill(t.agreementWaiting, longDate(new Date(row.owner_signed_at), lang))}`}
        </section>
        {!complete && row.status === "owner_signed" && (await viewerIsFounder()) && (
          // Only the founder sees this: a shortcut to counter-sign in HQ.
          <Link href={`/founder/agreements/${row.id}`} data-testid="founder-countersign" className="flex items-center justify-center gap-2 rounded-2xl border-2 border-ink bg-white px-4 py-3 font-semibold text-ink active:bg-gray-50">
            ✍️ Counter-sign as Cuadrix (HQ)
          </Link>
        )}
        <div><FileButton href="/agreement/pdf" fallbackName="cuadrix-pilot-agreement.pdf" labels={fileLabels(t)} testId="agreement-pdf" className="btn-primary flex w-full items-center justify-center gap-2">📄 {t.agreementDownload}</FileButton></div>
        <article className="card space-y-3 text-[15px] leading-relaxed">
          <h2 className="text-lg font-bold">{doc.title}</h2>
          <p>{doc.parties}</p>
          <ol className="space-y-3">
            {doc.clauses.map((c) => (
              <li key={c.n}>
                <p><strong>{c.n}. {c.heading}</strong> {c.body}</p>
                {initialed.has(c.n) && (
                  <p className="mt-1 inline-block rounded-lg border border-brand px-2 py-0.5 font-serif italic text-brand-dark">{row.owner_initials}</p>
                )}
              </li>
            ))}
          </ol>
          <p className="text-sm text-muted">{doc.closing}</p>
          <div className="border-t border-line pt-3 text-sm">
            <p><strong className="font-serif text-lg italic">{row.owner_sign_name}</strong> · {stampET(row.owner_signed_at, lang)}</p>
            {complete && row.cuadrix_signed_at && (
              <p className="mt-1"><strong className="font-serif text-lg italic">{row.cuadrix_sign_name}</strong> (Cuadrix) · {stampET(row.cuadrix_signed_at, lang)}</p>
            )}
          </div>
        </article>
      </main>
    );
  }

  const filled = pilotAgreement(docLang, {
    ownerName: "{{name}}",
    businessName: business.name,
    startDate: longDate(new Date(), docLang),
  });
  if (role === "owner" && !notReady) await noteOpened(business.id).catch((e) => console.error("noteOpened failed", e));
  const other = docLang === "es" ? "en" : "es";

  return (
    <main className="space-y-4 px-4 pb-6">
      <PageHeader title={t.agreementTitle} backHref="/settings?open=team" backLabel={t.back} />
      <p className="text-[15px] text-gray-700">{t.agreementIntro}</p>
      <Link href={`/agreement?read=${other}${fromSettings ? "&from=settings" : ""}`} className="inline-block text-sm font-semibold text-brand">
        🌐 {docLang === "es" ? "Read it in English" : "Leer en español"}
      </Link>
      {notReady ? (
        <p className="card text-[15px]">{t.agreementNotReady}</p>
      ) : role !== "owner" ? (
        <p className="card text-[15px]">{role === "support" ? "🔒 Only the owner can sign. Admin mode can't sign for them." : t.agreementOwnerOnly}</p>
      ) : (
        <SignForm
          docLang={docLang}
          fromSettings={fromSettings}
          title={filled.title}
          parties={filled.parties}
          clauses={filled.clauses}
          closing={filled.closing}
          consent={esignConsent(docLang)}
          defaultName={business.owner_name}
          privacyNote={<PrivacyBody lang={docLang} />}
          words={{
            agreementInitialHere: t.agreementInitialHere, agreementInitialed: t.agreementInitialed,
            agreementYourName: t.agreementYourName, agreementInitials: t.agreementInitials, agreementSignTitle: t.agreementSignTitle,
            agreementConsentCheck: t.agreementConsentCheck, agreementPrivacyCheck: t.agreementPrivacyCheck,
            agreementDraw: t.agreementDraw, agreementDrawHint: t.agreementDrawHint, agreementClear: t.agreementClear,
            agreementSign: t.agreementSign, agreementSigning: t.agreementSigning, agreementNeedInitials: t.agreementNeedInitials,
            agreementNeedConsent: t.agreementNeedConsent, agreementNeedName: t.agreementNeedName, agreementError: t.agreementError,
            agreementNotReady: t.agreementNotReady, agreementOwnerOnly: t.agreementOwnerOnly,
            agreementReadPrivacy: docLang === "es" ? "Leer el aviso de privacidad" : "Read the privacy note",
            agreementBackToSign: docLang === "es" ? "Volver al acuerdo" : "Back to the agreement",
          }}
        />
      )}
    </main>
  );
}
