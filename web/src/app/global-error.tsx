"use client";

import { useEffect } from "react";
import { reportClientError } from "@/components/ErrorCatcher";

// The last safety net, when even the app's frame crashed. Plain styles: the app's CSS may not be there.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => reportClientError(error), [error]);
  return (
    <html lang="es">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "64px 24px", textAlign: "center" }}>
        <h1 style={{ fontSize: 20 }}>Algo salió mal · Something went wrong</h1>
        <p style={{ color: "#555" }}>Ya le avisamos a Cuadrix. · Cuadrix has been told.</p>
        <button type="button" onClick={() => retry()} style={{ marginTop: 16, padding: "12px 20px", borderRadius: 12, background: "#0E7C5A", color: "#fff", border: 0, fontWeight: 700 }}>
          Intentar de nuevo · Try again
        </button>
      </body>
    </html>
  );
}
