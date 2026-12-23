"use client";

import type { Dict, Lang } from "@/lib/dictionary";
import { InstallGuide, installSentences, useDevice } from "@/components/InstallGuide";
import { ListenButton } from "@/components/ListenButton";

export function InstallLesson({ t, lang }: { t: Dict; lang: Lang }) {
  const device = useDevice();
  return (
    <>
      {device && device !== "app" && device !== "computer" && (
        <ListenButton sentences={[t.installTitle, ...installSentences(t, device), t.installSignInAgain]} lang={lang} label={t.listen} stopLabel={t.listenStop} />
      )}
      <InstallGuide t={t} />
      {(device === "iphone" || device === "iphone-chrome") && <p className="mt-3 text-[15px] text-gray-700">{t.installSignInAgain}</p>}
    </>
  );
}
