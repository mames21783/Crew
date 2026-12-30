"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Dict } from "@/lib/dictionary";

/** Bottom tabs, styled like the demo: emoji icons, grey until selected. */
export function TabBar({ t }: { t: Dict }) {
  const path = usePathname();
  const tabs = [
    { href: "/home", label: t.tabHome, icon: "🏠" },
    { href: "/estimates", label: t.tabEstimate, icon: "🎙️" },
    { href: "/schedule", label: t.tabSchedule, icon: "📅" },
    { href: "/customers", label: t.tabCustomers, icon: "👥" },
    { href: "/messages", label: t.tabMessages, icon: "💬" },
    { href: "/money", label: t.tabMoney, icon: "💵" },
  ];
  return (
    <nav data-tabbar className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-6 px-0.5 py-1.5">
        {tabs.map(({ href, label, icon }) => {
          const active = href && (path === href || path.startsWith(href + "/") || (href === "/money" && path.startsWith("/invoices/")) || (href === "/schedule" && /^\/(hours|team)(\/|$)/.test(path)));
          const inner = (
            <>
              <span className={`text-[22px] leading-none ${active ? "" : "opacity-65 grayscale"}`} aria-hidden="true">
                {icon}
              </span>
              <span className="mt-0.5 text-[11px] font-semibold">{label}</span>
            </>
          );
          return (
            <li key={label}>
              {href ? (
                <Link href={href} aria-current={active ? "page" : undefined}
                  className={`flex flex-col items-center py-1 ${active ? "text-brand" : "text-muted"}`}>
                  {inner}
                </Link>
              ) : (
                <span title={t.comingSoon} aria-disabled="true"
                  className="flex flex-col items-center py-1 text-muted opacity-50">
                  {inner}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
