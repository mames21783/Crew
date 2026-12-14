"use client";

import type { Lang } from "@/lib/dictionary";

/** "Lunes, 14 de diciembre", from the owner's phone clock. */
export function TodayDate({ lang }: { lang: Lang }) {
  const d = new Date().toLocaleDateString(lang === "en" ? "en-US" : "es-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  return <span suppressHydrationWarning>{d.charAt(0).toUpperCase() + d.slice(1)}</span>;
}
