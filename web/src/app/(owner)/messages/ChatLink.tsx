"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** One row of the inbox; on a laptop the open conversation is highlighted. */
export function ChatLink({ href, children }: { href: string; children: React.ReactNode }) {
  const active = usePathname() === href;
  return (
    <Link href={href} aria-current={active ? "page" : undefined}
      className={`-mx-3.5 flex items-center gap-3 px-3.5 py-3 active:bg-gray-50 lg:hover:bg-[#f8faf9] ${active ? "lg:bg-brand-light/60" : ""}`}>
      {children}
    </Link>
  );
}
