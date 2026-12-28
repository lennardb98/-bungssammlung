# CoachCanvas Übungsexport – Formatbeschreibung (v1.0.0)

Dieses Dokument beschreibt das Exportformat der Datei `coachcanvas-exercises-export.json` sowie der zugehörigen PNG-Fallback-Bilder im Ordner `images/`.

- **Formatversion:** `1.0.0`
- **Zeichensatz:** UTF-8 (alle Umlaute und Sonderzeichen unverändert)
- **Fehlende Werte:** Nicht belegte Skalar- oder Objektfelder sind explizit als `null` gespeichert (nicht weggelassen), Listenfelder (`goals`, `principles`, `elements`, `drawings`) sind als `[]` gespeichert, sodass jede Übung exakt dieselbe JSON-Struktur besitzt.
- **Datenschutz:** Interne Benutzer-IDs (`trainerId`, `createdBy`), E-Mail-Adressen, Passwörter, Zugangsdaten und interne Bewertungen (`ratings`) wurden vollständig ausgeschlossen. Der Trainername steht ausschließlich als Klartext im Feld `trainer`.

---

## 1. Struktur auf oberster Ebene

| Feld | Typ | Bedeutung |
| --- | --- | --- |
| `formatVersion` | `string` | Version des Exportformats (`"1.0.0"`). |
| `sourceApp` | `string` | Quell-Anwendung (`"CoachCanvas"`). |
| `exportedAt` | `string` | Exportzeitpunkt im ISO-8601-Format (UTC), z. B. `"2026-11-28T18:43:00.000Z"`. |
| `exerciseCount` | `number` | Anzahl exportierter Übungen im Array `exercises`. |
| `drawingCount` | `number` | Gesamtanzahl exportierter Zeichnungen/Bilder über alle Übungen hinweg. |
| `exercises` | `Exercise[]` | Array aller Übungen (sortiert nach `createdAt` absteigend). |

---

## 2. Aufbau einer Übung (`exercises[]`)

### Stammdaten & Textfelder

| Feld | Typ | Bedeutung |
| --- | --- | --- |
| `id` | `string` | Stabile, eindeutige Firestore-Dokument-ID der Übung. |
| `title` | `string \| null` | Titel/Name der Übung. |
| `trainer` | `string \| null` | Anzeigename des Trainers, der die Übung angelegt hat (reiner Text, ohne E-Mail/UID). |
| `createdAt` | `string \| null` | Erstellzeitpunkt im ISO-8601-Format (UTC). |
| `updatedAt` | `string \| null` | Änderungsdatum im ISO-8601-Format (UTC). *Hinweis: CoachCanvas speichert bei Übungsbearbeitungen kein `updatedAt`-Feld in der Datenbank, daher ist dieses Feld im aktuellen Export `null`.* |
| `isHidden` | `boolean` | Kennzeichnet intern ausgeblendete/archivierte Übungen (`true` / `false`). |
| `organization` | `string \| null` | Aufbau, Feldmaße, Material, Zonen (reiner Text, Zeilenumbrüche als `\n`, kein HTML). |
| `procedure` | `string \| null` | Übungsablauf (reiner Text, `\n` erhalten, kein HTML). |
| `variations` | `string \| null` | Variationsmöglichkeiten (reiner Text, `\n` erhalten, kein HTML). |
| `coaching` | `string \| null` | Coachingpunkte (reiner Text, `\n` erhalten, kein HTML). |

### Einordnungsfelder (`classification`)

