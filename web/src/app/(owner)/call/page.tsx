import Link from "next/link";
import { getCustomer, requireBusiness } from "@/lib/data";
import { callsConfigured } from "@/lib/calls";
import { callablePhone } from "@/lib/call-rules";
import { isDemoViewer } from "@/lib/demo-server";
import { formatPhone } from "@/lib/phone";
import { getT } from "@/lib/i18n";
import { PageHeader } from "@/components/PageHeader";
import { PhoneIcon } from "@/components/Icons";
import { voiceConfigured } from "@/lib/voice";
import { Conversation } from "../estimates/Conversation";
import { CallButton } from "./CallButton";

/**
 * Translated calls. First, on one phone: Cuadrix rings the owner's own cell and the
 * customer, and each hears the other in their own language (lib/calls.ts).
 * Below it, for video calls: this screen on a second device next to the phone
 * listens to both sides and says the owner's words out loud.
 */
export default async function CallPage({ searchParams }: PageProps<"/call">) {
  const { customer: customerId } = await searchParams;
  const { t, lang } = await getT();
  const { business, role } = await requireBusiness();
  const customer = typeof customerId === "string" ? await getCustomer(customerId) : null;
  const other = lang === "es" ? "en" : "es";
  const customerLang = customer && customer.language !== lang ? customer.language : other;
  const tel = customer?.phone.replace(/[^\d+]/g, "") ?? "";
  // The owner talks in the language they use the app in. Same language as the
  // customer: a normal call is better. In admin mode nobody can call the owner's customers.
  const onePhone = Boolean(customer && customer.language !== lang)
    && (role === "owner" || role === "office") && (callsConfigured || await isDemoViewer());
  const ownPhone = callablePhone(business.phone);
  const backHref = customer ? `/customers/${customer.id}` : "/home";

  return (
    <main className="space-y-4 pb-8">
      <PageHeader title={t.callTitle} backHref={backHref} backLabel={t.back} />
      {onePhone && customer && (
        <section className="card mx-4 space-y-3" data-testid="call-one-phone">
          <h2 className="font-bold">{t.call1Title}: {customer.name}</h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            {[t.call1Step1, t.call1Step2, t.call1Step3].map((s) => <li key={s}>{s}</li>)}
          </ol>
          <CallButton customer={{ id: customer.id, name: customer.name }} youSpeak={lang} t={t} />
          <p className="text-sm">
            {ownPhone ? <>{t.call1Rings} <b>{formatPhone(ownPhone)}</b></> : t.call1OwnPhone}{" "}
            <Link href="/settings?open=business" className="font-semibold text-brand underline">{t.call1Change}</Link>
          </p>
          <p className="text-xs text-gray-500">{t.call1Note}</p>
        </section>
      )}
      <details open={!onePhone} className="group space-y-4" data-testid="call-two-devices">
        <summary className={onePhone ? "mx-4 cursor-pointer py-2 font-semibold text-brand" : "hidden"}>{t.callTwoTitle}</summary>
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
      </details>
    </main>
  );
}
