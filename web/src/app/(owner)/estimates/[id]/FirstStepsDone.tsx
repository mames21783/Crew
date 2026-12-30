"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

/** The first estimate just went out: the first steps are over, and this is the way back to Home. */
export function FirstStepsDone({ title, sub, home }: { title: string; sub: string; home: string }) {
  const card = useRef<HTMLElement>(null);
  // It shows up while the owner is down at the send buttons, or away in WhatsApp.
  useEffect(() => { card.current?.scrollIntoView({ block: "center" }); }, []);
  return (
    <section ref={card} role="status" data-testid="first-steps-done" className="card mx-4 mb-3 border-brand bg-brand-light text-center">
      <h2 className="text-lg font-bold text-brand-dark">🎉 {title}</h2>
      <p className="mt-1 text-sm">{sub}</p>
      <Link href="/home" className="btn-primary mt-3">{home}</Link>
    </section>
  );
}