| Feld | Typ | Bedeutung |
| --- | --- | --- |
| `classification.goals` | `string[]` | Array der Trainingsziele (z. B. `["Spielaufbau", "Überzahl ausspielen"]`). |
| `classification.type` | `string \| null` | Trainingstyp / Kategorie (z. B. `"Spielform"`, `"Übungsform"`, `"Rondo"`). |
| `classification.players` | `string \| null` | Spieleranzahl als Freitext (z. B. `"8-12"`, `"14+2"`, `"12 - 18 Spieler"`). |
| `classification.trainingPhase` | `string \| null` | Einordnung in die Trainingseinheit (z. B. `"Aufwärmen"`, `"Hauptteil"`, `"Schlussteil"`). |
| `classification.gamePhase` | `string \| null` | Spielphase(n) und Unterphase(n), ggf. kombiniert mit `" + "` (z. B. `"Mit Ball: Aufbau + Gegen den Ball: Pressing starten"`). |
| `classification.principles` | `string[]` | Taktische Prinzipien als Array einzelner Strings (z. B. `["Locken, Zocken – freie Räume nutzen und Dynamik auslösen"]`). **Niemals an Kommas trennen**, da Prinzipnamen selbst Kommas enthalten können. |
| `classification.methods` | `string \| null` | Methodische Steuerungsformen (z. B. Provokationsregeln, Zeitdruck). |

### Zeichnungen (`drawings[]`)

Eine Übung kann 1 bis N Zeichnungen (Frames) in fester Reihenfolge enthalten.

| Feld | Typ | Bedeutung |
| --- | --- | --- |
| `index` | `number` | Laufende Nummer der Zeichnung innerhalb der Übung (1-basiert: `1, 2, ...`). |
| `sourceType` | `"vector_canvas" \| "uploaded_image"` | `"vector_canvas"` bei im Grafik-Editor erstellten Übungen mit Vektordaten; `"uploaded_image"` bei hochgeladenen Bilddateien ohne Elementdaten. |
| `hasStructuredData` | `boolean` | `true`, wenn `coordinateSystem`, `background` und `elements` vorliegen; `false` bei reinen Bilduploads. |
| `coordinateSystem` | `object \| null` | Bezugssystem der Zeichenfläche (`width: 800`, `height: 600`, `unit: "px"`, `origin: "top-left"`, `backgroundColor: "#16a34a"`). Bei `uploaded_image` `null`. |
| `background` | `object \| null` | Hintergrund-Spielfeld (siehe Abschnitt 3). Bei `uploaded_image` `null`. |
| `elements` | `Element[]` | Geordnete Liste aller Zeichenelemente in Zeichenreihenfolge (von hinten nach vorne). Bei `uploaded_image` `[]`. |
| `fallbackImage` | `object` | Gerendertes PNG-Bild als Rückfalllösung: `{ file, mimeType, widthPx, heightPx }`, wobei `file` der relative Pfad zur PNG-Datei neben dieser JSON-Datei ist (z. B. `"images/<id>_frame_1.png"`). `file` ist `null`, wenn in der Datenbank nur Zeichnungsdaten und kein fertiges Bild liegen. |

---

## 3. Koordinatensystem & Spielfeld-Hintergrund

### Zeichenfläche (`coordinateSystem`)

- **Größe:** `width = 800`, `height = 600`
- **Einheit:** Pixel (`"px"`)
- **Ursprung:** Oben links (`origin = "top-left"`):
  - `x = 0` ist der linke Rand, `x = 800` der rechte Rand (`cx = 400`).
  - `y = 0` ist der obere Rand, `y = 600` der untere Rand (`cy = 300`).
- **Hintergrundfarbe:** `"#16a34a"` (Rasengrün).

### Spielfeld-Varianten (`background`)

| `fieldType` | Ausrichtung (`orientation`) | Maßstab (`scalePxPerMeter`) | Feldmaße (Realität) | `pitchBounds` (`x, y, width, height`) | Ränder (`marginsPx`) |
| --- | --- | --- | --- | --- | --- |
| `"full"` | `"horizontal"` (Tore links & rechts) | `7` px/m | `105 m × 68 m` | `x: 32.5, y: 62, width: 735, height: 476` | links `32.5`, rechts `32.5`, oben `62`, unten `62` |
| `"half-bottom"` (oder `"half"`) | `"vertical"` (Strafraum unten, Mittellinie oben) | `9` px/m | `68 m × 52.5 m` | `x: 94, y: 38.75, width: 612, height: 472.5` | links `94`, rechts `94`, oben `38.75`, unten `88.75` |
| `"half-top"` | `"vertical"` (Strafraum oben, Mittellinie unten) | `9` px/m | `68 m × 52.5 m` | `x: 94, y: 88.75, width: 612, height: 472.5` | links `94`, rechts `94`, oben `88.75`, unten `38.75` |
| `"empty"` | `"none"` | `null` | – | `null` | keine Spielfeldlinien |

