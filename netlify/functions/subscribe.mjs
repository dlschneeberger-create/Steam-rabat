// Abo speichern (POST), Einstellungen lesen (GET ?endpoint=) oder löschen (DELETE)
import { subs, hash, send } from "../lib/push.mjs";

export default async (req) => {
  const store = subs();
  if (req.method === "GET") {
    const ep = new URL(req.url).searchParams.get("endpoint");
    if (!ep) return Response.json({ publicKey: Netlify.env.get("VAPID_PUBLIC_KEY") });
    const rec = await store.get(await hash(ep), { type: "json" });
    return Response.json({ publicKey: Netlify.env.get("VAPID_PUBLIC_KEY"), prefs: rec?.prefs || null });
  }
  const raw = await req.text();
  if (raw.length > 4096) return new Response("too large", { status: 413 });
  let body = null;
  try { body = JSON.parse(raw); } catch (e) {}
  const sub = body?.sub;
  if (!sub?.endpoint || !/^https:\/\//.test(sub.endpoint)) return new Response("bad subscription", { status: 400 });
  const key = await hash(sub.endpoint);
  if (req.method === "DELETE") {
    await store.delete(key);
    return Response.json({ ok: true });
  }
  const prefs = { free: body.prefs?.free !== false, deals: !!body.prefs?.deals };
  const existed = await store.get(key);
  await store.setJSON(key, { sub, prefs, created: Date.now() });
  if (!existed) {
    await send(sub, {
      title: "Benachrichtigungen sind an",
      body: prefs.deals ? "Du hörst von neuen Gratis-Spielen und grossen Rabatten." : "Du hörst von neuen Gratis-Spielen auf Steam.",
      url: "/",
      tag: "welcome",
    });
  }
  return Response.json({ ok: true, prefs });
};

export const config = { path: "/api/subscribe", method: ["GET", "POST", "DELETE"] };
