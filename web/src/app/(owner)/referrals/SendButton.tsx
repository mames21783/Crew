"use client";

import { useFormStatus } from "react-dom";

/** "Send" that can't be tapped twice while the first tap is saving. */
export function SendButton({ label, sending }: { label: string; sending: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn-primary w-full" disabled={pending} aria-busy={pending} data-testid="refer-send">
      {pending ? sending : label}
    </button>
  );
}