### Rechenbeispiel (Position auf dem Feld)

Angenommen, in einer Zeichnung mit `fieldType: "half-top"` steht ein Spieler bei:
- `position: { x: 400, y: 187.75 }`

Berechnung der Position auf dem realen Halbfeld (`68 m` breit, `52.5 m` lang, `scalePxPerMeter = 9`, `pitchBounds = { x: 94, y: 88.75, width: 612, height: 472.5 }`):
1. **Abstand von der linken Seitenlinie in Pixeln:** `400 - 94 = 306 px` → in Metern: `306 / 9 = 34.0 m` (genau die Spielfeldmitte bei `68 m / 2`).
2. **Abstand von der oberen Torauslinie in Pixeln:** `187.75 - 88.75 = 99 px` → in Metern: `99 / 9 = 11.0 m` (genau auf Höhe des oberen Elfmeterpunkts).

Umgekehrt bei `fieldType: "full"` (`105 m × 68 m`, `scalePxPerMeter = 7`, `pitchBounds = { x: 32.5, y: 62, width: 735, height: 476 }`):
- Ein Punkt bei `{ x: 400, y: 300 }` liegt exakt auf dem **Anstoßpunkt** (`(400 - 32.5)/7 = 52.5 m` von links, `(300 - 62)/7 = 34.0 m` von oben).
- Ein Punkt bei `{ x: 148, y: 300 }` liegt genau zentral auf der **linken Strafraumgrenze** (`(148 - 32.5)/7 = 16.5 m` vor dem linken Tor).

---

## 4. Elementtypen der Zeichnungen (`elements[]`)

Jedes Element besitzt einen einheitlichen Schlüsselsatz (`order`, `type`, `rawType`, `position`, `scale`, `dimensionsPx`, `rotationDeg`, `color`, `fillColor`, `label`, `variant`, `line`, `zone`). Nicht zutreffende Felder sind `null`.

### Übersicht nach `type`

1. **`"player"` (`rawType: "player"`)** – Kreis mit Beschriftung (Nummer/Kürzel)
   - `position`: Mittelpunkt `{ x, y }`
   - `scale`: Skalierungsfaktor (Standard `1`)
   - `dimensionsPx`: Kreisdurchmesser `28 * scale` (`radius = 14 * scale`), Schriftgröße `Math.round(12 * scale)px`
   - `color` / `fillColor`: Trikotfarbe (Hex, z. B. `"#ef4444"`, `"#3b82f6"`, `"#facc15"`). Hinweis zur Darstellung: Bei `"#facc15"` (Gelb) wird die Beschriftung schwarz gezeichnet, bei allen anderen Farben weiß.
   - `label`: Nummer oder Kürzel im Kreis (z. B. `"1"`, `"TW"`), oder `null`.

2. **`"ball"` (`rawType: "ball"`)** – Fußball-Symbol (`⚽`)
   - `position`: Mittelpunkt `{ x, y }`
   - `scale`: Skalierungsfaktor (Standard `1`)
   - `dimensionsPx.fontSize`: `Math.round(16 * scale)` px

3. **`"cone"` (`rawType: "cone"`)** – Markierungshütchen (Dreieck)
   - `position`: Zentrum `{ x, y }` (Spitze bei `y - 12*scale`, Basis von `x - 10*scale` bis `x + 10*scale` bei `y + 10*scale`)
   - `scale`: Skalierungsfaktor (Standard `1`)
   - `dimensionsPx`: `width = 20 * scale`, `height = 22 * scale`
   - `color` / `fillColor`: Hexfarbe (Standard `"#f97316"`).

