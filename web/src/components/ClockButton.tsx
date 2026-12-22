"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type Labels = { clockIn: string; clockOut: string; locating: string; failed: string };

/** Big "Marcar entrada / salida" button. Adds the phone's location when allowed; works without it. */
export function ClockButton({ action, mode, job, labels }: {
  action: (formData: FormData) => Promise<{ ok: boolean }>;
  mode: "in" | "out";
  job?: string;
  labels: Labels;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [locating, setLocating] = useState(false);
  const [failed, setFailed] = useState(false);

  const send = (pos: GeolocationPosition | null) => {
    const form = new FormData();
    form.set("action", mode);
    if (job) form.set("job", job);
    if (pos) {
      form.set("lat", String(pos.coords.latitude));
      form.set("lng", String(pos.coords.longitude));
      form.set("accuracy", String(Math.round(pos.coords.accuracy)));
    }
    setLocating(false);
    start(async () => {
      const result = await action(form).catch(() => ({ ok: false }));
      setFailed(!result.ok);
      router.refresh();
    });
  };

  const click = () => {
    setFailed(false);
    if (!("geolocation" in navigator)) return send(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition((p) => send(p), () => send(null), { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
  };

  return (
    <div>
      <button type="button" onClick={click} disabled={pending || locating} data-testid={`clock-${mode}`}
        className={`w-full rounded-2xl py-4 text-lg font-extrabold text-white shadow-sm disabled:opacity-70 ${mode === "in" ? "bg-brand active:bg-brand-dark" : "bg-red-600 active:bg-red-700"}`}>
        {locating ? labels.locating : mode === "in" ? `⏱️ ${labels.clockIn}` : `⏹️ ${labels.clockOut}`}
      </button>
      {failed && <p className="mt-1 text-sm text-red-600">{labels.failed}</p>}
    </div>
  );
}
