"use client";

import { useSyncExternalStore } from "react";
import type { Lang } from "@/lib/dictionary";

const noSubscribe = () => () => {};

/** "Lunes, 14 de diciembre", from the owner's phone clock.
 *  The server runs on UTC, so the date is only filled in on the phone. */
export function TodayDate({ lang }: { lang: Lang }) {
  const d = useSyncExternalStore(
    noSubscribe,
    () =>
      new Date().toLocaleDateString(lang === "en" ? "en-US" : "es-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
      }),
    () => null,
  );
  return <span>{d ? d.charAt(0).toUpperCase() + d.slice(1) : "\u00a0"}</span>;
}
