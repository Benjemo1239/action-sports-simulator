# Action Sports Simulator

Browsergame mit zwei getrennten Sportbereichen: Ski und Mountainbike (MTB).

## Startseite

Die erste Version enthält eine dunkle, responsive Startseite mit großen Landschaftsbildern, den Sportkarten für Ski und MTB sowie einer Concept-Übersicht.

## 3D-Ski-Prototyp

Der erste spielbare 3D-Prototyp liegt unter [ski.html](ski.html). Er rendert eine kurze Abfahrt mit Three.js (per CDN geladen, ohne Build-Schritt) und zeigt die Grundlagen: Hang, Geschwindigkeit, Kurven und Zeitmessung bis zum Ziel.

Die Physik steckt in `physics.js`: Die Schwerkraft wirkt entlang der lokalen Hangneigung, der Luftwiderstand wächst mit dem Quadrat der Geschwindigkeit, dazu kommen Schneereibung und Bremskraft. Die Höchstgeschwindigkeit ergibt sich daraus natürlich – es gibt keinen künstlichen Geschwindigkeitsgrenzwert. Bergauffahren kostet Schwung und ist nur auf flachen Anstiegen möglich; bleibt man an einem steilen Anstieg stehen, rutscht man kontrolliert rückwärts (im HUD durch `↩` erkennbar). Die Piste schlängelt sich durch das Gelände; Bäume und Felsen liegen in seitlichen Gebieten mit freien Zonen dazwischen. Gelbe Stöcker markieren beide Pistenränder. Sie sind Hindernisse: Ein Aufprall oder eine schiefe Landung löst einen kurzen Sturz aus und setzt dich automatisch 10 Meter zurück, damit du den Abschnitt erneut versuchen kannst. In der First-Person-Perspektive sind die nach oben gebogenen Ski-Spitzen sichtbar. Acht seitlich versetzte Slalom-Tore auf der Piste werden im HUD gezählt – auch ihre Pfosten sind Hindernisse; am Ziel wird deine beste Zeit lokal im Browser gespeichert und im Finish-Fenster angezeigt.

Fahrer verwenden lokale, für den Webbereich optimierte CC0-GLB-Modelle von Grab3D mit PBR-Texturen und Skelett; für Ski und Snowboard gibt es eigene realistische Varianten. Die bisherigen Quaternius-/mint.gg-Modelle sowie die Sprite-Rigs bleiben als Fallback erhalten. Rider-Posen werden an den Skelett-Bones ausgerichtet, Snowboard wird seitenständig dargestellt, und separate Ski-/Board-Modelle bleiben als Equipment-Ebene sichtbar. Helm, Goggles und Skistöcke werden an die Hände beziehungsweise den Kopf angepasst. Die Modelle werden vor dem Spielstart geladen; bei einem Ladefehler bleibt der jeweilige Fallback sichtbar. Terrain, Rampen und Rails bleiben angepasste Geometry, damit die Physik exakt zur Strecke passt. Lizenz und Quellen: [assets/models-LICENSE.md](assets/models-LICENSE.md).

### Steuerung

- `W` / Pfeil nach oben: Gas geben
- `S` / Pfeil nach unten: Bremsen vorwärts; im Stand oder beim Rückwärtsfahren: Rückwärtsgang
- `A`, `D` / Pfeile links, rechts: Kurven fahren
- `R`: Neustart
- `Leertaste`: Springen – in der Luft `W`/`S` für Flips und `A`/`D` für Spins; auf Touch-Geräten gibt es einen Sprung-Button. Schiefe Landungen führen zu einem Sturz, saubere Landungen rundet das Spiel auf volle Drehungen ab. Die Kameras folgen Sprüngen und Drehungen mit. Der Snowpark enthält mehrere Kicker, zwei befahrbare Roller und sechs Rails (bis zu 25 Meter). Die Rampen sind durchgehende, weiche Schneeformen mit seitlichen Schultern und Bodenanschluss; Kicker und Rails folgen der Pistenkurve. Kicker werfen dich beim Überfahren mit Tempo automatisch in die Luft, und die Absprungrichtung wird auf die weitere Pistenlinie ausgerichtet. Die Szene nutzt reale Schatten und einen Himmelsverlauf. Synthetischer Sound (Wind und Ski-Carving, ohne Audio-Dateien) startet mit der ersten Eingabe und kann über die Settings im Pausemenü stummgeschaltet werden. Die Rails laden zum Grinden ein: Springe mit der Leertaste auf eine Schiene und gleite bis zu ihrem Ende; kleine Kicker erleichtern den Anflug. Gelungene Tricks werden mit ihrem Namen angezeigt (z.B. Backflip oder 360° Spin). Snowboard hat zusätzlich **Indy, Method, Melon und Stalefish** über `Q`/`E`/`Z`/`X` oder Touch-Buttons; auf Rails werden die ersten beiden Touch-Buttons zu **Boardslide** und **Lipslide**. 180°- und 540°-Spins werden im **Switch** gelandet und führen anschließend rückwärts weiter; im Joystick-Modus bleiben Gas und Bremse als Buttons verfügbar. Die Empfindlichkeit für Joystick und Neigung ist in den Settings einstellbar und lokal gespeichert; die Neigungssteuerung berücksichtigt auch das Querformat. Touch-Tricks werden mit einem 400-ms-Puffer übernommen, auch bei einem schnellen Tipp kurz vor dem Absprung, und mehrere Trick-Buttons funktionieren per Multi-Touch gleichzeitig.
- `ESC`: Pausemenü öffnen/schließen (vollständige Pause von Physik, Timer und Bewegung)
- `C`: Wechsel zwischen Third-Person (Standard) und First-Person-Kamera
- Auf Touch-Geräten werden On-Screen-Buttons angezeigt, inklusive Menü- und Kamera-Button