4. **`"goal"` (`rawType: "goal"`)** – Tor / Stangentor
   - `position`: Mittelpunkt `{ x, y }`
   - `variant`:
     - `"7m"`: Basisgröße `80 × 24 px` (Großtor)
     - `"5m"`: Basisgröße `50 × 16 px` (Jugendtor)
     - `"mini"`: Basisgröße `24 × 12 px` (Minitor)
     - `"flag"`: Zwei rote Stangen/Punkte bei `x - 15*scale` und `x + 15*scale` (`38 × 8 px`)
   - `scale`: Skalierungsfaktor (Standard `1`); `dimensionsPx.width/height` enthält die bereits mit `scale` multiplizierte Größe.
   - `rotationDeg`: Drehung im Uhrzeigersinn in Grad (Standard `0`, Schritte zu `45°`). Bei `0°` zeigt die Toröffnung (Querlatte) nach unten (`+y`), das Netz nach oben (`-y`).

5. **`"text"` (`rawType: "text"`)** – Freitext-Beschriftung
   - `position`: Textmittelpunkt `{ x, y }` (horizontal & vertikal zentriert)
   - `scale`: Skalierungsfaktor (Standard `1`)
   - `dimensionsPx.fontSize`: `Math.round(18 * scale)` px
   - `color`: Textfarbe (Standard `"#000"`)
   - `label`: Textinhalt.

6. **`"arrow"` und `"line"` (`rawType: "line"`, ohne Polygon-/Kreis-Zone)**
   - `variant`:
     - `"pass"`: Pass (`type: "arrow"`, `hasArrowHead: true`, `dashed: false`)
     - `"run"`: Laufweg (`type: "arrow"`, `hasArrowHead: true`, `dashed: true`)
     - `"dribble"`: Dribbling (`type: "arrow"`, `hasArrowHead: true`, Wellenlinie mit Amplitude `4 px`)
     - `"line"`: Reine Linie ohne Pfeilspitze (`type: "line"`, `hasArrowHead: false`, `dashed: true | false`)
   - `color`: Linienfarbe (Standard `"white"`, sonst Hex wie `"#000000"`, `"#ef4444"`, …). Linienbreite im Editor: `3 px` bei `"white"`, sonst `2 px`.
   - `line`:
     - `start`: `{ x, y }`
     - `end`: `{ x, y }`
     - `curvePoint`: `{ x, y } | null` – **Wichtig:** Wenn gesetzt (und `variant !== "dribble"`), ist `curvePoint` der **Scheitel-/Durchgangspunkt der quadratischen Bézierkurve bei `t = 0.5`** (nicht direkt der Bézier-Kontrollpunkt!). Der quadratische Bézier-Kontrollpunkt `CP` berechnet sich zu:
       `CP = 2 * curvePoint - 0.5 * start - 0.5 * end`
     - `dashed`: `boolean` (Strichmuster `[6, 4]`)
     - `hasArrowHead`: `boolean` (`true` bei Pfeilen mit Spitze am Punkt `end`, Pfeilspitzenlänge `16 px`).

7. **`"zone"` (`rawType: "line"` mit `shapeType` ∈ `{"rect", "circle", "hexagon", "octagon"}`)**
   - `variant`: `"rect" | "circle" | "hexagon" | "octagon"`
   - `color`: Rahmenfarbe (Hex oder `"white"`).
   - `fillColor`: Halbtransparente Füllfarbe, wie im Editor gerendert:
     - bei Rahmenfarbe `"#000000"` → `"rgba(0,0,0,0.06)"`
     - bei `"white"` / `"#ffffff"` → `"rgba(255,255,255,0.08)"`
     - bei sonstiger Hexfarbe `#rrggbb` → `"#rrggbb15"`
   - `zone`:
     - `shape`: `"rect" | "circle" | "hexagon" | "octagon"`
     - `points`: Original gespeicherte Punkte (`2` diagonale Eckpunkte bei `"circle"` und älteren Zonen, oder `4`/`6`/`8` Eckpunkte bei bearbeiteten Polygon-Zonen).
     - `resolvedVertices`: Für Polygone (`rect`, `hexagon`, `octagon`) die aufgelösten `4`, `6` bzw. `8` Eckpunkte in Reihenfolge (bei `"circle"` `null`, da die Ellipse über `boundingBox` definiert ist).
     - `boundingBox`: Achsenparallele Bounding-Box `{ x, y, width, height }` in Pixeln.
     - `dashed`: `boolean` (gestrichelter Rahmen).

