# Lichtdienst

Zählt die Lichter, die Besucher ohne GitHub-Konto am Hang hinter dem [Lichterdorf](https://maikksmt.github.io/lichterdorf/) anzünden. Läuft im kostenlosen Tarif von Cloudflare Workers.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/maikksmt/lichterdorf/tree/main/lichtdienst)

Danach die Adresse des Workers (`https://lichterdorf-lichtdienst.<name>.workers.dev`) im Repository als Variable `LIGHT_SERVICE_URL` eintragen (Settings → Secrets and variables → Actions → Variables) und die Seite neu veröffentlichen. Ohne diese Variable zeigt das Dorf nur die Lichter der GitHub-Sterne.

## Was gespeichert wird

- **Je Stunde die Anzahl der Lichter.** Nach sieben Tagen erlöschen sie und werden gelöscht.
- **Gegen Missbrauch ein Streuwert der IP-Adresse**, gebildet mit einem zufälligen Schlüssel. Beides wird spätestens nach etwa einem Tag gelöscht. Die Adresse selbst wird nicht gespeichert.

Keine Cookies, keine Protokolle. Ausprobieren: `npm install && npm run dev`.
