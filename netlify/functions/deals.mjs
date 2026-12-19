// Live-Proxy für Steam: Rabatte, Gratis-Spiele, Beliebte Spiele (CHF, Deutsch)
const UA = {
  "User-Agent": "Mozilla/5.0 (compatible; steam-deals-live/1.0)",
  "Accept-Language": "de-CH,de;q=0.9",
  Cookie: "birthtime=0; mature_content=1; wants_mature_content=1",
};
const CDN = "https://shared.akamai.steamstatic.com/store_item_assets/";

async function get(url, json = true) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return json ? r.json() : r.text();
}

const decode = (s) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&#039;/g, "'")
   .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").trim();
const strip = (s) => decode(s.replace(/<[^>]*>/g, " ").replace(/\s+/g, " "));

// Datum wie „18. Dez. 2026“ oder „18 Dec, 2026“ lesen (Mitternacht Zürich ≈ 23 Uhr UTC am Vortag; Tag reicht)
const MONTHS = { jan: 0, feb: 1, mär: 2, mrz: 2, mar: 2, apr: 3, mai: 4, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, dez: 11, dec: 11 };
function parseDate(t) {
  const m = t.toLowerCase().match(/(\d{1,2})\.?\s*([a-zäöü]{3})[a-zäöü]*\.?,?\s*(\d{4})/);
  if (!m || !(m[2] in MONTHS)) return null;
  return Date.UTC(+m[3], MONTHS[m[2]], +m[1], 12);
}

// Parst die HTML-Zeilen der Steam-Suche
function parseRows(html) {
  const out = [];
  const parts = html.split(/<a\s/).slice(1);
  for (const p of parts) {
    if (!p.includes("search_result_row")) continue;
    const idm = p.match(/data-ds-appid="(\d+)"/);
    if (!idm) continue; // Bundles/Pakete mit mehreren Apps überspringen
    const id = Number(idm[1]);
    const name = decode((p.match(/<span class="title">([\s\S]*?)<\/span>/) || [])[1] || "");
    const disc = Number((p.match(/data-discount="(\d+)"/) || [])[1] || 0);
    const finalCents = Number((p.match(/data-price-final="(\d+)"/) || [])[1] || 0);
    const orig = strip((p.match(/class="discount_original_price">([\s\S]*?)<\/div>/) || [])[1] || "");
    const fin = strip((p.match(/class="discount_final_price[^"]*">([\s\S]*?)<\/div>/) || [])[1] || "");
    const img = (p.match(/<img[^>]+src="([^"]+)"/) || [])[1] || "";
    const isDlc = /type="dlc"|data-ds-itemkey="App_\d+"[^>]*dlc/i.test(p);
    const released = parseDate(strip((p.match(/class="[^"]*search_released[^"]*">([\s\S]*?)<\/div>/) || [])[1] || ""));
    out.push({ id, name, disc, finalCents, orig, fin, img, isDlc, released });
  }
  return out;
}

async function search(params, pages = 1) {
  const base = "https://store.steampowered.com/search/results/?infinite=1&cc=ch&l=german&count=100&" + params;
  const res = await Promise.allSettled(
    Array.from({ length: pages }, (_, i) => get(`${base}&start=${i * 100}`))
  );
  const rows = [];
  for (const r of res) if (r.status === "fulfilled" && r.value?.results_html) rows.push(...parseRows(r.value.results_html));
  const seen = new Set();
  return rows.filter((r) => !seen.has(r.id) && seen.add(r.id));
}

// Steam-Kategorien für „mehrere Spieler“: 1 Mehrspieler, 9 Koop, 20 MMO, 24/37/39 Splitscreen,
// 27 Crossplay, 36/47/49 gegeneinander, 38 Online-Koop, 44 Remote Play Together, 48 LAN-Koop
const MP_IDS = new Set([1, 9, 20, 24, 27, 36, 37, 38, 39, 44, 47, 48, 49]);

// Enddaten, Bilder und Typ aus der öffentlichen Store-API
async function storeItems(ids, extra = false) {
  const map = new Map();
  const chunks = [];
  for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100));
  await Promise.allSettled(chunks.map(async (chunk) => {
    const input = {
      ids: chunk.map((appid) => ({ appid })),
      context: { language: "german", country_code: "CH", steam_realm: 1 },
      data_request: extra
        ? { include_release: true, include_reviews: true, include_categories: true } // getrennte Abfrage: scheitert sie, laufen Rabatte trotzdem
        : { include_assets: true, include_all_purchase_options: true, include_basic_info: true },
    };
    const url = "https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=" + encodeURIComponent(JSON.stringify(input));
    const j = await get(url);
    for (const it of j?.response?.store_items || []) {
      const opts = [it.best_purchase_option, ...(it.purchase_options || [])].filter(Boolean);
      let end = 0;
      for (const o of opts) for (const d of o.active_discounts || []) end = Math.max(end, Number(d.discount_end_date || 0));
      const a = it.assets || {};
      const fmt = a.asset_url_format;
      const pick = a.header || a.main_capsule || a.small_capsule;
      const img = fmt && pick ? CDN + fmt.replace("${FILENAME}", pick) : "";
      const b = it.best_purchase_option || {};
      const rel = Number(it.release?.steam_release_date || it.release?.original_release_date || 0);
      const rv = it.reviews?.summary_filtered || it.reviews?.summary_unfiltered || null;
      // Steam-Spielerkategorien: nur die Mehrspieler-Arten behalten (Einzelspieler = 2 weglassen)
      const mp = (it.categories?.supported_player_categoryids || []).map(Number).filter((c) => MP_IDS.has(c));
      map.set(it.appid ?? it.id, {
        end: end || null,
        img,
        type: it.type, // 0 = Spiel, 4 = DLC
        fin: b.formatted_final_price,
        orig: b.formatted_original_price,
        released: rel ? rel * 1000 : null,
        mp,
        review: rv && rv.review_count ? { label: String(rv.review_score_label || ""), pct: Number(rv.percent_positive) || null, n: Number(rv.review_count) || 0 } : null,
      });
    }
  }));
  return map;
}

