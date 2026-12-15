import { requireBusiness } from "@/lib/data";
import { getT } from "@/lib/i18n";
import { checkAi } from "@/lib/ai";
import { checkVoice } from "@/lib/voice";
import { checkPayments } from "@/lib/payments";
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
    payTitle: "Pagos (Stripe)",
    stripeOk: "✅ STRIPE_SECRET_KEY funciona.",
    stripeTest: "Modo de prueba: no se mueve dinero real.",
    stripeLive: "Modo real: los pagos son de verdad.",
    stripeMissing: "❌ Falta STRIPE_SECRET_KEY en Vercel (o falta hacer Redeploy).",
    stripeInvalid: "❌ STRIPE_SECRET_KEY no es válida. Copia la Secret key (sk_test_...) otra vez en Vercel.",
    stripeOther: "❌ No pudimos comprobar Stripe. Prueba otra vez en un minuto.",
    hookOk: "✅ STRIPE_WEBHOOK_SECRET está puesta.",
    hookMissing: "❌ Falta STRIPE_WEBHOOK_SECRET en Vercel.",
    hookWrong: "❌ STRIPE_WEBHOOK_SECRET debe empezar con whsec_. Copia el Signing secret del webhook.",
    dbOk: "✅ SUPABASE_SECRET_KEY funciona y el archivo 0006 está corrido.",
    dbMissing: "❌ Falta SUPABASE_SECRET_KEY en Vercel.",
    dbInvalid: "❌ SUPABASE_SECRET_KEY no funciona. En Supabase, toca el ojo 👁 para ver la llave completa (sb_secret_...), cópiala y reemplázala en Vercel.",
    dbNeedsFile: "❌ Falta correr 0006_invoices.sql en Supabase (SQL Editor).",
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
    payTitle: "Payments (Stripe)",
    stripeOk: "✅ STRIPE_SECRET_KEY works.",
    stripeTest: "Test mode: no real money moves.",
    stripeLive: "Live mode: payments are real.",
    stripeMissing: "❌ STRIPE_SECRET_KEY is missing in Vercel (or you need to Redeploy).",
    stripeInvalid: "❌ STRIPE_SECRET_KEY isn't valid. Copy the Secret key (sk_test_...) into Vercel again.",
    stripeOther: "❌ We couldn't check Stripe. Try again in a minute.",
    hookOk: "✅ STRIPE_WEBHOOK_SECRET is set.",
    hookMissing: "❌ STRIPE_WEBHOOK_SECRET is missing in Vercel.",
    hookWrong: "❌ STRIPE_WEBHOOK_SECRET must start with whsec_. Copy the webhook's Signing secret.",
    dbOk: "✅ SUPABASE_SECRET_KEY works and file 0006 has been run.",
    dbMissing: "❌ SUPABASE_SECRET_KEY is missing in Vercel.",
    dbInvalid: "❌ SUPABASE_SECRET_KEY doesn't work. In Supabase, tap the eye 👁 to reveal the full key (sb_secret_...), copy it and replace it in Vercel.",
    dbNeedsFile: "❌ 0006_invoices.sql hasn't been run in Supabase (SQL Editor).",
  },
};

export default async function AiCheckPage() {
  const { role } = await requireBusiness();
  const { t, lang } = await getT();
  const m = messages[lang];
  const [result, voice, pay] = role === "owner" ? await Promise.all([checkAi(), checkVoice(), checkPayments()]) : [null, null, null];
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
      {pay && (
        <div className="card mx-4 mt-3 space-y-1.5">
          <h2 className="text-sm font-bold text-muted">{m.payTitle}</h2>
          <p className="text-[15px] font-semibold">
            {{ ok: m.stripeOk, missing: m.stripeMissing, invalid: m.stripeInvalid, other: m.stripeOther }[pay.stripe]}
            {pay.stripe === "ok" && <span className="block text-sm font-normal text-muted">{pay.testMode ? m.stripeTest : m.stripeLive}</span>}
          </p>
          <p className="text-[15px] font-semibold">{{ ok: m.hookOk, missing: m.hookMissing, wrong: m.hookWrong }[pay.webhook]}</p>
          <p className="text-[15px] font-semibold">
            {{ ok: m.dbOk, missing: m.dbMissing, invalid: m.dbInvalid, needsFile: m.dbNeedsFile }[pay.database]}
            {pay.databaseDetail && <span className="block text-xs font-normal break-words text-red-600">Supabase: {pay.databaseDetail}</span>}
          </p>
        </div>
      )}
    </main>
  );
}
