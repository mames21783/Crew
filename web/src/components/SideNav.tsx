"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { brand } from "@/config/brand";
import type { Dict, Lang } from "@/lib/dictionary";
import { LanguageSwitch } from "./LanguageSwitch";
import { HelpButton } from "./HelpButton";

/**
 * Laptop and desktop only (lg and up): the menu down the left side, in place
 * of the phone's green top bar and bottom tabs. Phones never see it.
 */
export function SideNav({ t, lang, business, serverVoice = false }: {
  t: Dict;
  lang: Lang;
  business?: { name: string; logoUrl: string | null };
  serverVoice?: boolean;
}) {
  const path = usePathname();
  const main = [
    { href: "/home", label: t.tabHome, icon: "🏠" },
    { href: "/today", label: t.todayTitle, icon: "📌" },
    { href: "/schedule", label: t.scheduleTitle, icon: "📅" },
    { href: "/hours", label: t.hoursTitle, icon: "⏱️" },
    { href: "/estimates", label: t.estimates, icon: "📝" },
    { href: "/customers", label: t.tabCustomers, icon: "👥" },
    { href: "/messages", label: t.tabMessages, icon: "💬" },
    { href: "/money", label: t.tabMoney, icon: "💵" },
    { href: "/expenses", label: t.expensesTitle, icon: "🧾" },
    { href: "/report", label: t.reportTitle, icon: "📊" },
  ];
  const more = [
    { href: "/settings", label: t.settings, icon: "⚙️" },
    { href: "/plan", label: t.moreTools, icon: "🧰" },
    { href: "/help", label: t.helpTitle, icon: "🙋" },
  ];
  const isActive = (href: string) =>
    path === href || path.startsWith(href + "/") || (href === "/money" && path.startsWith("/invoices/"));
  const item = ({ href, label, icon }: { href: string; label: string; icon: string }) => {
    const active = isActive(href);
    return (
      <li key={href}>
        <Link href={href} aria-current={active ? "page" : undefined}
          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-[15px] font-semibold ${active ? "bg-brand-light text-brand-dark" : "text-ink hover:bg-page"}`}>
          <span className={`w-6 text-center text-lg leading-none ${active ? "" : "opacity-75 grayscale"}`} aria-hidden="true">{icon}</span>
          {label}
        </Link>
      </li>
    );
  };
  return (
    <aside data-testid="side-nav" className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-line bg-white lg:flex">
      <div className="bg-brand px-4 py-4 text-white">
        <Link href="/home" className="flex min-w-0 items-center gap-2.5">
          {business?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={business.logoUrl} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-white object-contain p-0.5" />
          ) : (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/20 text-lg" aria-hidden="true">🌿</span>
          )}
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[16px] font-extrabold tracking-tight">{business?.name ?? brand.name}</span>
            {business && <span className="block text-[11px] font-semibold opacity-75">via {brand.name}</span>}
          </span>
        </Link>
        {/* Lined up under the business name: 36px logo + 10px gap. */}
        <div className="mt-2.5 pl-[46px]">
          <LanguageSwitch lang={lang} dark />
        </div>
      </div>
      <div className="px-3 pt-3">
        <Link href="/estimates/new" className="flex items-center justify-center gap-2 rounded-xl bg-brand px-3 py-2.5 font-bold text-white hover:bg-brand-dark">
          <span aria-hidden="true">＋</span> {t.deskNewEstimate}
        </Link>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-3" aria-label="Cuadrix">
        <ul className="space-y-0.5">{main.map(item)}</ul>
        <p className="mt-4 mb-1 px-3 text-[11px] font-bold tracking-wide text-muted uppercase">{t.deskMore}</p>
        <ul className="space-y-0.5">
          {more.map(item)}
          <li><HelpButton t={t} lang={lang} variant="side" serverVoice={serverVoice} /></li>
        </ul>
      </nav>
    </aside>
  );
}
