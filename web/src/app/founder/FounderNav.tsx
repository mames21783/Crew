"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/founder", label: "Overview" },
  { href: "/founder/owners", label: "Owners" },
  { href: "/founder/money", label: "Money" },
  { href: "/founder/usage", label: "Costs" },
  { href: "/founder/problems", label: "Help requests" },
  { href: "/founder/lupe", label: "Lupe" },
  { href: "/founder/errors", label: "Errors" },
  { href: "/founder/support", label: "Support" },
  { href: "/founder/referrals", label: "Referrals" },
  { href: "/founder/agreements", label: "Agreements" },
  { href: "/founder/settings", label: "Settings" },
];

export function FounderNav({ openTickets, toSign = 0, newReferrals = 0, newProblems = 0, newErrors = 0 }: { openTickets: number; toSign?: number; newReferrals?: number; newProblems?: number; newErrors?: number }) {
  const path = usePathname();
  return (
    <nav data-testid="founder-nav" className="-mx-4 overflow-x-auto px-4 lg:sticky lg:top-6 lg:mx-0 lg:overflow-visible lg:px-0">
      <ul className="flex gap-1.5 lg:flex-col lg:gap-1">
        {LINKS.map(({ href, label }) => {
          const active = href === "/founder" ? path === href : path === href || path.startsWith(href + "/");
          return (
            <li key={href}>
              <Link
                href={href}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold whitespace-nowrap lg:flex lg:justify-between lg:rounded-xl lg:px-3.5 lg:py-2.5 lg:text-[15px] ${active ? "bg-ink text-white" : "bg-white text-ink lg:bg-transparent lg:hover:bg-white"}`}
              >
                {label}
                {href === "/founder/support" && openTickets > 0 && (
                  <span className="rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">{openTickets}</span>
                )}
                {href === "/founder/problems" && newProblems > 0 && (
                  <span className="rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">{newProblems}</span>
                )}
                {href === "/founder/errors" && newErrors > 0 && (
                  <span className="rounded-full bg-red-600 px-1.5 text-[11px] font-bold text-white">{newErrors}</span>
                )}
                {href === "/founder/referrals" && newReferrals > 0 && (
                  <span className="rounded-full bg-brand px-1.5 text-[11px] font-bold text-white">{newReferrals}</span>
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
