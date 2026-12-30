"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useSyncExternalStore, type ComponentProps } from "react";
import { arrive, backFrom, isTracked, type Stop } from "@/lib/trail";

const KEY = "cuadrix-trail";
const NONE: Stop[] = [];
let trail: Stop[] | null = null;
const listeners = new Set<() => void>();
const now = { back: false, popped: false, submitted: false };

function read(): Stop[] {
  if (trail) return trail;
  try { trail = JSON.parse(sessionStorage.getItem(KEY) ?? "[]") as Stop[]; } catch { trail = []; }
  return trail;
}
function write(next: Stop[]) {
  if (next === trail) return;
  trail = next;
  try { sessionStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode: kept until the page reloads */ }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Remembers the screens opened in this tab, for BackLink. Goes once in the root layout. */
export function Trail() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  useEffect(() => {
    const popped = () => { now.popped = true; };
    const submitted = () => { now.submitted = true; now.back = now.popped = false; };
    // A tap on a link after a form that wasn't accepted is just leaving, not saving.
    const tapped = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.("a[href]")) now.submitted = now.popped = now.back = false;
    };
    window.addEventListener("popstate", popped);
    window.addEventListener("submit", submitted, true);
    window.addEventListener("click", tapped, true);
    return () => {
      window.removeEventListener("popstate", popped);
      window.removeEventListener("submit", submitted, true);
      window.removeEventListener("click", tapped, true);
    };
  }, []);
  useEffect(() => {
    const url = pathname + (query ? `?${query}` : "");
    if (isTracked(url)) write(arrive(read(), url, now));
    now.back = now.popped = now.submitted = false;
  }, [pathname, query]);
  return null;
}

/** A back arrow: the previous screen, or `href` when there is none. */
export function BackLink({ href, onClick, ...link }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const router = useRouter();
  const here = usePathname();
  const stops = useSyncExternalStore(subscribe, read, () => NONE);
  const to = backFrom(stops, here, href);
  return (
    <Link {...link} href={to.href} onClick={(e) => {
      onClick?.(e);
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      now.back = true;
      if (!to.browser) return;
      e.preventDefault();
      router.back();
    }} />
  );
}
