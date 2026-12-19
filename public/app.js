{
const $ = (i) => document.getElementById(i);

// ---- Version: steht in index.html (meta app-version) und in version.json – bei jeder Änderung beide hochzählen ----
const VERSION = document.querySelector('meta[name="app-version"]')?.content || "?";
const CHANGES = [
  ["2.1", "19.12.2026", ["Neuer Tab „Multiplayer“: Spiele ab 2 Spielern, Gratis zuerst, dann höchster Rabatt", "Wahl zwischen „Neu (14 Tage)“ und „Alle Angebote“", "Spielmodi beim Preis: Online-Koop, gegeneinander, Splitscreen, MMO …", "Schliessen-Knopf unten rechts – mit dem Daumen erreichbar", "Fenster schiebt sich auf dem Handy von unten hoch, nach unten wischen schliesst", "„In Steam öffnen“ unten neben dem Schliessen-Knopf", "Tastatur verschwindet, wenn ein Spiel geöffnet wird", "Tipp auf eine Nachricht öffnet genau dieses Angebot in der App"]],
  ["2.0", "18.12.2026", ["„Neu“: Gratis-Spiele ganz oben, die mit der besten Bewertung zuerst", "Danach die reduzierten Spiele, höchster Rabatt zuerst", "Gratis-Spiele in „Neu“ mit grünem Schild und Rahmen"]],
  ["1.9", "18.12.2026", ["Neuer Tab „Neu“: beliebte neue Spiele auf Steam, neueste zuerst", "Spiele verschwinden nach 14 Tagen von selbst aus „Neu“", "Mit Erscheinungsdatum und Steam-Bewertung (z. B. „Sehr positiv · 92%“)"]],
  ["1.8", "18.12.2026", ["Bilder wischen viel leichter: kurzer Schwung oder ein Achtel der Breite reicht, auch schräg mit dem Daumen", "Gleiten passt sich dem Schwung an", "Liste dahinter scrollt nicht mehr mit, wenn ein Spiel offen ist", "Kein Zoom mehr bei schnellem Doppeltipp", "Spielkarten bleiben nach dem Antippen nicht mehr blau umrandet", "Sichtbares Feedback beim Antippen", "Zum Aktualisieren herunterziehen (App vom Home-Bildschirm)", "„Suchen“ auf der Tastatur schliesst sie"]],
  ["1.7", "18.12.2026", ["Bilder und Trailer gleiten beim Wischen sauber zum nächsten Bild und rasten ein", "Pfeile und Zähler unter den Bildern", "Bilder laden erst kurz bevor sie drankommen (spart Datenvolumen)", "Kein blauer Rahmen mehr um das Schliessen-Kreuz beim Öffnen"]],
  ["1.6", "18.12.2026", ["Hinweis oben, sobald eine neue Version online ist", "Funktioniert auch ohne Internet mit der zuletzt geladenen Liste", "Knopf „App teilen“ für Kollegen", "Zwischenspeicher lässt sich nicht mehr umgehen (Schutz für Steam-Abfragen)", "Richtiges App-Symbol auf dem iPhone"]],
  ["1.5", "18.12.2026", ["Versionsnummer und diese Liste", "Kein fremder Video-Abspieler mehr, Trailer nur noch vom Browser selbst", "Seite erscheint nicht in Google und anderen Suchmaschinen", "Schutz gegen zu viele Anfragen in kurzer Zeit"]],
  ["1.4", "18.12.2026", ["Sicherheits-Regeln gegen eingeschleusten Code", "Bilder über Netlify statt direkt von Steam", "Keine Google-Schrift mehr", "Trailer laden erst beim Antippen", "Seite Datenschutz"]],
  ["1.3", "18.12.2026", ["Fehler behoben: Enddaten, abgelaufene Aktionen, leere Liste bei Steam-Ausfall, Video lief weiter"]],
  ["1.2", "18.12.2026", ["Alarm für neue Gratis-Spiele und grosse Rabatte", "App-Symbol für den Home-Bildschirm"]],
  ["1.1", "18.12.2026", ["Knopf „In Steam öffnen“ funktioniert auf dem iPhone"]],
  ["1.0", "18.12.2026", ["Erste Version mit Live-Daten von Steam"]],
];
// iOS zeigt das Antipp-Feedback (:active) nur, wenn die Seite auf Berührungen hört
document.addEventListener("touchstart", () => {}, { passive: true });
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = (t) => new Date(t).toLocaleString("de-CH", {timeZone:"Europe/Zurich",weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
const left = (t) => { const ms = t - Date.now(); if (ms <= 0) return "abgelaufen"; const d = Math.floor(ms/864e5), h = Math.floor(ms%864e5/36e5), m = Math.floor(ms%36e5/6e4); return d ? `${d} T ${h} Std` : `${h} Std ${m} Min`; };
// Datenschutz: Bilder laufen über das Netlify-Bild-CDN dieser Seite, Steam sieht so die IP der Besucher nicht.
// Nur bekannte Bild-Server sind erlaubt (dieselbe Liste steht in netlify.toml).
const IMG_HOST = /^(shared|cdn|store|media)\.(akamai|fastly|cloudflare)\.steamstatic\.com$|^steamcdn-a\.akamaihd\.net$|^www\.gamerpower\.com$/;
const px = (u, w) => { try { const x = new URL(u); if (x.protocol !== "https:" || !IMG_HOST.test(x.hostname)) return ""; return `/.netlify/images?url=${encodeURIComponent(x.href)}&w=${w}&fm=webp&q=75`; } catch (e) { return ""; } };
let data = null, tab = "deals", limit = 60;
let mpAll = false; // Multiplayer: false = nur neue Spiele (14 Tage), true = alle aktuellen Angebote
try { const t = localStorage.getItem("tab"); tab = ["pop", "new", "mp"].includes(t) ? t : "deals"; mpAll = localStorage.getItem("mpAll") === "1"; } catch (e) {}

// Handy: steam:// gibt es dort nicht – der normale Shop-Link öffnet die Steam-App (Universal Link), falls installiert
const MOBILE = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
function links(g) {
  if (!g.id) return /^https:\/\//.test(g.url || "") ? `<a class="btn app" href="${esc(g.url)}" target="_blank" rel="noopener noreferrer">Gratis holen</a>` : "";
  const shop = `https://store.steampowered.com/app/${g.id}/`;
  if (MOBILE) return `<a class="btn app" href="${shop}">In Steam öffnen</a>`;
  return `<a class="btn app" href="steam://store/${g.id}">In Steam-App öffnen</a>
          <a class="btn web" href="${shop}" target="_blank" rel="noopener noreferrer">Im Shop</a>`;
}
// „Erschienen heute / gestern / vor 3 Tagen“ – nach Kalendertagen in Zürich
const dayZ = (t) => Date.parse(new Date(t).toLocaleDateString("en-CA", { timeZone: "Europe/Zurich" }));
function ago(t) {
  const d = Math.round((dayZ(Date.now()) - dayZ(t)) / 864e5);
  return d <= 0 ? "heute" : d === 1 ? "gestern" : `vor ${d} Tagen`;
}
const dateZ = (t) => new Date(t).toLocaleDateString("de-CH", { timeZone: "Europe/Zurich", weekday: "short", day: "numeric", month: "short" });
// Steam-Bewertung als farbiges Schild (Farben wie bei Steam: blau gut, beige gemischt, rot schlecht)
function review(r) {
  if (!r || !r.label) return "";
  const cls = r.pct >= 70 ? "rv-good" : r.pct >= 40 ? "rv-mixed" : r.pct != null ? "rv-bad" : "";
  const pct = r.pct != null && r.n >= 10 ? ` · ${r.pct}%` : "";
  return `<span class="rv ${cls}">${esc(r.label)}${esc(pct)}</span>`;
}
// Gratis spielbar? (Steam zeigt „Kostenlos“ / „Kostenlos spielbar“ / „Free“ oder 100 % Rabatt)
const isFree = (g) => g.disc === 100 || (g.price === 0 && /kostenlos|gratis|free/i.test(g.fin || ""));
// Sortierung für „Neu“: 1. Gratis-Spiele (beste Bewertung zuerst), 2. reduziert (höchster Rabatt zuerst),
// 3. der Rest (neueste zuerst). Bei Gleichstand gewinnt die bessere Bewertung, dann das neuere Spiel.
const score = (g) => (g.review?.pct ?? -1) * 1e6 + Math.min(g.review?.n || 0, 999999);
function sortNew(a, b) {
  const ga = isFree(a) ? 0 : a.disc > 0 ? 1 : 2, gb = isFree(b) ? 0 : b.disc > 0 ? 1 : 2;
  if (ga !== gb) return ga - gb;
  if (ga === 1 && a.disc !== b.disc) return b.disc - a.disc;
  if (ga < 2 && score(a) !== score(b)) return score(b) - score(a);
  return (b.released || 0) - (a.released || 0);
}
// ---- Spielmodi (Steam sagt nur die Art, keine genaue Spielerzahl) ----
const MP_LABEL = { 38: "Online-Koop", 39: "Splitscreen-Koop", 48: "LAN-Koop", 9: "Koop", 36: "Online gegeneinander", 37: "Splitscreen gegeneinander", 47: "LAN gegeneinander", 49: "Gegeneinander", 24: "Splitscreen", 20: "MMO", 44: "Remote Play Together", 27: "Crossplay", 1: "Mehrspieler" };
const MP_ORDER = [38, 39, 48, 9, 36, 37, 47, 49, 24, 20, 44, 27, 1];
function modeList(mp) {
  const has = new Set(mp || []);
  if (has.has(38) || has.has(39) || has.has(48)) has.delete(9);      // genaueres Koop vorhanden
  if (has.has(36) || has.has(37) || has.has(47)) has.delete(49);      // genaueres „gegeneinander“ vorhanden
  if (has.has(37) || has.has(39)) has.delete(24);                     // Splitscreen schon genauer genannt
  if ([...has].some((c) => c !== 1)) has.delete(1);                    // „Mehrspieler“ nur, wenn sonst nichts
  return MP_ORDER.filter((c) => has.has(c)).map((c) => MP_LABEL[c]);
}
const PEOPLE = '<svg class="ppl" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2" fill="currentColor"/><circle cx="17" cy="9" r="2.6" fill="currentColor"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5z" fill="currentColor"/><path d="M15.5 13.6c3 .2 5.5 2 5.5 5.4h-4.6" fill="currentColor"/></svg>';
function modes(g, detail = false) {
  if (!g?.mp?.length) return "";
  const list = modeList(g.mp), who = g.mp.includes(20) ? "viele Spieler" : "ab 2 Spieler";
  const shown = detail ? list : list.slice(0, 3);
  return `<div class="mp">${PEOPLE}<strong>${who}</strong>${shown.map((m) => `<span>${esc(m)}</span>`).join("")}</div>`;
}
function card(g, mode) {
  const free = mode === "free";
  const list = mode === "pop" || mode === "new" || mode === "mp"; // Listen ohne Pflicht-Rabatt
  const price = list
    ? (g.disc > 0 && g.orig ? `<div class="pr"><s>${esc(g.orig)}</s><b>${esc(g.fin)}</b></div>` : `<div class="pr"><b>${esc(g.fin || g.orig || "")}</b></div>`)
    : free
      ? `<div class="pr">${g.orig ? `<s>${esc(g.orig)}</s>` : ""}<b class="g">Gratis</b>${g.dlc ? '<span class="end">DLC</span>' : ""}</div>`
      : `<div class="pr"><s>${esc(g.orig)}</s><b>${esc(g.fin)}</b></div>`;
  const onSale = g.disc > 0;
  const rel = (mode === "new" || mode === "mp") && g.released ? `<div class="end">Erschienen <strong>${esc(ago(g.released))}</strong> · ${esc(dateZ(g.released))} ${review(g.review)}</div>` : "";
  const end = list && !onSale ? "" : g.end
    ? `<div class="end">${free ? "Gratis bis" : "Rabatt endet"} <strong>${esc(fmt(g.end))}</strong> · noch <span class="left" data-end="${Number(g.end)}">${esc(left(g.end))}</span></div>`
    : list ? "" : `<div class="end">Enddatum nicht angegeben</div>`;
  const newFree = (mode === "new" || mode === "mp") && isFree(g);
  const badge = newFree ? `<span class="badge">GRATIS</span>` : list && !onSale ? "" : `<span class="badge">${free || g.disc === 100 ? "GRATIS" : "−" + g.disc + "%"}</span>`;
  const img = px(g.img, 616) || px(g.img2, 616), fb2 = px(g.img2, 616);
  const fb = fb2 && fb2 !== img ? ` data-fb="${esc(fb2)}"` : "";
  return `<article class="c${free || newFree ? " free" : ""}" data-id="${g.id ?? ""}" tabindex="0">
    <div class="pic">${img ? `<img loading="lazy" src="${esc(img)}" alt=""${fb}>` : ""}${badge}${g.id ? '<span class="play">▶ Bilder & Trailer</span>' : ""}</div>
    <div class="b"><h3>${esc(g.name)}</h3>${price}${mode === "mp" ? modes(g) : ""}${rel}${end}<div class="acts">${links(g)}</div></div></article>`;
}
function draw() {
  $("t-deals").setAttribute("aria-selected", tab === "deals");
  $("t-pop").setAttribute("aria-selected", tab === "pop");
  $("t-new").setAttribute("aria-selected", tab === "new");
  $("t-mp").setAttribute("aria-selected", tab === "mp");
  if (!data) return;
  const q = $("q").value.trim().toLowerCase();
  const f = (a) => a.filter((g) => g.name.toLowerCase().includes(q));
  let h = "";
  if (tab === "deals") {
    const fr = f(data.free), dl = f(data.deals);
    h += `<h2>Gratis zum Behalten <small>${fr.length}</small></h2>`;
    h += fr.length ? `<div class="grid">${fr.map((g) => card(g, "free")).join("")}</div>` : `<p class="msg">Gerade ist kein Spiel gratis zum Behalten.</p>`;
    h += `<h2>Reduziert <small>${dl.length} · höchster Rabatt zuerst</small></h2>`;
    h += `<div class="grid">${dl.slice(0, limit).map((g) => card(g, "deal")).join("")}</div>`;
    if (dl.length > limit) h += `<button class="more" id="more">Mehr anzeigen (${dl.length - limit})</button>`;
  } else if (tab === "mp") {
    // Multiplayer: neue Spiele (14 Tage) oder alle aktuellen Angebote; Gratis zuerst, dann höchster Rabatt
    const pool = new Map();
    const add = (a) => (a || []).forEach((g) => { if (g.id && g.mp?.length && !pool.has(g.id)) pool.set(g.id, g); });
    if (mpAll) { add(data.free); add(data.deals); add((data.popular || []).filter((g) => g.disc > 0 || isFree(g))); add((data.fresh || []).filter((g) => g.disc > 0 || isFree(g))); }
    else add(data.fresh);
    const mp = f([...pool.values()]).sort(sortNew);
    h += `<div class="chips" role="group" aria-label="Auswahl"><button type="button" class="chip" id="mp-new" aria-pressed="${!mpAll}">Neu (14 Tage)</button><button type="button" class="chip" id="mp-all" aria-pressed="${mpAll}">Alle Angebote</button></div>`;
    h += `<h2>Multiplayer <small>${mp.length} · ${mpAll ? "gratis oder reduziert" : "neu erschienen"} · Gratis zuerst, dann höchster Rabatt</small></h2>`;
    h += mp.length
      ? `<div class="grid">${mp.slice(0, limit).map((g) => card(g, "mp")).join("")}</div>`
      : `<p class="msg">${data.fresh && (data.fresh.some((g) => g.mp) || data.deals.some((g) => g.mp)) ? "Gerade nichts für mehrere Spieler in dieser Auswahl." : "Spielmodi kommen mit der nächsten Aktualisierung."}</p>`;
    if (mp.length > limit) h += `<button class="more" id="more">Mehr anzeigen (${mp.length - limit})</button>`;
  } else if (tab === "new") {
    const nw = f(data.fresh || []).slice().sort(sortNew);
    const days = Number(data.freshDays) || 14;
    h += `<h2>Neu auf Steam <small>${nw.length} · letzte ${days} Tage · Gratis zuerst, dann höchster Rabatt</small></h2>`;
    h += nw.length
      ? `<div class="grid">${nw.slice(0, limit).map((g) => card(g, "new")).join("")}</div>`
      : `<p class="msg">${data.fresh ? "In den letzten " + days + " Tagen ist nichts Beliebtes neu erschienen." : "Neue Spiele gibt es ab der nächsten Aktualisierung."}</p>`;
    if (nw.length > limit) h += `<button class="more" id="more">Mehr anzeigen (${nw.length - limit})</button>`;
  } else {
    const p = f(data.popular);
    h += `<h2>Beliebteste Spiele <small>${p.length}</small></h2><div class="grid">${p.map((g) => card(g, "pop")).join("")}</div>`;
  }
  $("main").innerHTML = h;
  const mpSet = (v) => { mpAll = v; limit = 60; try { localStorage.setItem("mpAll", v ? "1" : "0"); } catch (e) {} draw(); };
  $("mp-new")?.addEventListener("click", () => mpSet(false));
  $("mp-all")?.addEventListener("click", () => mpSet(true));
  $("more")?.addEventListener("click", () => { limit += 60; draw(); });
}
const hhmm = (t) => new Date(t).toLocaleString("de-CH", { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit", ...(Date.now() - t > 864e5 ? { day: "numeric", month: "short" } : {}) });
async function load() {
  $("upd").textContent = "Lädt …";
  $("upd").classList.remove("offline");
  try {
    const r = await fetch("/api/deals", { cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    const fresh = await r.json();
    if (!Array.isArray(fresh?.deals) || !Array.isArray(fresh?.free) || !Array.isArray(fresh?.popular)) throw new Error("bad data");
    data = fresh;
    // Kommt die Liste aus dem Speicher (kein Internet), sieht man das am Zeitstempel
    const fromCache = r.headers.get("x-from-cache") === "1";
    $("upd").textContent = (fromCache ? "Offline · Stand " : "Aktualisiert ") + hhmm(data.updated);
    $("upd").classList.toggle("offline", fromCache);
    draw();
  } catch (e) {
    // Bereits geladene Liste behalten, nur den Fehler melden
    $("upd").textContent = data ? "Aktualisieren fehlgeschlagen" : "Fehler";
    if (!data) $("main").innerHTML = navigator.onLine === false
      ? `<p class="msg">Kein Internet. Sobald du wieder online bist, lädt die Liste von selbst.</p>`
      : `<p class="msg">Steam ist gerade nicht erreichbar. Versuch es gleich nochmal mit „Neu laden“.</p>`;
  }
}
let hls = null; // kein fremder Video-Abspieler mehr (Datenschutz): nur was der Browser selbst kann
// Videos nur von Steams eigenen Servern über https abspielen
const okVideo = (u) => { try { const x = new URL(u); return x.protocol === "https:" && /(^|\.)steamstatic\.com$|(^|\.)akamaihd\.net$/.test(x.hostname); } catch (e) { return false; } };
async function playTrailer(m, my) {
  const v = document.createElement("video");
  v.controls = true; v.playsInline = true; v.autoplay = true; v.preload = "auto";
  $("tr").replaceWith(v);
  if (okVideo(m.mp4) || okVideo(m.webm)) {
    if (okVideo(m.webm) && v.canPlayType("video/webm")) v.src = m.webm; else v.src = m.mp4 || m.webm;
  } else if (v.canPlayType("application/vnd.apple.mpegurl")) {
    v.src = m.hls; // Browser, die dieses Format selbst können (z. B. Safari auf iPhone, iPad und Mac)
  } else {
    // Browser kann dieses Format nicht: Trailer auf Steam ansehen statt fremden Code nachzuladen
    const a = document.createElement("a");
    a.className = "trailer"; a.href = `https://store.steampowered.com/app/${m.app || ""}/`; a.target = "_blank"; a.rel = "noopener noreferrer";
    a.innerHTML = "<span>Trailer auf Steam ansehen</span>";
    v.replaceWith(a);
    return;
  }
  v.play?.().catch(() => {});
}
let openSeq = 0;
async function open(id) {
  const d = $("dlg"), my = ++openSeq;
  cleanup();
  $("dt").textContent = "Lädt …"; $("dm").innerHTML = ""; $("dd").innerHTML = ""; $("dacts").innerHTML = "";
  showSheet(d);
  try {
    const r = await fetch("/api/details?id=" + encodeURIComponent(id));
    const x = await r.json();
    if (my !== openSeq || !d.open) return; // inzwischen geschlossen oder anderes Spiel geöffnet
    if (x.error) throw new Error(x.error);
    $("dt").textContent = x.name;
    // Trailer: erst beim Antippen wird etwas von Steam geladen
    const m = x.movies.find((v) => okVideo(v.mp4) || okVideo(v.webm) || okVideo(v.hls));
    const slides = [];
    if (m) slides.push(`<button class="trailer" id="tr" type="button">${px(m.thumb, 1280) ? `<img src="${esc(px(m.thumb, 1280))}" alt="" draggable="false">` : ""}<span>Trailer abspielen</span></button>`);
    // Bilder erst laden, wenn sie gleich drankommen (spart Datenvolumen)
    x.shots.map((s) => px(s, 1280)).filter(Boolean).forEach((s) => slides.push(`<img data-src="${esc(s)}" alt="" draggable="false">`));
    if (!slides.length && px(x.header, 920)) slides.push(`<img data-src="${esc(px(x.header, 920))}" alt="" draggable="false">`);
    $("dm").innerHTML = `<div class="track" id="dtrack">${slides.map((h) => `<div class="slide">${h}</div>`).join("")}</div>`;
    gallery($("dm"));
    $("tr")?.addEventListener("click", () => playTrailer({ ...m, app: x.id }, my));
    const all = [...(data?.free || []), ...(data?.deals || []), ...(data?.popular || []), ...(data?.fresh || [])];
    const g = all.find((a) => a.id === x.id) || { id: x.id };
    $("dd").innerHTML = `<div class="tags">${x.genres.map((t) => `<span>${esc(t)}</span>`).join("")}</div>
      <p>${esc(x.text)}</p><p class="end">${esc(x.dev)}${x.release ? " · " + esc(x.release) : ""}</p>${modes(g, true)}`;
    $("dacts").innerHTML = links(g); // „In Steam öffnen“ unten neben dem Schliessen-Knopf
  } catch (e) {
    if (my === openSeq) $("dt").textContent = "Details nicht verfügbar";
  }
}
// ---- Bildergalerie ----
// Das Wischen steuert die App selbst: Safari lässt Bilder in Fenstern sonst stehen, wo man loslässt.
// Ein kurzer Schwung oder ein halbes Bild weit reicht, dann gleitet sie zum nächsten Bild und rastet ein.
let gal = null;
function gallery(root) {
  const track = root.querySelector(".track");
  const n = track ? track.children.length : 0;
  gal = null;
  if (!n) return;
  const load = (k) => { const img = track.children[k]?.querySelector("img[data-src]"); if (img) { img.src = img.dataset.src; delete img.dataset.src; } };
  let nav = null;
  if (n > 1) {
    nav = document.createElement("div");
    nav.className = "gnav";
    nav.innerHTML = `<button type="button" class="gprev" aria-label="Vorheriges Bild">‹</button><span class="gcount" aria-live="polite"></span><button type="button" class="gnext" aria-label="Nächstes Bild">›</button>`;
    root.append(nav);
  }
  let i = 0;
  const set = (k, anim = true) => {
    i = Math.max(0, Math.min(n - 1, k));
    track.classList.toggle("anim", anim);
    track.style.transform = `translate3d(${-i * 100}%,0,0)`;
    load(i); load(i + 1); load(i - 1);
    // Trailer anhalten, wenn er aus dem Bild geschoben wird
    track.querySelectorAll("video").forEach((v) => { if (!track.children[i].contains(v)) v.pause(); });
    if (nav) {
      nav.querySelector(".gcount").textContent = `${i + 1} / ${n}`;
      nav.querySelector(".gprev").disabled = i === 0;
      nav.querySelector(".gnext").disabled = i === n - 1;
    }
  };
  set(0, false);
  if (n < 2) return;
  const go = (k) => { track.style.transitionDuration = ""; set(k); }; // Pfeile und Tastatur: normale Geschwindigkeit
  nav.querySelector(".gprev").addEventListener("click", () => go(i - 1));
  nav.querySelector(".gnext").addEventListener("click", () => go(i + 1));

  // Leichtgängig wie die Fotos-App:
  // – schon ein kurzer Wisch (ca. 20 px, schnell) oder ein Achtel der Breite reicht
  // – Schwung wird über die letzten 120 ms gemessen, auch wenn der Daumen kurz vor dem Loslassen bremst
  // – schräges Wischen mit dem Daumen (Bogen) zählt noch als seitlich (bis ca. 58°)
  // – auf Touch-Geräten mit Touch-Events, damit Safari den Wisch nicht als „nach unten scrollen“ abbricht
  let drag = false, lock = null, x0 = 0, y0 = 0, dx = 0, t0 = 0, w = 1, moved = false, samples = [];
  const start = (x, y) => {
    drag = true; lock = null; moved = false; dx = 0;
    x0 = x; y0 = y; t0 = performance.now(); w = root.clientWidth || 1; samples = [[t0, x]];
  };
  const move = (x, y) => {
    if (!drag) return false;
    const mx = x - x0, my = y - y0;
    if (lock === null) {
      if (Math.hypot(mx, my) < 5) return false;
      lock = Math.abs(mx) * 1.6 >= Math.abs(my) ? "x" : "y";
    }
    if (lock !== "x") return false;
    moved = true;
    const now = performance.now();
    samples.push([now, x]);
    while (samples.length > 2 && now - samples[0][0] > 120) samples.shift();
    dx = mx;
    if ((i === 0 && dx > 0) || (i === n - 1 && dx < 0)) dx /= 3; // Widerstand am Anfang und Ende
    track.classList.remove("anim");
    track.style.transitionDuration = "";
    track.style.transform = `translate3d(calc(${-i * 100}% + ${dx}px),0,0)`;
    return true;
  };
  const end = () => {
    if (!drag) return;
    drag = false;
    if (lock !== "x") return;
    const now = performance.now();
    const recent = samples.filter((p) => now - p[0] < 120);
    const a = recent[0], z = recent[recent.length - 1];
    const v = a && z && z[0] > a[0] ? (z[1] - a[1]) / (z[0] - a[0]) : 0; // px pro ms, minus = nach links
    const quick = now - t0 < 300 && Math.abs(dx) > 18;
    let dir = 0;
    if (Math.abs(v) > 0.12) dir = v < 0 ? 1 : -1;                 // Schwung entscheidet
    else if (Math.abs(dx) > w * 0.12) dir = dx < 0 ? 1 : -1;      // sonst die Strecke
    else if (quick) dir = dx < 0 ? 1 : -1;                        // kurzer, schneller Wisch
    // Je schneller der Schwung, desto schneller gleitet das Bild ins Ziel
    const rest = Math.abs((dir ? w : 0) - Math.abs(dx));
    const ms = Math.round(Math.max(160, Math.min(340, Math.abs(v) > 0.1 ? rest / Math.abs(v) * 1.6 : 300)));
    track.style.transitionDuration = ms + "ms";
    set(i + dir);
  };
  if ("ontouchstart" in window) {
    track.addEventListener("touchstart", (e) => { if (e.touches.length === 1) start(e.touches[0].clientX, e.touches[0].clientY); else drag = false; }, { passive: true });
    track.addEventListener("touchmove", (e) => { if (drag && move(e.touches[0].clientX, e.touches[0].clientY) && e.cancelable) e.preventDefault(); }, { passive: false });
    track.addEventListener("touchend", end);
    track.addEventListener("touchcancel", end);
  }
  // Maus am Computer
  // Maus erst „festhalten“, wenn wirklich seitlich gezogen wird – sonst kommt ein normaler Klick (z. B. auf den Trailer) nicht mehr an
  track.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" && e.button === 0) start(e.clientX, e.clientY); });
  track.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    if (move(e.clientX, e.clientY) && !track.hasPointerCapture(e.pointerId)) { try { track.setPointerCapture(e.pointerId); } catch (err) {} }
  });
  track.addEventListener("pointerup", (e) => { if (e.pointerType === "mouse") end(); });
  track.addEventListener("pointercancel", (e) => { if (e.pointerType === "mouse") end(); });
  // Nach dem Wischen keinen versehentlichen Tipp auslösen (z. B. Trailer starten)
  track.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  gal = { prev: () => go(i - 1), next: () => go(i + 1) };
}
document.addEventListener("keydown", (e) => {
  if (!$("dlg").open || !gal || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  if (e.key === "ArrowLeft") { gal.prev(); e.preventDefault(); }
  if (e.key === "ArrowRight") { gal.next(); e.preventDefault(); }
});

// Video stoppen und Player aufräumen – auch beim Schliessen per Wischen oder Esc
function cleanup() { $("dm").querySelectorAll("video").forEach((v) => { v.pause(); v.removeAttribute("src"); }); hls?.destroy(); hls = null; }
function close() { openSeq++; $("dlg").close(); }
$("dx").addEventListener("click", close);
$("dx2").addEventListener("click", close);
$("dlg").addEventListener("click", (e) => { if (e.target === $("dlg")) close(); });
$("dlg").addEventListener("close", () => { openSeq++; cleanup(); gal = null; $("dm").innerHTML = ""; $("dacts").innerHTML = ""; });
// Ersatzbild, falls das grosse Bild nicht lädt (ohne Inline-Code)
document.addEventListener("error", (e) => { const i = e.target; if (i.tagName === "IMG" && i.dataset.fb) { const f = i.dataset.fb; delete i.dataset.fb; i.src = f; } }, true);
$("main").addEventListener("click", (e) => { if (e.target.closest("a")) return; const c = e.target.closest(".c"); if (c?.dataset.id) open(c.dataset.id); });
$("main").addEventListener("keydown", (e) => { const c = e.target.closest(".c"); if (e.key === "Enter" && c?.dataset.id) open(c.dataset.id); });
const setTab = (t) => { tab = t; limit = 60; try { localStorage.setItem("tab", t); } catch (e) {} draw(); scrollTo(0, 0); };
$("t-deals").addEventListener("click", () => setTab("deals"));
$("t-pop").addEventListener("click", () => setTab("pop"));
$("t-new").addEventListener("click", () => setTab("new"));
$("t-mp").addEventListener("click", () => setTab("mp"));
$("q").addEventListener("input", draw);
$("q").addEventListener("keydown", (e) => { if (e.key === "Enter") e.target.blur(); }); // „Suchen“ auf der Tastatur schliesst sie
$("ref").addEventListener("click", load);
document.addEventListener("visibilitychange", () => { if (document.hidden) return; checkUpdate(); if (data && Date.now() - data.updated > 6e5) load(); });
addEventListener("online", load);

// ---- Neue Version erkennen: version.json wird nie zwischengespeichert ----
async function checkUpdate() {
  try {
    const r = await fetch("/version.json?t=" + Date.now(), { cache: "no-store" });
    if (r.headers.get("x-from-cache") === "1") return;
    const { version } = await r.json();
    if (typeof version === "string" && /^[0-9.]{1,10}$/.test(version) && version !== VERSION) {
      $("upv").textContent = version;
      $("upbar").hidden = false;
    }
  } catch (e) {}
}
$("upbtn").addEventListener("click", async () => {
  try { const rg = await navigator.serviceWorker?.getRegistration(); await rg?.update(); } catch (e) {}
  location.reload();
});
setInterval(checkUpdate, 30 * 60000);

// ---- App teilen (Link an Kollegen) ----
$("share").addEventListener("click", async () => {
  const url = location.origin + "/";
  try {
    if (navigator.share) { await navigator.share({ title: "Steam Deals live", text: "Gratis-Spiele und Rabatte auf Steam, live:", url }); return; }
    await navigator.clipboard.writeText(url);
    $("sharemsg").textContent = "Link kopiert.";
  } catch (e) {
    if (e?.name !== "AbortError") $("sharemsg").textContent = url;
  }
});
// Countdowns jede Minute nachführen, ohne die ganze Liste neu zu bauen
setInterval(() => { document.querySelectorAll(".left[data-end]").forEach((s) => { s.textContent = left(Number(s.dataset.end)); }); }, 60000);
draw(); load(); checkUpdate();

// ---- Sprung aus einer Nachricht: #spiel-123 öffnet das Spiel, #gratis / #beliebt / #neu den Bereich ----
function route(hash) {
  const h = String(hash || "").replace(/^#/, "");
  if (!h) return;
  const m = h.match(/^spiel-(\d{1,10})$/);
  if (m) { for (const d of document.querySelectorAll("dialog[open]")) if (d.id !== "dlg") d.close(); open(m[1]); }
  else if (h === "gratis") setTab("deals");
  else if (h === "beliebt") setTab("pop");
  else if (h === "neu") setTab("new");
  try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {} // nicht beim Neuladen nochmals öffnen
}
addEventListener("hashchange", () => route(location.hash));
route(location.hash); // App wurde mit einem Spiel-Link gestartet (z. B. aus einer Nachricht)
navigator.serviceWorker?.addEventListener("message", (e) => { if (e.data?.type === "open" && typeof e.data.hash === "string") route(e.data.hash); });

// ---- Benachrichtigungen ----
const IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const STANDALONE = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const CAN = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
let reg = null, cur = null;
const b64 = (s) => { const p = "=".repeat((4 - s.length % 4) % 4); const r = atob((s + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
// Service Worker immer frisch vom Server holen (updateViaCache), für Offline-Modus und Benachrichtigungen
const swReady = "serviceWorker" in navigator ? navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => null) : Promise.resolve(null);
async function nstate() {
  reg = await swReady;
  if (CAN && reg) cur = await reg.pushManager.getSubscription().catch(() => null);
  $("bell").classList.toggle("on", !!cur);
  $("bellt").textContent = cur ? "Alarm an" : "Alarm";
}
async function nopen() {
  $("nmsg").textContent = "";
  const hint = $("nhint");
  hint.innerHTML = "";
  let blocked = false;
  if (IOS && !STANDALONE) { hint.innerHTML = `<p class="hint">Auf dem iPhone geht das nur, wenn die Seite auf dem Home-Bildschirm liegt: In Safari auf <b>Teilen</b> tippen, dann <b>Zum Home-Bildschirm</b>. Danach die App von dort öffnen und hier einschalten.</p>`; blocked = true; }
  else if (!CAN) { hint.innerHTML = `<p class="hint">Dieser Browser kann leider keine Benachrichtigungen empfangen.</p>`; blocked = true; }
  else if (Notification.permission === "denied") { hint.innerHTML = `<p class="hint">Benachrichtigungen sind für diese Seite blockiert. Erlaube sie in den Einstellungen deines Geräts und versuch es nochmal.</p>`; }
  $("non").hidden = blocked;
  $("noff").hidden = !cur;
  $("non").textContent = cur ? "Einstellungen speichern" : "Einschalten";
  if (cur) {
    try { const r = await fetch("/api/subscribe?endpoint=" + encodeURIComponent(cur.endpoint)); const j = await r.json(); if (j.prefs) { $("pf").checked = j.prefs.free; $("pd").checked = j.prefs.deals; } } catch (e) {}
  }
  showSheet($("np"));
}
async function non() {
  if (!$("pf").checked && !$("pd").checked) { $("nmsg").textContent = "Hake mindestens eine Art von Nachricht an."; return; }
  const btn = $("non"); btn.disabled = true; $("nmsg").textContent = "Einen Moment …";
  try {
    if (Notification.permission !== "granted") {
      const p = await Notification.requestPermission();
      if (p !== "granted") throw new Error("Du hast die Benachrichtigungen nicht erlaubt.");
    }
    reg = reg || await swReady || await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
    await navigator.serviceWorker.ready;
    if (!cur) {
      const { publicKey } = await (await fetch("/api/subscribe")).json();
      cur = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(publicKey) });
    }
    const r = await fetch("/api/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sub: cur.toJSON(), prefs: { free: $("pf").checked, deals: $("pd").checked } }) });
    if (!r.ok) throw new Error("Speichern hat nicht geklappt.");
    $("nmsg").textContent = "Ist eingeschaltet. Du bekommst gleich eine Test-Nachricht.";
    $("noff").hidden = false; $("non").textContent = "Einstellungen speichern";
  } catch (e) {
    $("nmsg").textContent = e.message || "Hat nicht geklappt.";
  }
  btn.disabled = false; nstate();
}
async function noff() {
  try {
    if (cur) { await fetch("/api/subscribe", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ sub: cur.toJSON() }) }); await cur.unsubscribe(); }
    cur = null; $("nmsg").textContent = "Ausgeschaltet."; $("noff").hidden = true; $("non").textContent = "Einschalten";
  } catch (e) { $("nmsg").textContent = "Hat nicht geklappt."; }
  nstate();
}
// ---- Version anzeigen ----
$("ver").innerHTML = `Version <b>${esc(VERSION)}</b> · Was ist neu?`;
$("ver").addEventListener("click", () => {
  $("vt").textContent = `Version ${VERSION}`;
  $("vb").innerHTML = CHANGES.map(([v, d, items]) => `<h4>Version ${esc(v)} <small class="upd">${esc(d)}</small></h4><ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`).join("");
  showSheet($("vp"));
});
$("vx").addEventListener("click", () => $("vp").close());
$("vx2").addEventListener("click", () => $("vp").close());
$("vp").addEventListener("click", (e) => { if (e.target === $("vp")) $("vp").close(); });
// ---- Zum Aktualisieren herunterziehen (nur in der App vom Home-Bildschirm; im Browser kann Safari das selbst) ----
if (STANDALONE) {
  let py = null, ready = false;
  const ind = $("ptr");
  const anyOpen = () => !!document.querySelector("dialog[open]");
  addEventListener("touchstart", (e) => { py = scrollY <= 0 && !anyOpen() && e.touches.length === 1 ? e.touches[0].clientY : null; ready = false; }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (py === null) return;
    const d = e.touches[0].clientY - py;
    if (d <= 0 || scrollY > 0) { ind.classList.remove("show", "go"); ind.style.transform = ""; ready = false; return; }
    ready = d > 90;
    ind.textContent = ready ? "Loslassen zum Aktualisieren" : "Zum Aktualisieren ziehen";
    ind.classList.add("show"); ind.classList.toggle("go", ready);
    ind.style.transform = `translateY(${Math.min(d * 0.6, 80)}px)`;
  }, { passive: true });
  addEventListener("touchend", () => {
    if (py === null) return;
    py = null; ind.classList.remove("show", "go"); ind.style.transform = "";
    if (ready) { ready = false; load(); checkUpdate(); }
  });
}
$("bell").addEventListener("click", nopen);
$("nx").addEventListener("click", () => $("np").close());
$("nx2").addEventListener("click", () => $("np").close());

// ---- Fenster als Blatt: öffnen, nach unten wischen schliesst ----
function showSheet(d) {
  document.activeElement?.blur?.(); // Tastatur (z. B. von der Suche) einklappen
  d.classList.remove("closing", "dragging"); d.style.transform = "";
  if (!d.open) d.showModal();
}
for (const d of document.querySelectorAll("dialog")) {
  let y0 = null, dy = 0, t0 = 0;
  const startOk = (e) => e.target.closest(".grip, .dh") && !e.target.closest("button");
  d.addEventListener("touchstart", (e) => { if (e.touches.length === 1 && startOk(e) && innerWidth <= 700) { y0 = e.touches[0].clientY; dy = 0; t0 = performance.now(); } }, { passive: true });
  d.addEventListener("touchmove", (e) => {
    if (y0 === null) return;
    dy = Math.max(0, e.touches[0].clientY - y0);
    d.classList.add("dragging"); d.style.transform = `translateY(${dy}px)`;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  const end = () => {
    if (y0 === null) return;
    const fast = dy / Math.max(1, performance.now() - t0) > 0.5;
    y0 = null; d.classList.remove("dragging");
    if (dy > 90 || (fast && dy > 30)) {
      d.classList.add("closing"); d.style.transform = "";
      setTimeout(() => { d.close(); d.classList.remove("closing"); }, 190);
    } else d.style.transform = "";
  };
  d.addEventListener("touchend", end);
  d.addEventListener("touchcancel", end);
}
$("non").addEventListener("click", non);
$("noff").addEventListener("click", noff);
nstate();
}
