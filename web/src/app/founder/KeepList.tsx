"use client";

import { useState, type ReactNode } from "react";

export type KeepItem = { id: string; testId?: string; className: string; node: ReactNode };

/**
 * A list whose cards stay where they are after a button moves one to another tab.
 * Without this the next card slides up under the finger, and a second tap on
 * "Fixed" closes that one too. A moved card is greyed out and can't be tapped;
 * it's gone the next time the tab is opened. Give it key={tab}.
 */
export function KeepList({ items, testId }: { items: KeepItem[]; testId?: string }) {
  const [seen, setSeen] = useState(items);
  const [shown, setShown] = useState(items);
  if (items !== seen) {
    setSeen(items);
    const fresh = new Map(items.map((i) => [i.id, i]));
    const known = new Set(shown.map((i) => i.id));
    // Same order as before; anything new goes at the end so nothing moves.
    setShown([...shown.map((i) => fresh.get(i.id) ?? i), ...items.filter((i) => !known.has(i.id))]);
  }
  const live = new Set(items.map((i) => i.id));
  return (
    <ul className="space-y-3" data-testid={testId}>
      {shown.map((i) => {
        const moved = !live.has(i.id);
        return (
          <li key={i.id} data-testid={i.testId} className="relative">
            <div inert={moved} className={`${i.className} ${moved ? "opacity-30" : ""}`}>{i.node}</div>
            {moved && (
              <p role="status" className="absolute inset-0 grid place-items-center text-lg font-extrabold">
                <span className="rounded-full bg-white px-4 py-2 shadow-sm">✅ Done, moved to its tab</span>
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
