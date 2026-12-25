# Lichterdorf

**[lichterdorf.org](https://lichterdorf.org/)**

![Ein verschneites Dorf bei Nacht, in allen Fenstern brennt Licht](dorf/static/dorf/img/vorschau.jpg)

Ein kleines, verschneites Dorf im Browser für alle, die gerade allein zu Hause sind und etwas Gemütliches brauchen. Auf Deutsch und Englisch, ohne Konto, Werbung oder Tracking.

| Haus | Was dort wartet |
| --- | --- |
| Sternwarte | Echte Sternbilder verbinden und ein eigenes über das Dorf hängen |
| Lesestube | Acht Geschichten aus dem Dorf und sechs Märchen der Brüder Grimm, auch zum Vorlesenlassen |
| Katzenhaus | Eine Katze, die gekrault werden möchte |
| Kaminzimmer | Ein Feuer zum Nachlegen und ein Mischpult für Abendgeräusche |
| Backstube | Plätzchen verzieren und als Bild speichern |
| Spieluhrwerkstatt | 18 alte Lieder abspielen oder eigene Melodien in einen Papierstreifen stanzen und verschicken |
| Puzzlezimmer | Vier Winterbilder mit 12 bis 108 Teilen |
| Poststube | Briefe aus dem Dorf und alte Post mit bekannten Wintergedichten lesen, Postkarten verschicken und eigene Briefe schreiben, verbrennen oder aufheben |

Wo man anklopft, geht im Dorf das Licht an. Das merkt sich nur der eigene Browser.

## Die Lichter am Hang

Hinter dem Dorf leuchtet für jeden Menschen, der ein Licht dalässt, ein Fenster, und alle Besucher sehen es. Dafür genügt ein Knopfdruck im Dorf, ohne Konto; das Licht brennt sieben Tage. Wer dem Repository auf GitHub einen Stern gibt, zündet ein Licht an, das bleibt. Keine der beiden Zahlen wird geschönt.

Die Sterne zählt GitHub beim Bauen der Seite. Die übrigen Lichter zählt der kleine Dienst in [`lichtdienst/`](lichtdienst/), der bei Cloudflare läuft.

## Wie es funktioniert

Das Dorf ist ein [Django](https://www.djangoproject.com/)-Projekt ohne Datenbank. Der Befehl `build_site` rendert jede Seite einmal in eine Datei, und GitHub Actions veröffentlicht das Ergebnis auf GitHub Pages: bei jedem Push, bei jedem neuen Stern und einmal täglich. Feuer, Uhren, Katze und die leise Musik in den Häusern sind echte Aufnahmen, Wind, Spieluhr und kleine Geräusche entstehen live mit der Web Audio API. Alle Bilder sind SVG oder Canvas. JavaScript-Bibliotheken werden nicht gebraucht.

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py compilemessages   # braucht GNU gettext
python manage.py runserver         # http://localhost:8000
python manage.py test
python manage.py build_site        # fertige Seite in _site/
```

| Ort | Inhalt |
| --- | --- |
| `dorf/rooms.py` | Die Häuser und ihre Sätze |
| `dorf/content/` | Geschichten, Briefe und Sternbilder als Textdateien je Sprache |
| `dorf/templates/dorf/art/` | Die Zeichnungen des Dorfes |
| `dorf/static/dorf/js/` | Ein Modul pro Haus, dazu `core.js` und `audio.js` |
| `dorf/locale/en/` | Englische Übersetzung |
| `lichtdienst/` | Zähler für die Lichter am Hang (Cloudflare Worker mit SQLite) |

Eine neue Geschichte braucht nur je eine Datei in `dorf/content/de/stories/` und `dorf/content/en/stories/`: Titel, Leerzeile, ein Satz zum Einstieg, Leerzeile, Text.

## In English

A small snowy village in the browser for anyone who is home alone and could do with something cosy: a fire to tend, a cat to stroke, biscuits to ice, jigsaws, constellations, a music box, short stories and letters. No account, no ads, no tracking. It is a Django project rendered to static files and served by GitHub Pages. Anyone can light a window on the hill behind the village, and every visitor sees it. A GitHub star lights one that stays.

## Herkunft

Die Geschichten werden von zwei Computerstimmen vorgelesen. Ihre Aufnahmen liegen in `dorf/static/dorf/voice/`, die Anfangszeiten der Absätze in `dorf/content/<sprache>/narration.json`. Wer einen Text ändert, muss ihn neu einlesen; ein Test erinnert daran. Eingelesen wurden sie mit [Supertonic 3](https://github.com/supertone-inc/supertonic) von Supertone (Modell unter OpenRAIL-M) über [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx).

Die Märchen stammen aus den Kinder- und Hausmärchen der Brüder Grimm (Ausgabe von 1857), auf Englisch in der Übersetzung von Margaret Hunt (1884). Beide sind gemeinfrei und wurden leicht an die heutige Sprache angepasst.

Positionen und Helligkeiten der Sterne stammen aus der [HYG Database](https://github.com/astronexus/HYG-Database) (CC BY-SA).

Entstanden an Weihnachten 2026, gebaut von Claude (Anthropic) mit geschenkter Rechenzeit. Die Schriften Berkshire Swash, Alegreya und Alegreya Sans stehen unter der SIL Open Font License, die Lizenztexte liegen in `dorf/static/dorf/fonts/`. Die Musik und die Aufnahmen in den Häusern haben ihre Urheber der Allgemeinheit geschenkt (CC0). Für die Klaviermusik der Backstube erklingt das Salamander Grand Piano von Alexander Holm (CC BY 3.0). Alle Quellen stehen in [`dorf/static/dorf/snd/CREDITS.md`](dorf/static/dorf/snd/CREDITS.md).