### Pausemenü

Das Menü bietet „Weiterfahren“, „Strecke neu starten“ und „Zurück zum Hauptmenü“ (mit Sicherheitsabfrage). Unter **Settings** kannst du Sound stummschalten, die FPS-Anzeige ein- oder ausschalten, die Empfindlichkeit von Joystick und Neigung regulieren und zwischen **Tasten & Touch**, **Joystick** und **Neigungssteuerung** wählen; die FPS-, Steuerungs- und Empfindlichkeitseinstellungen werden lokal gespeichert. Während das Menü geöffnet ist, steht das Spiel vollständig still.

## Snowboard-Prototyp

Der Snowboard-Prototyp liegt unter [snowboard.html](snowboard.html). Ski und Snowboard teilen sich dasselbe Spiel (`game.js`) und können im Pause-Menü oder per Taste `M` gewechselt werden, ohne die Seite neu zu laden. Snowboard hat eine eigene, lokal gespeicherte Bestzeit und eine angepasste Physik (trägeres Lenken, mehr Gleitreibung, höherer Ollie). Steuerung wie beim Ski-Prototyp: `W`/`S` Gas/Bremse, `A`/`D` Kurven, `Leertaste` Springen (in der Luft Flips/Spins), `C` Kamera, `ESC` Pause, `M` Sportart wechseln.

## Pisten und Darstellung

- Vier Pisten: eine normale Abfahrt mit Slalom-Toren sowie **Snowpark**, **Freestyle Park** und **Big Air Park** mit unterschiedlichen Kicker-, Roller- und Rail-Layouts, aber **ohne Slalom-Tore und Netze**. Der Wechsel erfolgt im Pause-Menü durch wiederholtes Tippen auf „Piste wechseln“ und ist für **beide Sportarten** verfügbar. An den Rails stehen kleine Kicker und ausreichend Stützen.
- Ski und Snowboard lassen sich per `M` oder Pause-Menü wechseln.
- Das Spiel unterstützt auch das Querformat (Landscape) auf dem Smartphone; der Schnee wird mit weicher Schattierung dargestellt.
- Eine Minimap zeigt Piste, Bäume, Rampen, Roller, Rails und Tore mit deiner Position. Die Navigationsanzeige nennt das nächste Tor beziehungsweise Park-Objekt mit Distanz und Pfeil; auf der Karte sind Ziel und Linie zum nächsten Objekt markiert. Antippe die Minimap oder drücke `Tab`, um die große Karte zu öffnen (das Spiel pausiert dabei).

## Rider, Outfits und Freestyle

Die Startseite enthält eine lokale Rider-Auswahl für **Freeskier** und **Snowboarder**. Die Auswahl wird unter `ass-preferred-character` gespeichert und wählt beim Öffnen des Prototypen den entsprechenden Modus; ein expliziter `mode`-Parameter hat Vorrang.

Die Sprite-Rigs in `characters.js` und `sprites.js` sind der Fallback, falls keine GLB-Charaktere geladen werden können. Sie verwenden zustandsabhängige PNG-Sprites aus `assets/sprites/`: Geradeaus, Links kurven, Rechts kurven, Sprung und Trick haben jeweils eigene 256 × 256-Pixel-Bilder für Freeskier und Snowboarder. Third Person zeigt das Sprite einschließlich Ski oder Board; First Person blendet den Körper aus und zeigt stattdessen das 3D-Equipment. Fehlt eine Bilddatei oder kann sie nicht geladen werden, bleibt ein farbiges Rechteck als Fallback sichtbar, ohne das Spiel zu stoppen.

Kurven wählen das passende Links-/Rechts-Sprite; in der Luft werden Sprung- und Trick-Sprites verwendet. Spins und Flips werden über die vorhandene Physik gedreht. Gelandete Tricks geben Bonuspunkte im HUD – unter anderem für 360°-Spins, Flips, Grabs und Rail-Slides.

