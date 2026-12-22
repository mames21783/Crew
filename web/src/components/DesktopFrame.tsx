"use client";

import { usePathname } from "next/navigation";

// Screens that use the full laptop width (tables, dashboard, inbox).
// Everything else (forms, one estimate, settings) stays a comfortable
// reading width so inputs don't stretch across the screen.
const WIDE = ["/home", "/estimates", "/customers", "/money", "/report"];

/** Sets how wide a screen is on a laptop. On a phone it changes nothing. */
export function DesktopFrame({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const wide = WIDE.includes(path) || path === "/messages" || path.startsWith("/messages/");
  return (
    <div className={`lg:mx-auto lg:px-6 lg:pt-4 lg:pb-10 ${wide ? "lg:max-w-6xl" : "lg:max-w-3xl"}`}>
      {children}
    </div>
  );
}
