# Steam Deals live

Zeigt live, welche Steam-Spiele gerade gratis zum Behalten oder reduziert sind (Preise in CHF), mit Enddatum, Bildern, Trailern, Links in die Steam-App und Push-Alarm bei neuen Angeboten.

Live: https://steam-deals-live.netlify.app

## Aufbau

| Teil | Datei | Aufgabe |
| --- | --- | --- |
| Seite | `public/index.html`, `app.js`, `app.css` | Oberfläche, kein fremder Code |
| Offline & Push | `public/sw.js` | Letzte Liste ohne Internet, Benachrichtigungen |
| Steam-Daten | `netlify/functions/deals.mjs` | Holt Rabatte, Gratis-Spiele, Beliebte (10 Min. zwischengespeichert) |
| Spiel-Details | `netlify/functions/details.mjs` | Beschreibung, Screenshots, Trailer |
| Alarm an/aus | `netlify/functions/subscribe.mjs` | Speichert Push-Abos (Netlify Blobs) |
| Stündliche Prüfung | `netlify/functions/notify.mjs` | Meldet neue Gratis-Spiele und grosse Rabatte |

## Neue Version veröffentlichen

Die Versionsnummer steht an **zwei** Stellen und muss an beiden gleich sein:

1. `public/index.html` → `<meta name="app-version" content="…">` und die `?v=…` hinter `app.js` und `app.css`
2. `public/version.json`

Dazu einen Eintrag oben in `CHANGES` in `public/app.js`. Offene Apps zeigen dann oben „Neue Version … ist da“.

## Sicherheit und Datenschutz

- Strenge Content-Security-Policy: nur eigener Code, keine fremden Skripte oder Schriften
- Bilder laufen über das Netlify-Bild-CDN (nur erlaubte Steam-/GamerPower-Server), Steam sieht keine Besucher-IPs
- Trailer laden erst beim Antippen
- Push-Abos: nur echte Push-Dienste (Apple, Google, Mozilla, Microsoft), nur Anfragen von der eigenen Seite, Obergrenze 2000, Anfrage-Bremse
- Zwischenspeicher lässt sich nicht per Query-String umgehen (`Netlify-Vary`)
- Keine Cookies, kein Tracking, für Suchmaschinen gesperrt
- Geheimnisse (`VAPID_PRIVATE_KEY`) nur als Umgebungsvariable bei Netlify, nie im Code
- Dependabot meldet Sicherheitslücken in den Abhängigkeiten
