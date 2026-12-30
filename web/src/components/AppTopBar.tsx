import Link from "next/link";
import { brand } from "@/config/brand";
import type { TradeKey } from "@/config/trades";
import type { Dict, Lang } from "@/lib/dictionary";
import { LanguageSwitch } from "./LanguageSwitch";
import { HelpButton } from "./HelpButton";
import { BusinessSymbol } from "./TradeIcon";

/**
 * The green bar at the top of every owner screen. Once the business is
 * known it shows the owner's own logo (or their trade's symbol) and name, with a small
 * Cuadrix mark under it; until then (and on first load) just Cuadrix.
 */
export function AppTopBar({ t, lang, business, serverVoice = false }: {
  t: Dict;
  lang: Lang;
  business?: { name: string; logoUrl: string | null; trades: TradeKey[] };
  /** True when spoken notes can go to the speech-to-text service. */
  serverVoice?: boolean;
}) {
  return (
    <header data-topbar className="sticky top-0 z-20 flex items-center gap-2.5 bg-brand lg:hidden px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 text-white">
      <Link href="/home" className="flex min-w-0 items-center gap-2">
        {business?.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={business.logoUrl} alt="" className="h-[34px] w-[34px] shrink-0 rounded-lg bg-white object-contain p-0.5" />
        ) : (
          <BusinessSymbol trades={business?.trades} className="h-[30px] w-[30px] text-[17px]" size="h-[22px] w-[22px]" />
        )}
        {business ? (
          <span className="min-w-0 leading-tight max-[359px]:hidden">
            <span className="line-clamp-2 text-[15px] leading-[1.15] font-extrabold tracking-tight break-words">{business.name}</span>
            <span className="block text-[11px] font-semibold opacity-75">via {brand.name}</span>
          </span>
        ) : (
          <span className="text-xl font-extrabold tracking-tight">{brand.name}</span>
        )}
      </Link>
      <span className="flex-1" />
      <LanguageSwitch lang={lang} dark />
      <HelpButton t={t} lang={lang} variant="topbar" serverVoice={serverVoice} />
      <Link href="/settings" aria-label={t.settings}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-lg active:bg-black/10">
        ⚙️
      </Link>
    </header>
  );
}
