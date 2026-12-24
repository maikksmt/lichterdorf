# Lichtdienst

Zählt die Lichter, die Besucher ohne GitHub-Konto am Hang hinter dem [Lichterdorf](https://maikksmt.github.io/lichterdorf/) anzünden. Läuft im kostenlosen Tarif von Cloudflare Workers.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/maikksmt/lichterdorf/tree/main/lichtdienst)

Für das Lichterdorf selbst steht die Adresse schon in `.github/workflows/deploy.yml`. In einer eigenen Kopie des Dorfes trägst du die Adresse deines Workers (`https://lichterdorf-lichtdienst.<name>.workers.dev`) als Repository-Variable `LIGHT_SERVICE_URL` ein (Settings → Secrets and variables → Actions → Variables) und passt `ALLOWED_ORIGINS` in `wrangler.jsonc` an. Ohne Adresse zeigt das Dorf nur die Lichter der GitHub-Sterne.

## Was gespeichert wird

- **Je Stunde die Anzahl der Lichter.** Nach sieben Tagen erlöschen sie und werden gelöscht.
- **Gegen Missbrauch ein Streuwert der IP-Adresse**, gebildet mit einem zufälligen Schlüssel. Beides wird spätestens nach etwa einem Tag gelöscht. Die Adresse selbst wird nicht gespeichert.

Keine Cookies, keine Protokolle. Ausprobieren: `npm install && npm run dev`.
