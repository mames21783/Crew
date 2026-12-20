import type { CapacitorConfig } from "@capacitor/cli";

// The store app is a native shell around the live web app at cuadrix.app.
// Every web update reaches phones right away; only native changes (icons,
// permissions, plugins) need a new store build.
const config: CapacitorConfig = {
  appId: "app.cuadrix",
  appName: "Cuadrix",
  // Only the "no internet" page lives in the app itself.
  webDir: "www",
  server: {
    url: "https://cuadrix.app/home",
    // Shown when the phone has no connection and cuadrix.app can't load.
    errorPath: "offline.html",
    // Customer links (/e, /i, /s) and sign-in stay inside the app. Other sites
    // (Stripe, WhatsApp, Google) open in the phone's browser or their own app.
    allowNavigation: ["cuadrix.app"],
  },
  // The web app knows it's inside the store app from this ("CuadrixApp/ios" or "CuadrixApp/android").
  appendUserAgent: "CuadrixApp",
  backgroundColor: "#ffffff",
  ios: {
    contentInset: "never",
    limitsNavigationsToAppBoundDomains: false,
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    SplashScreen: {
      launchShowDuration: 800,
      backgroundColor: "#0E7C5A",
      showSpinner: false,
    },
  },
};

export default config;
