# Action Sports Simulator

Browsergame mit zwei getrennten Sportbereichen: Ski und Mountainbike (MTB).

## Startseite

Die erste Version enthält eine dunkle, responsive Startseite mit großen Landschaftsbildern, den Sportkarten für Ski und MTB sowie einer Concept-Übersicht.

## Lokal testen

Voraussetzung ist Python 3. Im Projektordner den lokalen Server starten:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Anschließend [http://127.0.0.1:8000](http://127.0.0.1:8000) im Browser öffnen. Der Server wird mit `Strg+C` gestoppt. Alternativ kann `index.html` direkt im Browser geöffnet werden.

## Funktionen der Startseite

- Responsive Darstellung für Desktop, Tablet und Smartphone
- Mobiles Navigationsmenü
- Ski- und MTB-Karten mit interaktiven Dialogen
- Lieblingssportart, lokal im Browser gespeichert
- Lokale SVG-Hintergrundbilder ohne externe Abhängigkeiten

## Projektstruktur

- `index.html`: Seitenstruktur
- `styles.css`: Layout, Farben und responsive Gestaltung
- `script.js`: Navigation, Dialoge und lokale Speicherung
- `assets/`: Lokale Bildassets

Three.js ist für die späteren 3D-Spielewelten vorgesehen. Für die Startseite wird kein Build-Schritt benötigt.