---

## 5. Vorkommende Werte in Auswahl- und Aufzählungsfeldern

### Vordefinierte Auswahlwerte der Anwendung

- **`classification.trainingPhase` (Trainingsphase-Dropdown):**
  `"Aufwärmen"`, `"Hauptteil"`, `"Schlussteil"`
- **`classification.gamePhase` (Spielphasen & Unterphasen):**
  - `"Mit Ball"`: `"Spieleröffnung"`, `"Aufbau"`, `"Übergangsspiel"`, `"Spiel im letzten Drittel"`, `"Red Zone"`, `"Torabschluss"`
  - `"Gegen den Ball"`: `"Abwehrpressing"`, `"Mittelfeldpressing"`, `"Angriffspressing"`, `"Pressing vorbereiten"`, `"Pressing starten"`, `"Pressing halten"`, `"Pressing auflösen"`, `"Strafraumverteidigung"`
  - `"Umschalten nach Ballgewinn"`: `"Gegenpressing überspielen"`, `"Dynamik entwickeln"`, `"Letzte Linie überspielen"`, `"Abschluss ausspielen"`
  - `"Umschalten nach Ballverlust"`: `"Balldruck aufbauen und Tor sichern"`, `"Tempo herausnehmen"`, `"Zentrum verdichten"`, `"Tor verteidigen"`
  - `"Standardsituationen"`: `"Eckball offensiv"`, `"Freistoß offensiv – direkter Abschluss auf das Tor"`, `"Freistoß offensiv – Hereingabe"`, `"Einwurf offensiv"`, `"Eckball defensiv"`, `"Freistoß defensiv – direkter Abschluss auf das Tor"`, `"Freistoß defensiv – Hereingabe"`, `"Einwurf defensiv"`
  *(Mehrere Haupt-/Unterphasen werden mit `" + "` verbunden, Unterphasen nach `": "` kommasepariert.)*
- **`classification.principles` (Vordefinierte Taktische Prinzipien):**
  - *Mit dem Ball:* `"Rest – zum Ball verschieben, Gegner Markieren, Tiefe sichern"`, `"Anhänger - diagonal hinter dem Ball"`, `"Locken, Zocken – freie Räume nutzen und Dynamik auslösen"`, `"Position anpassen – ballfern reagiert auf ballnah"`, `"Anschlussaktion – Spielen und aktiv bleiben"`, `"offener Fuß – finde die beste Option"`, `"Linie Brechen – in die Tiefe bei freiem Fuß"`, `"2vs1 – finden und nutzen"`, `"Schwimmen – im raum nicht greifbar für den Gegenspieler sein"`, `"Bewegung – Räume Freiziehen oder anspielbar werden"`, `"Über Bande - Spiel über den Dritten"`
  - *Gegen den Ball:* `"Immer und überall: Gierig - mit Hüfte und Schulter kompromisslos zwischen Gegner und Ball"`, `"Immer und überall: Innen - Aus der inneren Bahn verteidigen & den direkten Weg zum Tor schließen"`, `"Immer und überall: Kompakt - ballnaher Block mit kurzen Abständen zueinander"`, `"Pressing vorbereiten: Lenken - Räume bewusst anbieten & Aktion des Gegners provozieren"`, `"Pressing vorbereiten: Auf Sprung - zum Ball durchschieben für die Schlagdistanz"`, `"Pressing vorbereiten: Durchschieben - Ball- und Mitspielerorientiert durchschieben"`, `"Pressing starten: Isolieren - Passwege mit dem Deckungsschatten abschneiden"`, `"Pressing starten: Zünden - Pressingauslöser erkennen & gemeinsam Pressing starten"`, `"Pressing halten: Druck halten - Optionen schließen & durch Balldruck Fehler erzwingen"`, `"Pressing auflösen: Kurze Wege - komm auf kürzestem Weg zurück in die Ordnung"`, `"Pressing auflösen: Verzögern - Umwege provozieren, Angriff unterbinden"`, `"Strafraumverteidigung: Am Mann - Spüren und Rücken zur Linie"`, `"Strafraumverteidigung: Löschen - klar vor schön mit dem 1. Kontakt klären"`, `"Strafraumverteidigung: Blocken - Dichte vor Fläche, Distanz verkürzen"`, `"Strafraumverteidigung: Plus Eins - Golden Zone plus Eins, 1. und 2. Bälle einsammeln"`
  - *Umschalten nach Ballgewinn:* `"Raus aus Druck - den schnellsten Weg zum Tor finden"`, `"Eigene Bahn tief – Laufwege attackieren die Tiefe"`
  - *Umschalten nach Ballverlust:* `"Balldruck - Stürzen erlaubt"`, `"Verzögern - Umwege Provozieren"`
