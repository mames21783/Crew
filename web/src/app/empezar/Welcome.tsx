"use client";

import { useState } from "react";
import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import { InstallGuide, installSentences, useDevice } from "@/components/InstallGuide";
import { ListenButton } from "@/components/ListenButton";

/** Hello, what's going to happen, and then how to put Cuadrix on the phone. */
export function Welcome({ t, lang, firstName }: { t: Dict; lang: Lang; firstName: string }) {
  const [view, setView] = useState<"hello" | "install">("hello");
  const device = useDevice();
  const phone = device === "iphone" || device === "iphone-chrome" || device === "android";
  const steps = [
    ...(device === "app" || device === "computer" ? [] : [{ icon: "📱", text: t.startStepPhone }]),
    { icon: "🔑", text: t.startStepCode },
    { icon: "🧰", text: t.startStepBusiness },
  ];
  const hello = firstName ? t.startHelloName.replace("{name}", () => firstName) : t.startHello;

  if (view === "install") {
    return (
      <section data-testid="start-install">
        <h1 className="text-2xl font-extrabold tracking-tight">{t.installTitle}</h1>
        <p className="mt-1 mb-4 text-gray-600">{t.installWhy}</p>
        <ListenButton key="install" sentences={[t.installTitle, ...installSentences(t, device)]} lang={lang} label={t.listen} stopLabel={t.listenStop} />
        <InstallGuide t={t} />
        <Link href="/login" data-testid="start-skip-install" className="btn-secondary mt-5">{t.installSkip}</Link>
      </section>
    );
  }
  return (
    <section data-testid="start-hello">
      <h1 className="text-3xl font-extrabold tracking-tight">{hello}</h1>
      <p className="mt-2 mb-5 text-lg text-gray-700">{t.startIntro}</p>
      <ListenButton key="hello" sentences={[hello, t.startIntro, ...steps.map((s, i) => `${i + 1}. ${s.text}`), t.startFree]} lang={lang} label={t.listen} stopLabel={t.listenStop} />
      <ol className="space-y-2.5">
        {steps.map((s, i) => (
          <li key={s.icon} className="card flex items-center gap-3.5 py-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-light text-2xl" aria-hidden="true">{s.icon}</span>
            <span className="flex-1 text-[17px] leading-snug font-bold">{i + 1}. {s.text}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-center text-[15px] font-semibold text-brand-dark">{t.startFree}</p>
      {phone ? (
        <button type="button" onClick={() => { setView("install"); window.scrollTo(0, 0); }} data-testid="start-go" className="btn-primary mt-4 py-4 text-lg">{t.startGo}</button>
      ) : (
        <Link href="/login" data-testid="start-go" className="btn-primary mt-4 py-4 text-lg">{t.startGo}</Link>
      )}
    </section>
  );
}
