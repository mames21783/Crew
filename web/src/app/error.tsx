"use client";

import Link from "next/link";
import { useEffect } from "react";
import { reportClientError } from "@/components/ErrorCatcher";

// Shown when a screen crashes. The crash goes to Cuadrix HQ by itself.
export default function ErrorScreen({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => reportClientError(error), [error]);
  const es = typeof document === "undefined" || document.documentElement.lang !== "en";
  return (
    <main className="mx-auto max-w-md px-6 py-16 text-center">
      <p className="text-4xl" aria-hidden="true">😕</p>
      <h1 className="mt-3 text-xl font-bold">{es ? "Algo salió mal en esta pantalla" : "Something went wrong on this screen"}</h1>
      <p className="mt-2 text-sm text-muted">
        {es ? "Ya le avisamos a Cuadrix para arreglarlo. Intenta de nuevo." : "Cuadrix has been told so we can fix it. Please try again."}
      </p>
      <button type="button" onClick={() => retry()} className="btn-primary mt-6">{es ? "Intentar de nuevo" : "Try again"}</button>
      <Link href="/home" className="btn-secondary mt-3">{es ? "Ir al inicio" : "Go home"}</Link>
    </main>
  );
}