## Visueller & physikalischer Realismus

Das Spiel verfügt über ein mehrschichtiges Realismus-System:

- **PBR-Schnee-Shader** (`snow.js`): MeshStandardMaterial-Erweiterung mit weichen, normalisierten Übergängen zwischen präparierter Piste, Eis und Tiefschnee, mikro-normal-basiertem Schnee und ansichtsabhängigem Sparkle mit Distanzfilter. Subsurface Scattering erzeugt bläuliche Lichtstreuung in Schatten und bei Gegenlicht; Sonne, Normalen und Blickrichtung werden konsistent im Weltraum berechnet. Die präparierte Piste trägt fein parallele **Corduroy-Rillen der Pistenraupe** (ca. 0,4 m Abstand, folgen der Pistenkurve); Eis erscheint als langgezogene Streifen in Falllinie statt runder Flecken. Die Oberfläche bestimmt auch Roughness und Kanten-Sound.
- **Dynamische Skispuren & Schnee-Partikel** (`effects.js`): Ski/Snowboard hinterlassen bodenfolgende Spur-Ribbons. Carven und Bremsen erzeugen Schnee-Partikel-Fontänen mit Gravitation, die sich nach Untergrund (Eis = wenig, Tiefschnee = viel) verhalten.
- **Alpine Beleuchtung**: Tiefstehende Wintersonne (warmes Licht, lange Schatten, 2048px Shadow-Maps), kühles bläuliches Himmelslicht als Fill, exponentieller Höhen-Nebel und warmer Horizont im Himmelsverlauf. Eine PMREM-Umgebung und ACES-Tonmapping verbessern PBR-Reflexe und Schatten.
- **Rider-Realismus** (`models.js`, `game.js`): Die originale generische Beige-/Schwarz-Outfit-Variante mit roten Ski verwendet geschwindigkeitsabhängige Stoff-Falten und reflektierende Skibrillen-Gläser. Helm und Goggles folgen dem Kopf; es werden keine Referenzbilder, Gesichter oder Marken/Logos übernommen.
- **Trick-Animationen** (`models.js`): Mute, Indy, Method, Melon, Stalefish, Boardslide und Lipslide erhalten eigene, sanft überblendete Bone-Posen für Arme, Beine und Rumpf. Nach dem Landen kehrt der Fahrer automatisch in die Grundpose zurück.
- **Kamera-Dynamik** (`camera.js`): FOV erweitert sich mit Tempo (60° → 75°), subtile Camera-Shake auf unebenem Terrain abhängig von Speed, und Kurvenneigung (Roll) beim Lenken. Auf schmalen Portrait-Displays steht die Third-Person-Kamera näher am Fahrer; Touch-Trick- und Sprung-Buttons stehen seitlich statt vor dem Charakter.
- **Physikalisches Audio** (`audio.js`): Wind wird lauter und heller mit Tempo; Kanten-Geräusche wechseln je nach Untergrund – hartes Kratzen auf Eis (hohe Frequenz), mittiges Knirschen auf präparierter Piste, dumpfes Rauschen im Tiefschnee.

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

- `index.html`: Seitenstruktur der Startseite
- `styles.css`: Layout, Farben und responsive Gestaltung der Startseite
- `script.js`: Navigation, Dialoge und lokale Speicherung der Startseite
- `ski.html`: Seite des 3D-Ski-Prototypen
- `ski.css`: Styling des 3D-Ski-Prototypen (HUD, Overlays, Touch-Steuerung)
- `game.js`: Gemeinsames Spiel für Ski und Snowboard mit Modus-Wechsel (Taste `M` oder Pause-Menü)
- `physics.js`: Physik (Kräfte, Hang, Reibung) mit optionalem Tuning pro Sportart
- `camera.js`: First-/Third-Person-Kamera mit sanftem Perspektivwechsel, FOV-Dynamik, Shake und Kurvenneigung
- `characters.js`: Freeskier-/Snowboarder-Rigs mit Sprite-Körper und Equipment
- `sprites.js`: Zustandsladen der PNG-Sprites und farbiges Fallback bei fehlenden Bildern
- `world.js`: Generiert die Strecke mit freier Piste und Wald-/Felsengebieten, definiert Oberflächen-Typen
- `snow.js`: PBR-Schnee-Shader (Subsurface Scattering, Sparkle, Oberflächen-Mix)
- `effects.js`: Dynamische Skispuren und Schnee-Partikel-System
- `audio.js`: Synthetischer Sound (Wind, untergrundabhängige Kanten-Geräusche)
- `minimap.js`: Minimap und große Übersichtskarte
- `models.js`: GLB-Modell-Laden, Posing, Animation
- `assets/`: Lokale Bildassets und GLB-Modelle

Three.js wird für die 3D-Spielewelten per CDN als ES-Modul geladen. Für Startseite und Prototypen wird kein Build-Schritt benötigt.
