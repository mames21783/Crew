import { requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { checkAi } from "@/lib/ai";
import { checkVoice } from "@/lib/voice";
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
    voiceTitle: "Voz (Deepgram)",
    voiceOk: "✅ La clave de Deepgram funciona. La voz entiende español, inglés y los dos mezclados.",
    voiceMissing: "⚪ No hay clave de Deepgram. La voz usa el dictado del navegador. Si la acabas de agregar, haz Redeploy en Vercel.",
    voiceInvalid: "❌ La clave de Deepgram no es válida. Crea una nueva en la consola de Deepgram y reemplázala en Vercel.",
    voiceOther: "❌ No pudimos comprobar Deepgram. Prueba otra vez en un minuto.",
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
    voiceTitle: "Voice (Deepgram)",
    voiceOk: "✅ The Deepgram key works. Voice understands Spanish, English and both mixed.",
    voiceMissing: "⚪ No Deepgram key. Voice uses the browser's dictation. If you just added it, Redeploy in Vercel.",
    voiceInvalid: "❌ The Deepgram key isn't valid. Create a new one in the Deepgram console and replace it in Vercel.",
    voiceOther: "❌ We couldn't check Deepgram. Try again in a minute.",
  },
};

export default async function AiCheckPage() {
  const { role } = await requireBusiness();
  const { t, lang } = await getT();
  const m = messages[lang];
  const [result, voice] = role === "owner" ? await Promise.all([checkAi(), checkVoice()]) : [null, null];
  const text = !result ? m.ownerOnly : result.ok ? m.ok : m[result.problem];
  const voiceText = !voice ? null : voice.ok ? m.voiceOk : voice.problem === "missing" ? m.voiceMissing : voice.problem === "invalid" ? m.voiceInvalid : m.voiceOther;
  return (
    <main className="pb-6">
      <PageHeader title={m.title} backHref="/home" backLabel={t.back} />
      <p className="card mx-4 text-[15px] font-semibold">{text}</p>
      {voiceText && (
        <div className="card mx-4 mt-3">
          <h2 className="text-sm font-bold text-muted">{m.voiceTitle}</h2>
          <p className="mt-1 text-[15px] font-semibold">{voiceText}</p>
        </div>
      )}
    </main>
  );
}
