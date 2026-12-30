// Alerts on this phone, for Cuadrix opened from the home screen (or a browser that allows them).
import { nativeApp } from "@/lib/store-app";

/** "install": an iPhone only allows alerts once Cuadrix is on the home screen. "none": this browser can't. */
export type AlertState = "on" | "off" | "blocked" | "install" | "none";

const OFF_KEY = "cuadrix_alerts_off";
const isOff = () => { try { return localStorage.getItem(OFF_KEY) === "1"; } catch { return false; } };
const setOff = (off: boolean) => { try { if (off) localStorage.setItem(OFF_KEY, "1"); else localStorage.removeItem(OFF_KEY); } catch { /* private mode */ } };

export function alertState(): AlertState {
  if (nativeApp()) return "none"; // the store app has its own
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return /iPhone|iPad|iPod/.test(navigator.userAgent) && !(navigator as Navigator & { standalone?: boolean }).standalone ? "install" : "none";
  }
  if (Notification.permission === "denied") return "blocked";
  return Notification.permission === "granted" && !isOff() ? "on" : "off";
}

/** Saves this phone for the signed-in owner. `hello` sends one alert, so they see it works. */
export async function saveThisPhone(hello = false): Promise<boolean> {
  const { key } = (await (await fetch("/api/push")).json()) as { key?: string };
  if (!key) return false;
  await navigator.serviceWorker.register("/sw.js");
  const worker = await navigator.serviceWorker.ready;
  const sub = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const res = await fetch("/api/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ platform: "web", subscription: sub.toJSON(), hello }) });
  return res.ok;
}

/** Must run from a tap: phones only ask then. */
export async function turnOnAlerts(): Promise<AlertState> {
  const answer = await Notification.requestPermission();
  if (answer !== "granted") return answer === "denied" ? "blocked" : "off";
  setOff(false);
  if (await saveThisPhone(true).catch((e) => { console.warn("alerts not turned on", e); return false; })) return "on";
  setOff(true);
  return "off";
}

export async function turnOffAlerts(): Promise<boolean> {
  const res = await fetch("/api/push", { method: "DELETE" }).catch(() => null);
  if (!res?.ok) return false;
  setOff(true);
  const worker = await navigator.serviceWorker.getRegistration().catch(() => undefined);
  await worker?.pushManager.getSubscription().then((s) => s?.unsubscribe()).catch(() => {});
  return true;
}
