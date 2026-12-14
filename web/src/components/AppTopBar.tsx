import Link from "next/link";
import { brand } from "@/config/brand";
import type { Dict, Lang } from "@/lib/dictionary";
import { LanguageSwitch } from "./LanguageSwitch";

/** The green bar at the top of every owner screen, like the demo. */
export function AppTopBar({ t, lang }: { t: Dict; lang: Lang }) {
  return (
    <header className="sticky top-0 z-20 flex items-center gap-2.5 bg-brand px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 text-white">
      <Link href="/home" className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
        <span className="grid h-[30px] w-[30px] place-items-center rounded-lg bg-white/20 text-[17px]" aria-hidden="true">🌿</span>
        {brand.name}
      </Link>
      <span className="flex-1" />
      <LanguageSwitch lang={lang} dark />
      <Link href="/settings" aria-label={t.settings}
        className="grid h-9 w-9 place-items-center rounded-full text-lg active:bg-black/10">
        ⚙️
      </Link>
    </header>
  );
}
