"use client";

import { useTransition } from "react";
import { setLanguage } from "@/app/actions";
import type { Lang } from "@/lib/dictionary";

export function LanguageSwitch({ lang }: { lang: Lang }) {
  const [pending, start] = useTransition();
  return (
    <div
      className="inline-flex rounded-full bg-black/5 p-0.5 text-sm font-semibold"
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
          className={`rounded-full px-3 py-1 ${
            lang === l ? "bg-white text-brand shadow-sm" : "text-gray-600"
          }`}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
