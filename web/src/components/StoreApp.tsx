"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AskCard } from "@/components/AskCard";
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

  return <AskCard words={words} onYes={() => void turnOn()} onLater={done} />;
}