const headerUrl = (id) => `${CDN}steam/apps/${id}/header.jpg`;

export default async () => {
  const started = Date.now();
  const [deals, freeRows, popular, newRows, featured, giveaways] = await Promise.all([
    search("specials=1&category1=998", 3).catch(() => []),
    search("specials=1&maxprice=free", 1).catch(() => []),
    search("filter=topsellers&category1=998", 1).catch(() => []),
    search("filter=popularnew&sort_by=Released_DESC&category1=998", 2).catch(() => []),
    get("https://store.steampowered.com/api/featuredcategories/?cc=ch&l=german").catch(() => null),
    get("https://www.gamerpower.com/api/giveaways?platform=steam&type=game").catch(() => []),
  ]);

  const free = freeRows.filter((r) => r.disc === 100);
  // Neue Spiele: nur die letzten 14 Tage – danach verschwinden sie von selbst aus der Liste
  const NEW_DAYS = 14;
  const ids = [...new Set([...deals, ...free, ...popular, ...newRows].map((r) => r.id))];
  const [info, infoNew] = await Promise.all([
    storeItems(ids).catch(() => new Map()),
    storeItems([...new Set([...newRows.map((r) => r.id), ...ids])], true).catch(() => new Map()), // Datum, Bewertung, Spielmodi
  ]);

  // Fallback-Enddaten aus der Startseite
  const featEnd = new Map();
  for (const cat of Object.values(featured || {})) {
    for (const it of cat?.items || []) if (it.discount_expiration) featEnd.set(it.id, it.discount_expiration);
  }

  const enrich = (r) => {
    const i = info.get(r.id) || {};
    const x = infoNew.get(r.id) || {};
    const end = i.end || featEnd.get(r.id) || null;
    return {
      id: r.id,
      name: r.name,
      disc: r.disc,
      orig: r.orig || i.orig || "",
      fin: r.fin || i.fin || "",
      price: r.finalCents,
      end: end ? end * 1000 : null,
      img: i.img || headerUrl(r.id),
      img2: r.img,
      dlc: i.type === 4 || r.isDlc,
      released: x.released || r.released || null,
      review: x.review || null,
      mp: x.mp?.length ? x.mp : undefined, // nur bei Mehrspieler-Spielen, spart Platz
    };
  };

  const norm = (s) => s.toLowerCase().replace(/\((steam)\)|giveaway|key/gi, "").replace(/[^a-z0-9]/g, "");
  const freeOut = free.map(enrich).map((g) => ({ ...g, source: "steam" }));
  const freeNames = new Set(freeOut.map((g) => norm(g.name)));
  const gpOut = [];
  for (const g of Array.isArray(giveaways) ? giveaways : []) {
    const title = String(g.title || "").replace(/\s*\((Steam)\)\s*/i, " ").replace(/\s*Giveaway\s*$/i, "").trim();
    const end = g.end_date && g.end_date !== "N/A" ? Date.parse(g.end_date.replace(" ", "T") + "Z") || null : null;
    if (end && end < Date.now()) continue; // abgelaufene Aktionen weglassen
    const match = freeOut.find((f) => norm(f.name) === norm(title));
    if (match) { if (!match.end && end) match.end = end; continue; } // Enddatum für das Steam-Spiel übernehmen
    if (freeNames.has(norm(title))) continue;
    const url = g.open_giveaway_url || g.gamerpower_url || "";
    if (!/^https:\/\//.test(url)) continue; // nur sichere Links
    gpOut.push({
      id: null, name: title, disc: 100, orig: g.worth && g.worth !== "N/A" ? g.worth : "", fin: "Gratis",
      price: 0, end, img: g.image || g.thumbnail || "", img2: "", dlc: false,
      source: "gamerpower", url,
    });
  }

  const dealsOut = deals.filter((r) => r.disc > 0 && r.disc < 100).map(enrich).sort((a, b) => b.disc - a.disc || a.price - b.price);
  const popOut = popular.map(enrich);
  const cutoff = Date.now() - NEW_DAYS * 864e5;
  const newOut = newRows.map(enrich)
    .filter((g) => g.released && g.released >= cutoff && g.released <= Date.now() + 864e5)
    .sort((a, b) => b.released - a.released);

  // Steam hat nichts geliefert: Fehler melden und NICHT zwischenspeichern,
  // sonst sähe man 10 Minuten lang eine leere Liste
  if (!dealsOut.length && !popOut.length) {
    return new Response(JSON.stringify({ error: "steam unreachable" }), {
      status: 502,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "netlify-cdn-cache-control": "no-store" },
    });
  }

  const body = {
    updated: Date.now(),
    ms: Date.now() - started,
    free: [...freeOut, ...gpOut].sort((a, b) => (a.end || 9e15) - (b.end || 9e15)),
    deals: dealsOut,
    popular: popOut,
    fresh: newOut,
    freshDays: NEW_DAYS,
  };
  return new Response(JSON.stringify(body), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=0, must-revalidate",
      "netlify-cdn-cache-control": "public, durable, s-maxage=600, stale-while-revalidate=300",
      // Angehängte ?zufall=… ignorieren: sonst könnte jemand den Zwischenspeicher umgehen und Steam über uns fluten
      "netlify-vary": "query=none",
      "x-content-type-options": "nosniff",
    },
  });
};

export const config = { path: "/api/deals" };
