"use client";

import type { Dict } from "@/lib/dictionary";

/** "Buenos días, Carlos", based on the time on the owner's phone. */
export function Greeting({ t, name }: { t: Dict; name: string }) {
  const h = new Date().getHours();
  const hello = h < 12 ? t.morning : h < 19 ? t.afternoon : t.evening;
  return (
    <span suppressHydrationWarning>
      {hello}
      {name ? `, ${name}` : ""}
    </span>
  );
}
