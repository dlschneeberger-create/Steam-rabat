// Details zu einem Spiel: Beschreibung, Screenshots, Trailer
export default async (req) => {
  const id = new URL(req.url).searchParams.get("id");
  if (!/^\d{1,10}$/.test(id || "")) return Response.json({ error: "bad id" }, { status: 400 });
  try {
    const r = await fetch(`https://store.steampowered.com/api/appdetails?appids=${id}&cc=ch&l=german`, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; steam-deals-live/1.0)" },
      signal: AbortSignal.timeout(9000),
    });
    const j = await r.json();
    const d = j?.[id]?.data;
    if (!d) return Response.json({ error: "not found" }, { status: 404 });
    const movies = (d.movies || []).slice(0, 3).map((m) => ({
      name: m.name,
      thumb: m.thumbnail,
      mp4: m.mp4?.max || m.mp4?.["480"] || null,
      webm: m.webm?.max || m.webm?.["480"] || null,
      hls: m.hls_h264 || null,
    }));
    const body = {
      id: Number(id),
      name: d.name,
      text: d.short_description || "",
      genres: (d.genres || []).map((g) => g.description),
      release: d.release_date?.date || "",
      dev: (d.developers || []).join(", "),
      shots: (d.screenshots || []).slice(0, 10).map((s) => s.path_full),
      movies,
      header: d.header_image,
    };
    return Response.json(body, {
      headers: {
        "netlify-cdn-cache-control": "public, durable, s-maxage=86400",
        "netlify-vary": "query=id", // nur die Spiel-Nummer zählt, alles andere wird ignoriert
        "x-content-type-options": "nosniff",
      },
    });
  } catch (e) {
    console.log("details error", String(e));
    return Response.json({ error: "unavailable" }, { status: 502 }); // keine internen Details nach aussen
  }
};

export const config = {
  path: "/api/details",
  // höchstens 60 Spiel-Details pro Minute und Gerät
  rateLimit: { action: "rate_limit", aggregateBy: ["ip", "domain"], windowSize: 60, windowLimit: 60 },
};
