"use client";

import { usePathname } from "next/navigation";

/** Sends the screen this form is on along with it, to come back to it afterwards. */
export function NextField({ path }: { path?: string }) {
  const here = usePathname();
  return <input type="hidden" name="next" value={path ?? here} />;
}
