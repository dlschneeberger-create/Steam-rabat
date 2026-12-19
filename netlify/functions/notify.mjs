// Läuft jede Stunde: sucht neue Gratis-Spiele und grosse Rabatte und schickt Push-Nachrichten
import { subs, state, send } from "../lib/push.mjs";

const SITE = "https://steam-deals-live.netlify.app";
const BIG = 50; // ab wie viel Prozent ein beliebtes Spiel gemeldet wird

export default async (req, context) => {
  const base = context?.site?.url || Netlify.env.get("URL") || SITE;
  const r = await fetch(`${base}/api/deals`, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) { console.log("deals failed", r.status); return; }
  const data = await r.json();

  const st = state();
  const seen = (await st.get("seen", { type: "json" })) || { free: [], deals: [], init: false };
  const freeKey = (g) => (g.id ? `app:${g.id}` : `gp:${g.name}`);
  const dealKey = (g) => `${g.id}:${g.disc}:${g.end || ""}`;

  const free = data.free || [];
  const big = (data.popular || []).filter((g) => g.id && g.disc >= BIG && g.disc < 100);
  const newFree = free.filter((g) => !seen.free.includes(freeKey(g)));
  const newBig = big.filter((g) => !seen.deals.includes(dealKey(g)));

  // Beim allerersten Lauf nur merken, nichts senden
  const first = !seen.init;
  await st.setJSON("seen", {
    init: true,
    free: [...new Set([...free.map(freeKey), ...seen.free])].slice(0, 500),
    deals: [...new Set([...big.map(dealKey), ...seen.deals])].slice(0, 500),
  });
  if (first || (!newFree.length && !newBig.length)) return;

  const until = (g) => g.end ? " bis " + new Date(g.end).toLocaleString("de-CH", { timeZone: "Europe/Zurich", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
  // Bild über das eigene Bild-CDN, damit Steam die IP nicht sieht
  const pic = (g) => g.img ? `${SITE}/.netlify/images?url=${encodeURIComponent(g.img)}&w=616&fm=webp` : undefined;
  // Antippen der Nachricht öffnet genau dieses Spiel in der App (nicht nur die Startseite)
  const link = (g) => (g.id ? `/#spiel-${g.id}` : "/#gratis");

  const freeMsg = newFree.length === 1
    ? { title: "Neu gratis auf Steam", body: `${newFree[0].name} – gratis zum Behalten${until(newFree[0])}`, url: link(newFree[0]), image: pic(newFree[0]), tag: "free-" + freeKey(newFree[0]) }
    : newFree.length ? { title: `${newFree.length} neue Gratis-Spiele`, body: newFree.slice(0, 4).map((g) => g.name).join(", "), url: "/#gratis", tag: "free-many" } : null;
  const dealMsg = newBig.length === 1
    ? { title: `−${newBig[0].disc}% auf ${newBig[0].name}`, body: `Jetzt ${newBig[0].fin} statt ${newBig[0].orig}${until(newBig[0])}`, url: link(newBig[0]), image: pic(newBig[0]), tag: "deal-" + newBig[0].id }
    : newBig.length ? { title: `${newBig.length} beliebte Spiele stark reduziert`, body: newBig.slice(0, 4).map((g) => `${g.name} −${g.disc}%`).join(", "), url: "/#beliebt", tag: "deal-many" } : null;

  const store = subs();
  const { blobs } = await store.list();
  let sent = 0;
  for (const { key } of blobs) {
    const rec = await store.get(key, { type: "json" });
    if (!rec?.sub) continue;
    const msgs = [rec.prefs?.free !== false && freeMsg, rec.prefs?.deals && dealMsg].filter(Boolean);
    for (const m of msgs) {
      const ok = await send(rec.sub, m);
      if (!ok) { await store.delete(key); break; }
      sent++;
    }
  }
  console.log(`new free ${newFree.length}, new deals ${newBig.length}, sent ${sent}`);
};

// Jede Stunde zur Minute 7 (UTC; Zeitzone spielt hier keine Rolle)
export const config = { schedule: "7 * * * *" };
