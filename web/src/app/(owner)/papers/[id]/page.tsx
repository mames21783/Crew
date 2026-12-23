import { notFound } from "next/navigation";
import { requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { getPaper } from "@/lib/papers-data";
import { PaperForm } from "../PaperForm";
import { deletePaper } from "../actions";
import { voiceConfigured } from "@/lib/voice";

export default async function PaperPage({ params, searchParams }: PageProps<"/papers/[id]">) {
  await requireBusiness();
  const { id } = await params;
  const bad = (await searchParams).bad === "1";
  const { t, lang } = await getT();
  const paper = await getPaper(id);
  if (!paper) notFound();
  return (
    <main className="pb-6">
      <PageHeader title={paper.name} backHref="/papers" backLabel={t.back} />
      <div className="space-y-3 px-4">
        {bad && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{t.paperBad}</p>}
        <PaperForm lang={lang} serverVoice={voiceConfigured} paper={paper} t={t} />
        <form action={deletePaper}>
          <input type="hidden" name="$id" value={paper.id} />
          <button className="w-full py-2 text-center font-semibold text-red-600">{t.delete}</button>
        </form>
      </div>
    </main>
  );
}
