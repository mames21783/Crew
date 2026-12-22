"use client";

import { useSyncExternalStore } from "react";
import type { Dict } from "@/lib/dictionary";

const noSubscribe = () => () => {};

/** "Buenos días, Carlos", based on the time on the owner's phone.
 *  The server runs on UTC, so the greeting is only filled in on the phone. */
export function Greeting({ t, name }: { t: Dict; name: string }) {
  const hello = useSyncExternalStore(
    noSubscribe,
    () => {
      const h = new Date().getHours();
      return h < 12 ? t.morning : h < 19 ? t.afternoon : t.evening;
    },
    () => null,
  );
  return (
    <span>
      {hello ?? "\u00a0"}
      {hello && name ? `, ${name}` : ""}
    </span>
  );
}
