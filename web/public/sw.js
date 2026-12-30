// Cuadrix alerts on the phone (lib/web-push.ts sends them). Nothing is stored for offline use.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let msg = {};
  try { msg = event.data.json(); } catch { /* still show something: iPhones turn alerts off for silent ones */ }
  event.waitUntil(self.registration.showNotification(msg.title || "Cuadrix", {
    body: msg.body || "", icon: "/icon-192.png", badge: "/icon-192.png", data: { url: msg.url || "/home" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/home", self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: "window" });
    if (open) {
      const shown = await open.focus().catch(() => open);
      if (await shown.navigate(url.href).catch(() => null)) return;
    }
    await self.clients.openWindow(url.href);
  })());
});
