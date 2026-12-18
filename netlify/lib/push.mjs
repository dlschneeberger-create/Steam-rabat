// Gemeinsame Helfer für Push-Benachrichtigungen
import webpush from "web-push";
import { getStore } from "@netlify/blobs";

export const subs = () => getStore("push-subs");
export const state = () => getStore("push-state");

export async function hash(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

let ready = false;
function setup() {
  if (ready) return;
  webpush.setVapidDetails(
    "https://steam-deals-live.netlify.app",
    Netlify.env.get("VAPID_PUBLIC_KEY"),
    Netlify.env.get("VAPID_PRIVATE_KEY")
  );
  ready = true;
}

// Sendet an ein Abo; gibt false zurück, wenn das Abo nicht mehr gilt
export async function send(sub, payload) {
  setup();
  try {
    await webpush.sendNotification(sub, JSON.stringify(payload), { TTL: 60 * 60 * 24, urgency: "normal" });
    return true;
  } catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) return false;
    console.log("push error", e.statusCode, e.body);
    return true;
  }
}
