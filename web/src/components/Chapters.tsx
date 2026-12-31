import Link from "next/link";
import { GuideLink } from "@/components/GuideLink";
import { voiceConfigured } from "@/lib/voice";
import type { Dict } from "@/lib/dictionary";
import { nextChapter, type Chapter, type Tutorial } from "@/lib/tutorial";

/** The tutorial's chapters: what's done, the next one in green, and any other one to open or do again. */
export function Chapters({ t, tutorial, agreement }: {
  t: Dict;
  tutorial: Tutorial;
  /** Pilot owners sign first. Left out when there's nothing to sign. */
  agreement?: "sign" | "signed";
}) {
  const words: Record<Chapter, { icon: string; title: string; sub: string }> = {
    business: { icon: "🏠", title: t.tutBusiness, sub: t.tutBusinessSub },
    customer: { icon: "👤", title: t.firstCustomer, sub: t.firstCustomerSub },
    estimate: { icon: "🎙️", title: t.tutEstimate, sub: t.tutEstimateSub },
    paid: { icon: "💵", title: t.tutPaid, sub: t.tutPaidSub },
    crew: { icon: "👷", title: t.tutCrew, sub: t.tutCrewSub },
    schedule: { icon: "📅", title: t.tutSchedule, sub: t.tutScheduleSub },
  };
  const next = agreement === "sign" ? null : nextChapter(tutorial)?.key;
  const green = "border-brand bg-brand py-4 text-white active:bg-brand-dark";
  return (
    <ol className="space-y-2">
      {agreement === "signed" && <li data-testid="first-agreement-done" className="flex items-center gap-3 px-3.5 py-1.5 text-[15px] font-semibold text-brand-dark"><span aria-hidden="true">✅</span> {t.agreementHomeCta}</li>}
      {agreement === "sign" && (
        <li>
          <Link href="/agreement" data-testid="first-agreement" className={`flex items-center gap-3.5 rounded-2xl border px-3.5 ${green}`}>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/20 text-2xl" aria-hidden="true">✍️</span>
            <span className="flex-1">
              <span className="block text-[18px] leading-tight font-bold">{t.agreementHomeCta}</span>
              <span className="mt-0.5 block text-[14px] font-medium opacity-90">{t.agreementHomeCtaSub}</span>
            </span>
            <span className="text-xl opacity-70" aria-hidden="true">›</span>
          </Link>
        </li>
      )}
      {tutorial.chapters.map((c) => {
        const w = words[c.key];
        const now = c.key === next;
        return (
          <li key={c.key}>
            <GuideLink serverVoice={voiceConfigured} href={c.href} data-testid={`first-${c.key}`} data-state={c.state}
              className={`flex items-center gap-3.5 rounded-2xl border px-3.5 ${now ? green : `min-h-12 border-line bg-white py-2 active:bg-gray-50`}`}>
              <span className={now ? "grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/20 text-2xl" : "w-7 text-center text-xl"} aria-hidden="true">{c.state === "done" ? "✅" : w.icon}</span>
              <span className="flex-1">
                <span className={`block leading-tight font-bold ${now ? "text-[18px]" : "text-[15px]"}`}>{w.title}</span>
                {now && <span className="mt-0.5 block text-[14px] font-medium opacity-90">{w.sub}</span>}
              </span>
              <span className={`text-[13px] font-semibold ${now ? "text-xl opacity-70" : "text-muted"}`}>{now ? "›" : c.state === "done" ? t.tutAgain : c.state === "skipped" ? t.tutSkipped : "›"}</span>
            </GuideLink>
          </li>
        );
      })}
    </ol>
  );
}
