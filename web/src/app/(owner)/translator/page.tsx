import { requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { voiceConfigured } from "@/lib/voice";
import { PageHeader } from "@/components/PageHeader";
import { Translator } from "./Translator";

/** The in-person translator by itself, for talking with a customer before there is an estimate. */
export default async function TranslatorPage() {
  const [{ business }, { t, lang }] = await Promise.all([requireBusiness(), getT()]);
  return (
    <main className="pb-8">
      <PageHeader title={t.convTitle} backHref="/home" backLabel={t.back} />
      <div className="mx-4">
        <Translator t={t} lang={lang} businessId={business.id} serverVoice={voiceConfigured} />
      </div>
    </main>
  );
}
