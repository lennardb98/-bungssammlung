# Implementierungsplan: Freitext-Skizzen-Entkopplung & Eingebetteter PDF-Viewer

## 1. Problemstellung & Analyse

1. **Problem der geteilten Skizzen (Skizzen-Kollision)**:
   - In `SessionsTab.tsx` werden Freitext-Übungen aktuell mit dem ID-Schema `text:${customText}` angelegt (z. B. initial `text:` oder bei gleichem Namen wie `text:Abschlussspiel`).
   - Da `exerciseSketches[id]`, `exerciseCanvasStates[id]`, `exerciseNotes[id]` und `exerciseDurations[id]` diese ID als Dictionary-Key nutzen, greifen zwei Freitextübungen mit leerem oder identischem Titel auf denselben Key zu. Änderungen in der Skizze einer Übung überschreiben somit automatisch die andere.
2. **PDF als Skizze für Freitextübungen**:
   - Trainer möchten wahlweise statt einer Freihand-Zeichnung eine PDF-Datei (z. B. Übungskarte, DFB-Leitfaden, Taktikblatt) an die Freitextübung anhängen.
   - Das PDF soll direkt als eingebetteter PDF-Viewer in der Detailansicht dargestellt werden und herunterladbar sein.

---

## 2. Architektur & Lösungsansatz

### A. Eindeutige ID-Isolierung für neue Freitext-Übungen
- **Neues ID-Format für neue Freitexte**: `text:ft_<uniqueId>:<titel>` (z. B. `text:ft_1729864234_abc12:Torschuss wettkampfnah`).
- **Hilfsfunktionen (`src/lib/sessionUtils.ts` bzw. `src/lib/exerciseUtils.ts`)**:
  - `createNewFreetextId(title?: string): string` erzeugt eine garantiert kollisionsfreie ID.
  - `parseFreetextExercise(id: string): { isFreetext: boolean; uniqueKey: string; title: string }` extrahiert Titel und Key zuverlässig – sowohl für neue `text:ft_...:...` IDs als auch für bestehende Legacy-IDs `text:...` (100% abwärtskompatibel).
  - Beim Umbenennen des Titels bleibt der `ft_<uniqueId>`-Prefix unverändert, wodurch Notizen, Skizzen und Zeiten fest an die Instanz gekoppelt bleiben und keine Kollisionen mehr auftreten.

### B. Wahlweise Skizze zeichnen oder PDF hinterlegen
- Im Einheiten-Editor (`SessionsTab.tsx`):
  - Bei jeder Freitextübung (sowohl Einzel-Übung als auch Gruppen-Split) gibt es neben „Skizze zeichnen“ nun auch den Button **„PDF hochladen“** (Akzeptiert `.pdf`).
  - Ein Dateiwähler liest das PDF als Base64-Data-URL ein (`data:application/pdf;base64,...`) und speichert es strukturiert ab.
  - Wenn bereits eine Zeichnung existiert, kann der Nutzer einfach auf PDF umstellen (und umgekehrt), mit klarer Vorschau- und Löschfunktion.
  - Größenvalidierung mit verständlichem Feedback (z. B. bis 5 MB, optimierte Speicherung).

### C. Eingebetteter PDF-Viewer in der Detailansicht & Print-Ansicht
- In der Detailansicht (`SessionDetailModal.tsx` / `SharedSessionView.tsx` / `SessionsTab.tsx`):
  - Automatische Erkennung, ob die Skizze ein Bild (`data:image/...` / URL) oder ein PDF (`data:application/pdf...`) ist.
  - **Eingebetteter PDF-Viewer**:
    - Responsiver PDF-Frame (`<iframe src={pdfUrl} />` / `<object data={pdfUrl} type="application/pdf" />`) mit Zoom- und Seitenwechselsteuerung des Browsers.
    - Schnelle Aktionsleiste: „PDF im Vollbild öffnen“, „PDF herunterladen“, Dateigrößenanzeige.
  - Saubere Fallback-Anzeige für Browser/Mobilgeräte, die PDFs in Iframes blockieren, mit direktem Vorschau-Button und Download-Link.
  - Im Drucklayout / Print-Modus: Darstellung einer kompakten PDF-Übersichtskarte mit Dokument-Icon, Titel und Druckhinweis.

---

## 3. Geplante Arbeitsschritte

- [x] **Schritt 1: Hilfsfunktionen für Freitext-IDs & PDF-Erkennung**:
  - Implementierung in `src/lib/sessionUtils.ts` zur kollisionsfreien ID-Erstellung (`createNewFreetextId`), Titel-Extraktion (`parseFreetextExercise`), Titel-Aktualisierung (`updateFreetextTitle`) und PDF-Erkennung (`isPdfDocument`).
- [x] **Schritt 2: Integration in `SessionsTab.tsx`**:
  - Aktualisierung der Buttons „Freitext hinzufügen“ (Standard & Gruppen-Split) auf eindeutige IDs.
  - Hinzufügen des PDF-Upload-Handlers & Datei-Inputs für Freitextübungen inklusive Größenprüfung.
  - Anzeige des hochgeladenen PDFs im Editor mit Entfernungs- und Austauschoption.
  - Isolierte Skizzen- und Canvas-Speicherung für jede Freitextübung ohne Überschreiben.
- [x] **Schritt 3: Eingebetteter PDF-Viewer in `SharedSessionView.tsx`, `SessionDetailModal` & `shareUtils.ts`**:
  - Neue responsive Komponente `PdfViewerEmbed` mit Vollbildmodus, Download und Print-Unterstützung.
  - Nahtlose Darstellung in Einzel- und Gruppen-Split-Freitextübungen in der Detailansicht und im HTML-Export.
- [x] **Schritt 4: Verifikation & Tests**:
  - TypeScript-Prüfung (`tsc --noEmit`) und Build-Kompilierung via `compile_applet` erfolgreich abgeschlossen (0 Fehler).
