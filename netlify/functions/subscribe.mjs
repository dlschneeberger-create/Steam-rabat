// Abo speichern (POST), Einstellungen lesen (GET ?endpoint=) oder löschen (DELETE)
// Sicherheit: nur Anfragen von dieser Seite, nur echte Push-Dienste, nur die nötigen Felder werden gespeichert.
import { subs, hash, send } from "../lib/push.mjs";

const MAX_SUBS = 2000;
// Push-Dienste von Apple, Google, Mozilla und Microsoft – keine anderen Adressen (verhindert Missbrauch des Servers)
const PUSH_HOST = /^(web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)$/;
const B64URL = /^[A-Za-z0-9_-]+={0,2}$/;

const json = (o, status = 200) => new Response(JSON.stringify(o), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
});

function validEndpoint(ep) {
  if (typeof ep !== "string" || ep.length > 1000) return false;
  try { const u = new URL(ep); return u.protocol === "https:" && PUSH_HOST.test(u.hostname); } catch (e) { return false; }
}

// Nur die Felder übernehmen, die für den Versand nötig sind
function cleanSub(s) {
  if (!s || !validEndpoint(s.endpoint)) return null;
  const p = s.keys?.p256dh, a = s.keys?.auth;
  if (typeof p !== "string" || typeof a !== "string" || p.length < 80 || p.length > 100 || a.length < 16 || a.length > 32 || !B64URL.test(p) || !B64URL.test(a)) return null;
  return { endpoint: s.endpoint, keys: { p256dh: p, auth: a } };
}

// Schreibende Anfragen nur von der eigenen Seite (Schutz vor fremden Webseiten)
function sameOrigin(req) {
  const own = new URL(req.url).origin;
  const origin = req.headers.get("origin");
  if (origin && origin !== own) return false;
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  return true;
}

export default async (req) => {
  const store = subs();
  const publicKey = Netlify.env.get("VAPID_PUBLIC_KEY");

  if (req.method === "GET") {
    const ep = new URL(req.url).searchParams.get("endpoint");
    if (!ep) return json({ publicKey });
    if (!validEndpoint(ep)) return json({ error: "bad endpoint" }, 400);
    const rec = await store.get(await hash(ep), { type: "json" });
    return json({ publicKey, prefs: rec?.prefs || null });
  }

  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const raw = await req.text();
  if (raw.length > 4096) return json({ error: "too large" }, 413);
  let body = null;
  try { body = JSON.parse(raw); } catch (e) {}

  if (req.method === "DELETE") {
    if (!validEndpoint(body?.sub?.endpoint)) return json({ error: "bad subscription" }, 400);
    await store.delete(await hash(body.sub.endpoint));
    return json({ ok: true });
  }

  const sub = cleanSub(body?.sub);
  if (!sub) return json({ error: "bad subscription" }, 400);
  const key = await hash(sub.endpoint);
  const prefs = { free: body.prefs?.free !== false, deals: body.prefs?.deals === true };
  const existed = await store.get(key);
  if (!existed) {
    const { blobs } = await store.list();
    if (blobs.length >= MAX_SUBS) return json({ error: "full" }, 503);
  }
  await store.setJSON(key, { sub, prefs, created: Date.now() });
  if (!existed) {
    await send(sub, {
      title: "Benachrichtigungen sind an",
      body: prefs.deals ? "Du hörst von neuen Gratis-Spielen und grossen Rabatten." : "Du hörst von neuen Gratis-Spielen auf Steam.",
      url: "/",
      tag: "welcome",
    });
  }
  return json({ ok: true, prefs });
};

export const config = {
  path: "/api/subscribe",
  method: ["GET", "POST", "DELETE"],
  // höchstens 20 Anfragen pro Minute und Gerät
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 20 },
};
