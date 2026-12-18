"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { logSupportView } from "./support-actions";

/** Shown only to Cuadrix while viewing an owner's app. Logs every screen opened. */
export function SupportBanner({ name }: { name: string }) {
  const path = usePathname();
  useEffect(() => {
    void logSupportView(path);
  }, [path]);
  return (
    <div className="sticky top-0 z-30 flex items-center gap-2 bg-ink px-3 py-2 text-xs font-semibold text-white">
      <span className="min-w-0 flex-1">
        🛠️ Admin mode: <span className="underline">{name}</span> · money, bank, plan and their details are locked · everything is logged
      </span>
      <a href="/founder/exit-support" className="shrink-0 rounded-md bg-white px-2 py-1 text-ink">Exit</a>
    </div>
  );
}
