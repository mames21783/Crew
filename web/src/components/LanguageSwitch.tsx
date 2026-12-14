"use client";

import { useTransition } from "react";
import { setLanguage } from "@/app/actions";
import type { Lang } from "@/lib/dictionary";

/** ES / EN switch. `dark` is the version for the green top bar. */
export function LanguageSwitch({ lang, dark = false }: { lang: Lang; dark?: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div
      className={`inline-flex rounded-full p-[3px] text-[13px] font-bold ${dark ? "bg-white/20" : "bg-black/5"}`}
      role="group"
      aria-label="Idioma / Language"
    >
      {(["es", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          disabled={pending}
          aria-pressed={lang === l}
          onClick={() => start(() => setLanguage(l))}
          className={`rounded-full px-[11px] py-[5px] ${
            lang === l
              ? "bg-white text-brand shadow-sm"
              : dark
                ? "text-white/80"
                : "text-gray-600"
          }`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
