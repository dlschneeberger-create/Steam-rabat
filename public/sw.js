// Service Worker: Offline-Modus, Push-Nachrichten, Antippen öffnet das Spiel
// Grundsatz: online immer zuerst das Neueste vom Server holen, nur ohne Internet aus dem Speicher.
const SHELL = "shell-v1";   // Seite, Skript, Stil, Symbole, letzte Liste
const IMAGES = "img-v1";    // Spielbilder (über das eigene Bild-CDN)
const MAX_IMAGES = 200;
const MAX_DETAILS = 60;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  // alte Speicher-Versionen aufräumen
  for (const k of await caches.keys()) if (![SHELL, IMAGES].includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));

// Antwort aus dem Speicher markieren, damit die App „Offline · Stand …“ anzeigen kann
async function marked(res) {
  const h = new Headers(res.headers);
  h.set("x-from-cache", "1");
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: h });
}

async function trim(cacheName, max, prefix) {
  const c = await caches.open(cacheName);
  const keys = (await c.keys()).filter((r) => !prefix || new URL(r.url).pathname.startsWith(prefix));
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

// Erst Netz, bei Fehler Speicher
async function networkFirst(req, key, trimPrefix, trimMax) {
  const c = await caches.open(SHELL);
  try {
    const res = await fetch(req);
    if (res.ok && res.type === "basic") {
      await c.put(key || req, res.clone());
      if (trimPrefix) await trim(SHELL, trimMax, trimPrefix);
    }
    return res;
  } catch (err) {
    const hit = await c.match(key || req, { ignoreSearch: !key });
    if (hit) return marked(hit);
    if (req.mode === "navigate") {
      const home = await c.match("/");
      if (home) return marked(home);
    }
    throw err;
  }
}

// Bilder: erst Speicher (ändern sich nie), sonst Netz und merken
async function cacheFirst(req) {
  const c = await caches.open(IMAGES);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) { await c.put(req, res.clone()); trim(IMAGES, MAX_IMAGES); }
  return res;
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;           // Steam-Videos usw. nicht anfassen
  const p = url.pathname;
  if (p === "/api/subscribe" || p === "/sw.js") return;       // nie zwischenspeichern
  if (p === "/version.json") return;                          // muss immer vom Server kommen
  if (p === "/.netlify/images") return e.respondWith(cacheFirst(req));
  if (p === "/api/deals") return e.respondWith(networkFirst(req, "/api/deals"));
  if (p === "/api/details") return e.respondWith(networkFirst(req, `/api/details?id=${url.searchParams.get("id") || ""}`, "/api/details", MAX_DETAILS));
  if (req.mode === "navigate") return e.respondWith(networkFirst(req, p === "/" || p === "/index.html" ? "/" : p));
  if (/\.(js|css|png|ico|json)$/.test(p)) return e.respondWith(networkFirst(req));
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: "Steam Deals", body: e.data?.text() }; }
  e.waitUntil(self.registration.showNotification(String(d.title || "Steam Deals").slice(0, 120), {
    body: String(d.body || "").slice(0, 300),
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    image: typeof d.image === "string" && d.image.startsWith(self.location.origin) ? d.image : undefined,
    tag: d.tag,
    data: { url: d.url || "/" },
  }));
});

// Wohin ein Tipp auf die Nachricht führt: immer in die App, direkt zum Spiel.
// Auch ältere Nachrichten mit Steam-Link (store.steampowered.com/app/123) landen beim Spiel in der App.
function target(raw) {
  let u;
  try { u = new URL(raw || "/", self.location.origin); } catch (err) { return "/"; }
  if (u.origin === self.location.origin) return /^#(spiel-\d{1,10}|gratis|beliebt|neu)$/.test(u.hash) ? "/" + u.hash : "/";
  const m = u.hostname === "store.steampowered.com" && u.pathname.match(/^\/app\/(\d{1,10})/);
  return m ? "/#spiel-" + m[1] : "/#gratis";
}
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const path = target(e.notification.data?.url);
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    // App schon offen: nach vorne holen und dort das Spiel öffnen (ohne Neuladen)
    for (const c of all) {
      if (!("focus" in c)) continue;
      c.postMessage({ type: "open", hash: path.split("#")[1] || "" });
      try { return await c.focus(); } catch (err) { break; }
    }
    // App zu: mit dem Spiel-Link starten
    return self.clients.openWindow(path);
  })());
});
