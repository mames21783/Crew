"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/founder", label: "Overview" },
  { href: "/founder/owners", label: "Owners" },
  { href: "/founder/money", label: "Money" },
  { href: "/founder/usage", label: "Costs" },
  { href: "/founder/support", label: "Support" },
  { href: "/founder/agreements", label: "Agreements" },
  { href: "/founder/settings", label: "Settings" },
];

export function FounderNav({ openTickets, toSign = 0 }: { openTickets: number; toSign?: number }) {
  const path = usePathname();
  return (
    <nav className="-mx-4 overflow-x-auto px-4">
      <ul className="flex gap-1.5">
        {LINKS.map(({ href, label }) => {
          const active = href === "/founder" ? path === href : path === href || path.startsWith(href + "/");
          return (
            <li key={href}>
              <Link
                href={href}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold whitespace-nowrap ${active ? "bg-ink text-white" : "bg-white text-ink"}`}
              >
                {label}
                {href === "/founder/support" && openTickets > 0 && (
                  <span className="rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">{openTickets}</span>
                )}
                {href === "/founder/agreements" && toSign > 0 && (
                  <span className="rounded-full bg-amber-500 px-1.5 text-[11px] font-bold text-white">{toSign}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
