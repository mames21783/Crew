"use client";

import Link from "next/link";
import { useDevice } from "@/components/InstallGuide";

/** Only on a phone that opened Cuadrix in the browser, not from its own icon. */
export function InstallStep({ title }: { title: string }) {
  const device = useDevice();
  if (device !== "iphone" && device !== "iphone-chrome" && device !== "android") return null;
  return (
    <Link href="/learn/install" data-testid="first-install" className="mb-2 flex items-center gap-3.5 rounded-2xl border border-line bg-white px-3.5 py-2.5 active:bg-gray-50">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-light text-2xl" aria-hidden="true">📱</span>
      <span className="flex-1 text-[15px] leading-tight font-bold">{title}</span>
      <span className="text-xl opacity-70" aria-hidden="true">›</span>
    </Link>
  );
}
