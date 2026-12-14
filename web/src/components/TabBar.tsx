"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Dict } from "@/lib/dictionary";
import { CashIcon, DocIcon, GearIcon, HomeIcon, UsersIcon } from "./Icons";

export function TabBar({ t }: { t: Dict }) {
  const path = usePathname();
  const tabs = [
    { href: "/home", label: t.tabHome, Icon: HomeIcon },
    { href: "/customers", label: t.tabCustomers, Icon: UsersIcon },
    { href: "/estimates", label: t.tabEstimate, Icon: DocIcon },
    { href: null, label: t.tabMoney, Icon: CashIcon },
    { href: "/settings", label: t.tabSettings, Icon: GearIcon },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-black/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {tabs.map(({ href, label, Icon }) => {
          const active = href && (path === href || path.startsWith(href + "/"));
          const inner = (
            <>
              <Icon className="h-6 w-6" />
              <span className="mt-0.5 text-[11px] font-semibold">{label}</span>
            </>
          );
          return (
            <li key={label}>
              {href ? (
                <Link href={href} aria-current={active ? "page" : undefined}
                  className={`flex flex-col items-center py-2 ${active ? "text-brand" : "text-gray-500"}`}>
                  {inner}
                </Link>
              ) : (
                <span title={t.comingSoon} aria-disabled="true"
                  className="flex flex-col items-center py-2 text-gray-300">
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