- **Farbpaletten im Grafik-Editor:**
  - Spieler: `#ef4444` (Rot), `#3b82f6` (Blau), `#facc15` (Gelb), `#22c55e` (Grün), `#a855f7` (Lila), `#f97316` (Orange), `#ffffff` (Weiß), `#000000` (Schwarz)
  - Hütchen: `#f97316` (Orange), `#ef4444` (Rot), `#facc15` (Gelb), `#3b82f6` (Blau), `#ffffff` (Weiß)
  - Linien / Zonen / Text: `#000000` (Schwarz), `#ffffff` (Weiß), `#ef4444` (Rot), `#3b82f6` (Blau), `#eab308` (Gelb), `#22c55e` (Grün), `#a855f7` (Lila), `#f97316` (Orange), `#06b6d4` (Türkis)

### Tatsächlich in den exportierten Daten vorkommende Werte (Stand Export)

- **`classification.type` (Freitext-Combobox):** `"Übungsform"`, `"Spielform"`, `"Rondo"`, `"Ballbesitzform"`, `"Hauptteil"`, `"Passfolge"`, `"Mannschaftstaktik"`
- **`classification.trainingPhase` (historische & aktuelle Werte):** `"Aufwärmen"`, `"Hauptteil"`, `"Schlussteil"`, sowie vereinzelt ältere Werte aus früheren Versionen wie `"Mit Ball: Aufbau"`, `"Mit Ball: Spiel im letzten Drittel, Torabschluss"`, `"Mit Ball: Aufbau, Übergangsspiel"`
- **`classification.goals` (Multi-Select-Combobox, frei erweiterbar):** z. B. `"Spielaufbau"`, `"Überzahl ausspielen"`, `"Umschaltspiel"`, `"Torchancen herausspielen"`, `"Pressing starten"`, `"Gegenpressing"`, `"Zweikämpfe"`, `"Verlagerung"`, `"Positionsspiel"`, `"Technik - Passen (flach)"`, `"Technik - Dribbling"`, `"Linien bespielen / verteidigen"`, `"Flanken verwerten / verteidigen"`, `"Boxbesetzung"`, `"Boxverteidigung"`, `"Vorverteidigen"`, `"Konterspiel"`, `"Standard"` u. a.
- **`classification.principles`:** Enthält sowohl die vollständigen vordefinierten Texte als auch ältere Kurzformen (z. B. `"In Dreiecken denken"`, `"Duelle gewinnen"`, `"Linie brechen"`, `"2vs1 finden und nutzen"`, `"Locken & Zocken"`).

---

## 6. Export-Skript erneut ausführen

```bash
npx tsx scripts/export-exercises.ts
```

Optional mit eingebetteten Base64-PNG-Daten direkt in der JSON-Datei:

```bash
npx tsx scripts/export-exercises.ts --embed-base64
```
