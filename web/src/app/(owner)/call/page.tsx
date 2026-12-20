import { getCustomer, requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { PhoneIcon } from "@/components/Icons";
import { voiceConfigured } from "@/lib/voice";
import { Conversation } from "../estimates/Conversation";

/**
 * Translated phone or video call. The call runs on the owner's cell phone on
 * speaker; this screen runs on a second device next to it, listens to both
 * sides, shows the customer's words translated and says the owner's words out
 * loud in the customer's language.
 */
export default async function CallPage({ searchParams }: PageProps<"/call">) {
  const { customer: customerId } = await searchParams;
  const { t, lang } = await getT();
  await requireBusiness();
  const customer = typeof customerId === "string" ? await getCustomer(customerId) : null;
  const other = lang === "es" ? "en" : "es";
  const customerLang = customer && customer.language !== lang ? customer.language : other;
  const tel = customer?.phone.replace(/[^\d+]/g, "") ?? "";
  const backHref = customer ? `/customers/${customer.id}` : "/home";

  return (
    <main className="space-y-4 pb-8">
      <PageHeader title={t.callTitle} backHref={backHref} backLabel={t.back} />
      {customer && tel && (
        <a href={`tel:${tel}`} className="card mx-4 flex items-center gap-3 py-3 text-brand active:bg-gray-50">
          <PhoneIcon className="h-6 w-6" />
          <span className="font-semibold">{t.call} {customer.name}</span>
        </a>
      )}
      <section className="card mx-4 space-y-2" data-testid="call-setup">
        <h2 className="font-bold">{t.callSetupTitle}</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          {[t.callSetup1, t.callSetup2, t.callSetup3, t.callSetup4].map((s) => <li key={s}>{s}</li>)}
        </ol>
        <p className="text-xs text-gray-500">{t.callSetupNote}</p>
      </section>
      <div className="mx-4">
        <Conversation t={t} lang={lang} serverVoice={voiceConfigured} customerLang={customerLang} call store="cuadrix-call-conversation" />
      </div>
    </main>
  );
}
