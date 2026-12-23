import { notFound } from "next/navigation";
import { starterAgreement } from "@/config/agreement-templates";
import { getCustomer, getEstimate, readDb, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { formatMoney } from "@/lib/money";
import { PageHeader } from "@/components/PageHeader";
import { DocForm } from "./DocForm";
import { voiceConfigured } from "@/lib/voice";

export default async function NewDocumentPage({ searchParams }: PageProps<"/documents/new">) {
  const q = await searchParams;
  const kind = q.kind === "change_order" ? "change_order" : "agreement";
  const customerId = typeof q.customer === "string" ? q.customer : "";
  const estimateId = typeof q.estimate === "string" ? q.estimate : "";
  const { business, role } = await requireBusiness();
  const { t, lang } = await getT();

  const estimate = kind === "change_order" && estimateId ? await getEstimate(estimateId) : null;
  const customer = await getCustomer(estimate?.customer_id ?? customerId);
  if (!customer || (kind === "change_order" && !estimate)) notFound();

  let jobTotal: number | undefined;
  if (estimate) {
    const { data } = await (await readDb()).from("customer_documents").select("amount_cents")
      .eq("estimate_id", estimate.id).eq("kind", "change_order").in("status", ["sent", "signed", "complete"]);
    jobTotal = estimate.total_cents + (data ?? []).reduce((s, d) => s + (d.amount_cents ?? 0), 0);
  }
  const starter = kind === "agreement" ? starterAgreement(customer.language, { business: business.name, customer: customer.name, address: customer.address }) : null;
  const back = estimate ? `/estimates/${estimate.id}` : `/customers/${customer.id}`;

  return (
    <main className="pb-6">
      <PageHeader title={kind === "change_order" ? t.docNewChangeOrder : t.docNewAgreement} backHref={back} backLabel={t.back} />
      <p className="mx-4 mb-3 text-sm text-gray-600">
        <strong>{customer.name}</strong>
        {estimate && <> · {t.estimateNo}{estimate.number}{estimate.title ? ` · ${estimate.title}` : ""} · {formatMoney(jobTotal ?? estimate.total_cents, lang)}</>}
      </p>
      {role === "support" ? (
        <p className="card mx-4 text-sm text-muted">🔒 Admin mode can&apos;t send anything to customers.</p>
      ) : (
        <DocForm t={t} appLang={lang} serverVoice={voiceConfigured} kind={kind} customer={customer.id} estimate={estimate?.id} jobTotal={jobTotal} lang={customer.language}
          title={starter?.title} body={starter?.body}
          words={{
            docWhat: t.docWhat, docWhatPh: t.docWhatPh, docAmount: t.docAmount, docAmountHelp: t.docAmountHelp, docJobTotal: t.docJobTotal,
            docTitle: t.docTitle, docTitleAgreementPh: t.docTitleAgreementPh, docBody: t.docBody, docBodyHelp: t.docBodyHelp,
            docInitialEach: t.docInitialEach, docInitialChange: t.docInitialChange, docCreate: t.docCreate, docError: t.docError,
            docNotReady: t.docNotReady, docBrackets: t.docBrackets, saving: t.saving,
          }} />
      )}
    </main>
  );
}
