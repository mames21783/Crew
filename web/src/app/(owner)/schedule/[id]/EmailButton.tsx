"use client";

import { useFormStatus } from "react-dom";

/** Can't be tapped a second time while the first email is on its way. */
export function EmailButton({ label, sending }: { label: string; sending: string }) {
  const { pending } = useFormStatus();
  return <button className="btn-secondary mt-2" disabled={pending}>{pending ? sending : label}</button>;
}
