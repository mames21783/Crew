"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { nativeApp } from "@/lib/store-app";

type Words = { title: string; body: string; yes: string; later: string };

const ASKED_KEY = "cuadrix_push_asked";

/**
 * Only in the App Store / Google Play app (does nothing in a browser):
 * - keeps this phone's notification token saved for the signed-in person,
 * - opens the right screen when a notification is tapped,
 * - on Home, asks once (in our words, then the phone's) to turn notifications on.
 */
export function StoreApp({ words, askHere = "/home" }: { words: Words; askHere?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ask, setAsk] = useState(false);

  useEffect(() => {
    const cap = nativeApp();
    const push = cap?.Plugins.PushNotifications;
    if (!cap || !push) return;
    const platform = cap.getPlatform();
    const handles: Array<Promise<{ remove: () => Promise<void> }>> = [];

    handles.push(push.addListener("registration", ((t: { value: string }) => {
      void fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: t.value, platform }) }).catch(() => {});
    }) as (d: never) => void));
    handles.push(push.addListener("pushNotificationActionPerformed", ((a: { notification?: { data?: { url?: unknown } } }) => {
      const url = a.notification?.data?.url;
      if (typeof url === "string" && url.startsWith("/") && !url.startsWith("//")) router.push(url);
    }) as (d: never) => void));

    void (async () => {
      if (platform === "android") await push.createChannel?.({ id: "cuadrix", name: "Cuadrix", importance: 4, sound: "default", vibration: true }).catch(() => {});
      const { receive } = await push.checkPermissions();
      if (receive === "granted") await push.register();
      else if (receive !== "denied") {
        let asked = false;
        try { asked = localStorage.getItem(ASKED_KEY) === "1"; } catch { /* private mode */ }
        if (!asked) setAsk(true);
      }
    })().catch(() => {});

    return () => { handles.forEach((h) => void h.then((l) => l.remove()).catch(() => {})); };
  }, [router]);

  if (!ask || pathname !== askHere) return null;

  const done = () => {
    try { localStorage.setItem(ASKED_KEY, "1"); } catch { /* private mode */ }
    setAsk(false);
  };
  const turnOn = async () => {
    done();
    const push = nativeApp()?.Plugins.PushNotifications;
    if (!push) return;
    const { receive } = await push.requestPermissions().catch(() => ({ receive: "denied" as const }));
    if (receive === "granted") await push.register().catch(() => {});
  };

  return (
    <div className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 mx-auto max-w-md px-3" data-testid="push-ask">
      <div className="card border border-brand/30 shadow-lg">
        <p className="text-[15px] font-bold">🔔 {words.title}</p>
        <p className="mt-0.5 text-sm text-gray-700">{words.body}</p>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => void turnOn()} className="btn-primary flex-1">{words.yes}</button>
          <button type="button" onClick={done} className="btn-secondary">{words.later}</button>
        </div>
      </div>
    </div>
  );
}
