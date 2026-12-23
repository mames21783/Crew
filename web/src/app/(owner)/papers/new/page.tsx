import { requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { PAPER_KINDS, type PaperKind } from "@/lib/papers";
import { PaperForm } from "../PaperForm";
import { voiceConfigured } from "@/lib/voice";

export default async function NewPaperPage({ searchParams }: PageProps<"/papers/new">) {
  await requireBusiness();
  const { t, lang } = await getT();
  const q = await searchParams;
  const kind = (PAPER_KINDS as readonly string[]).includes(String(q.kind)) ? (String(q.kind) as PaperKind) : undefined;
  return (
    <main className="pb-6">
      <PageHeader title={t.paperAdd} backHref="/papers" backLabel={t.back} />
      <div className="space-y-3 px-4">
        {q.bad === "1" && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{t.paperBad}</p>}
        <PaperForm lang={lang} serverVoice={voiceConfigured} paper={{ kind, name: typeof q.name === "string" ? q.name.slice(0, 120) : "" }} t={t} />
      </div>
    </main>
  );
}
