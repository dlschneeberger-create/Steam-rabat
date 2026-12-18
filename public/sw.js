// Service Worker: zeigt Push-Nachrichten und öffnet beim Antippen das Spiel
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: "Steam Deals", body: e.data?.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || "Steam Deals", {
    body: d.body || "",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    image: d.image,
    tag: d.tag,
    data: { url: d.url || "/" },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  // Nur eigene Seite, Steam-Shop oder GamerPower öffnen – nichts anderes
  let url = new URL(e.notification.data?.url || "/", self.location.origin);
  const ok = url.origin === self.location.origin || (url.protocol === "https:" && /^(store\.steampowered\.com|www\.gamerpower\.com)$/.test(url.hostname));
  url = ok ? url.href : self.location.origin + "/";
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (url.startsWith(self.location.origin)) {
      for (const c of all) {
        if (!("focus" in c)) continue;
        try { if (c.navigate) await c.navigate(url); } catch (err) {}
        return c.focus();
      }
    }
    return self.clients.openWindow(url);
  })());
});
