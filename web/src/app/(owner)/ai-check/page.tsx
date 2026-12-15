import { requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { checkAi } from "@/lib/ai";
import { PageHeader } from "@/components/PageHeader";

export const dynamic = "force-dynamic";

const messages = {
  es: {
    title: "Prueba de Claude",
    ok: "✅ La clave de Claude funciona. Todo listo.",
    missing: "❌ No encontramos ANTHROPIC_API_KEY. Revisa el nombre en Vercel y vuelve a desplegar (Redeploy).",
    invalid: "❌ La clave no es válida. Crea una nueva en la consola de Claude y reemplázala en Vercel.",
    credits: "❌ La clave funciona, pero la cuenta no tiene créditos. Agrega créditos en la consola de Claude.",
    busy: "⏳ Claude está ocupado ahora. Prueba otra vez en un minuto.",
    other: "❌ Algo falló. Prueba otra vez en un minuto.",
    ownerOnly: "Solo el dueño puede ver esta página.",
  },
  en: {
    title: "Claude check",
    ok: "✅ The Claude key works. All set.",
    missing: "❌ ANTHROPIC_API_KEY wasn't found. Check the name in Vercel, then Redeploy.",
    invalid: "❌ The key isn't valid. Create a new one in the Claude Console and replace it in Vercel.",
    credits: "❌ The key works, but the account has no credits. Add credits in the Claude Console.",
    busy: "⏳ Claude is busy right now. Try again in a minute.",
    other: "❌ Something went wrong. Try again in a minute.",
    ownerOnly: "Only the owner can see this page.",
  },
};

export default async function AiCheckPage() {
  const { role } = await requireBusiness();
  const { t, lang } = await getT();
  const m = messages[lang];
  const result = role === "owner" ? await checkAi() : null;
  const text = !result ? m.ownerOnly : result.ok ? m.ok : m[result.problem];
  return (
    <main className="pb-6">
      <PageHeader title={m.title} backHref="/home" backLabel={t.back} />
      <p className="card mx-4 text-[15px] font-semibold">{text}</p>
    </main>
  );
}
