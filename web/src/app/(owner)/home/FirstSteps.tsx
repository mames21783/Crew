import { GuideLink } from "@/components/GuideLink";
import { guided } from "@/lib/guide";
import { voiceConfigured } from "@/lib/voice";
import type { Dict } from "@/lib/dictionary";
import type { FirstStep } from "@/lib/lessons";
import { InstallStep } from "./InstallStep";

/** What a new owner does first, one after another. It checks itself off and then goes away. */
export function FirstSteps({ t, steps, draftId }: {
  t: Dict;
  steps: { key: FirstStep; done: boolean }[];
  /** The estimate they made, ready to send. */
  draftId?: string;
}) {
  const words: Record<FirstStep, { icon: string; title: string; sub: string; href: string }> = {
    agreement: { icon: "✍️", title: t.agreementHomeCta, sub: t.agreementHomeCtaSub, href: "/agreement" },
    customer: { icon: "👤", title: t.firstCustomer, sub: t.firstCustomerSub, href: guided("/customers/new") },
    estimate: { icon: "🎙️", title: t.firstEstimate, sub: t.firstEstimateSub, href: guided("/estimates/new") },
    send: { icon: "📲", title: t.firstSend, sub: t.firstSendSub, href: draftId ? guided(`/estimates/${draftId}`) : "/estimates" },
  };
  const next = steps.findIndex((s) => !s.done);
  return (
    <section className="mt-3.5" data-testid="first-steps">
      <h2 className="text-[17px] font-bold">{t.firstTitle}</h2>
      <p className="mb-2.5 text-sm text-muted">{t.firstSub}</p>
      <InstallStep title={t.installTitle} />
      <ol className="space-y-2">
        {steps.map((s, i) => {
          const w = words[s.key];
          if (s.done) {
            return <li key={s.key} data-testid={`first-${s.key}-done`} className="flex items-center gap-3 px-3.5 py-1.5 text-[15px] font-semibold text-brand-dark"><span aria-hidden="true">✅</span> {w.title}</li>;
          }
          return (
            <li key={s.key}>
              <GuideLink serverVoice={voiceConfigured} href={w.href} data-testid={`first-${s.key}`}
                className={`flex items-center gap-3.5 rounded-2xl border px-3.5 ${i === next ? "border-brand bg-brand py-4 text-white active:bg-brand-dark" : "border-line bg-white py-2.5 active:bg-gray-50"}`}>
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-2xl ${i === next ? "bg-white/20" : "bg-brand-light"}`} aria-hidden="true">{w.icon}</span>
                <span className="flex-1">
                  <span className={`block leading-tight font-bold ${i === next ? "text-[18px]" : "text-[15px]"}`}>{w.title}</span>
                  {i === next && <span className="mt-0.5 block text-[14px] font-medium opacity-90">{w.sub}</span>}
                </span>
                <span className="text-xl opacity-70" aria-hidden="true">›</span>
              </GuideLink>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
