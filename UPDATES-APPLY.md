# Änderungen anwenden

Diese ZIP enthält alle bisherigen Alpha-Verbesserungen für Ski und Snowboard sowie das neue mobile HUD mit Touch-Steuerung. Entpacke den Ordner `ass-updates`.

1. Öffne dein GitHub-Repository und wähle **Add file → Upload files**.
2. Lade alle Dateien aus `ass-updates` hoch; ersetze dabei vorhandene Dateien und füge neue Dateien hinzu. Behalte alle Dateien im Stammverzeichnis des Repos (nicht in einem zusätzlichen Unterordner).
3. Prüfe die Dateiliste und bestätige mit einem Commit. GitHub Pages veröffentlicht den Commit automatisch.
4. Öffne danach `ski.html` bzw. `snowboard.html` neu. Auf dem Handy gegebenenfalls die Seite einmal komplett neu laden, damit das neue Stylesheet geladen wird.

## Neu in diesem Paket

- **Handy-Steuerung sichtbar und spielbar:** große Touch-Buttons für Lenken, Gas, Bremse, Sprung und Tricks; Layout für Hoch- und Querformat sowie kleine Displays.
- **Vollständige Spiel-Oberfläche:** HUD, Challenge-Karte, Minimap, Pausenmenü, Tutorial und Ergebnisanzeige waren zuvor ohne Stylesheet und dadurch kaum nutzbar. `ski.css` enthält jetzt alle Regeln.
- **Tutorial-Texte für Touch:** Auf dem Handy erklärt die Kurzanleitung die eingeblendeten Buttons statt der Tastatur.
- **Ski-Fahrer:** geschwindigkeitsabhängige Carving-Neigung und korrekt auf dem Schnee ausgerichtete Ski.
- **Umgebungen:** dezenter, umgebungsabhängiger Schneefall (auf Touch-Geräten reduziert, bei „Bewegung reduzieren“ aus).
- **Weitere Inhalte:** First-Person-Rotationshilfe, vier Umgebungen (Alpen, Gletscher, Tannenwald, Abendrot), Pisten-Challenges, unterschiedliches Ski-/Snowboard-Handling und Lande-/Sturzfeedback.
