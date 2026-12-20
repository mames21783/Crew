// The App Store / Google Play app is a native shell around cuadrix.app
// (folder mobile/). It adds "CuadrixApp" to the browser's user agent and gives
// the page window.Capacitor, with the native plugins it ships.

/** True for the store app's user agent ("… CuadrixApp"). */
export function isStoreAppAgent(userAgent: string | null | undefined): boolean {
  return /\bCuadrixApp\b/.test(userAgent ?? "");
}

type Listener = { remove: () => Promise<void> };
type PermissionState = "prompt" | "prompt-with-rationale" | "granted" | "denied";

export type CapacitorGlobal = {
  isNativePlatform: () => boolean;
  getPlatform: () => "ios" | "android" | "web";
  Plugins: {
    PushNotifications?: {
      checkPermissions: () => Promise<{ receive: PermissionState }>;
      requestPermissions: () => Promise<{ receive: PermissionState }>;
      register: () => Promise<void>;
      createChannel?: (c: { id: string; name: string; description?: string; importance?: number; sound?: string; vibration?: boolean }) => Promise<void>;
      removeAllDeliveredNotifications?: () => Promise<void>;
      addListener: (event: string, fn: (data: never) => void) => Promise<Listener>;
    };
    Filesystem?: {
      writeFile: (o: { path: string; data: string; directory: string; recursive?: boolean }) => Promise<{ uri: string }>;
    };
    Share?: {
      share: (o: { title?: string; files?: string[]; dialogTitle?: string }) => Promise<unknown>;
    };
  };
};

/** The native bridge, only inside the store app. */
export function nativeApp(): CapacitorGlobal | null {
  if (typeof window === "undefined") return null;
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  return cap?.isNativePlatform?.() ? cap : null;
}

const toBase64 = async (blob: Blob) => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};

/**
 * Opens the phone's own share sheet for a file (Save to Files, Mail, WhatsApp).
 * The store app's web view can't download files by itself, so the file is
 * written to the app's cache first. False if this isn't the store app.
 */
export async function shareFileNatively(file: File): Promise<boolean> {
  const cap = nativeApp();
  const fs = cap?.Plugins.Filesystem;
  const share = cap?.Plugins.Share;
  if (!fs || !share) return false;
  const safeName = file.name.replace(/[^\w.\- ]+/g, "_") || "cuadrix-file";
  const { uri } = await fs.writeFile({ path: `share/${safeName}`, data: await toBase64(file), directory: "CACHE", recursive: true });
  try {
    await share.share({ title: file.name, files: [uri], dialogTitle: file.name });
  } catch (e) {
    // Closing the sheet without picking anything is fine.
    if (!/cancel/i.test(String((e as Error)?.message ?? e))) throw e;
  }
  return true;
}
