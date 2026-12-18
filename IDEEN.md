# CoachCanvas – Ideen & offene Punkte

Unsere gemeinsame Liste für alles, was noch ansteht. Neue Ideen einfach unten bei „Ideen-Sammlung“ eintragen. Erledigtes wandert nach unten ins Archiv.

**Stand:** 18.12.2026

---

## 🔴 Wichtig (Sicherheit & Daten)

- [ ] **Gastkonto absichern** (Konto bleibt aktiv – wird für App-Prüfungen genutzt)
  - Das Gast-Passwort stand bis 18.12. im Code und ist in der Git-Historie weiter sichtbar. Passwort in Firebase ändern und nicht mehr in den Code schreiben.
  - Hat das Gastkonto eine höhere Rolle als „Neuanmeldung“, sieht und ändert jeder damit eure Daten.
  - Ziel: Der Gast darf über die Datenbank-Regeln nur lesen, und nur Beispieldaten.
- [ ] **Firestore-Regeln abgleichen**
  - Die in Firebase aktiven Regeln weichen von `firestore.rules` im Repository ab.
  - Erst klären, welche Version gilt. Dann die richtige Version ins Repository übernehmen und nur noch von dort aus veröffentlichen.
- [ ] **Gastkonto-Rolle zurücksetzen**
  - Nach Tests die Rolle wieder auf „Neuanmeldung“ stellen, solange das Gastkonto nicht abgesichert ist.
- [ ] **Plan „Vollgas-Pressing & Gegenpressing-Fokus (Klopp-Style)“ prüfen**
  - Mannschaft: 1. Mannschaft, KW 44.
  - Bei einem Test am 17.12. sind dort 7 leere Standard-Trainingstage gespeichert worden. Die Ursache ist behoben.
  - Leere Tage bei Bedarf löschen.

## 🟠 Größere Baustellen

- [ ] **Bilder aus der Datenbank auslagern**
  - Übungsskizzen liegen als Bilddaten direkt in Firestore. Das macht das Laden langsam und kostet Lese-Volumen.
  - Ziel: Bilder in Firebase Storage, in der Datenbank nur noch der Link.
- [ ] **KI-Funktionen auf Netlify zum Laufen bringen**
  - Die Gemini-Endpunkte in `server.ts` brauchen einen eigenen Server und funktionieren auf Netlify deshalb nicht.
  - Lösung: Netlify Functions.
- [ ] **Technische Wartbarkeit**
  - [ ] `@types/react` fehlt, deshalb werden Fehler bei Komponenten-Eigenschaften nicht erkannt.
  - [ ] Sehr große Dateien aufteilen, z. B. `SessionsTab.tsx` (über 2.000 Zeilen) und `PeriodizationTab.tsx`.

## 🟡 Kleinere Verbesserungen

- [ ] **Changing-Teams**
  - [ ] Turniere werden nur im Browser des Geräts gespeichert. Optional könnte man sie in der Datenbank sichern, damit sie auf mehreren Geräten verfügbar sind.
  - [ ] Die Spielerliste „SVM U14“ ist fest eingebaut, alle Nutzer sehen sie. Besser wären Vorlagen pro Verein oder Trainer.
- [ ] **Drucken & PDF – offene Punkte**
  - [ ] Matrix: Sehr lange Trainingsziele (ein Tag mit viel Text) machen die Spalte lang. Idee: Im Druck nur die ersten Zeilen zeigen oder die Langfassung in einen Anhang stellen.
  - [ ] Leere Auswahlfelder (z. B. „Spielphase wählen…“ in Abschnitt B) zeigen im Ausdruck noch den Platzhaltertext.
  - [ ] Übungs-Druck testen (konnte noch nicht geprüft werden).
  - [ ] Alle Ausdrucke sind global auf A4 quer eingestellt, auch Einheiten und Übungen.
    - Prüfen, ob dort Hochformat besser passt.
- [ ] **Teilen-Hinweis prüfen**
  - Beim Kopieren steht „datenbankfreier Link, kein Login nötig“. Kein Login stimmt jetzt; datenbankfrei sind aber nur Wochenplan-Links.
- [ ] **Navigation**
  - „Grafik erstellen“ ist eher eine Aktion in der Übungssammlung als ein eigener Bereich.
  - Den Namen „Changing-Teams“ verstehen Außenstehende nicht.
  - Eine Gruppierung wie „Planen“ und „Material“ würde helfen.
- [ ] **Barrierefreiheit**
  - Die Seite ist als englisch markiert (`<html lang="en">` in `index.html`).
  - Nur wenige Symbol-Buttons haben eine Beschriftung für Screenreader.
- [ ] **Vereinsfoto in der Übersicht**
  - Das Foto ist jetzt ein Banner im Kopfbereich. Die Einstellung „Deckkraft“ in den Vereinseinstellungen wirkt dadurch nicht mehr.
  - Entweder entfernen oder für das Banner nutzen.
- [ ] **Superuser-Bereiche nach dem Design-Update prüfen**
  - Spieltagsvorbereitung und Nutzerverwaltung konnten mit dem Gastkonto nicht angesehen werden.

## 💡 Ideen-Sammlung

_Hier landen neue Ideen, bevor wir sie einordnen._

-

---

## 🛠 Gut zu wissen

- **Deploy-Vorschau und Google-Login**
  - Jeder Pull Request bekommt bei Netlify eine eigene Vorschau-Adresse (`deploy-preview-<Nummer>--….netlify.app`).
  - Damit die Google-Anmeldung dort funktioniert, muss die Adresse in Firebase unter **Authentication → Einstellungen → Autorisierte Domains** eingetragen sein.
- **Design-Regeln für Ecken und Farben** stehen als Kommentar oben in `src/index.css`.
- **Seitenköpfe** nutzen den Baustein `src/components/PageHeader.tsx`.
- **Leere Bereiche und Ladeanzeigen** nutzen `src/components/EmptyState.tsx` (`EmptyState`, `LoadingState`).

---

## ✅ Erledigt

- **Teilen-Links ohne Gast-Anmeldung** (18.12.)
  - Wer einen Link öffnet, wird nicht mehr automatisch als Gast angemeldet und landet nicht mehr in der App. Die Inhalte sind trotzdem ohne Account sichtbar (getestet: Übung, Einheit).
  - Statt „Zurück zur App“ sehen Besucher ohne Account „Anmelden“.
  - Das Gast-Passwort steht nicht mehr im Code.

### Dezember 2026 (Pull Request #1)

- **Ladezeit**
  - Bereiche und PDF-Bibliotheken werden erst bei Bedarf geladen.
  - Die Login-Seite lädt dadurch rund 70 % weniger JavaScript.
- **Datenbank**
  - Lokaler Zwischenspeicher, deshalb erscheinen die Daten schneller.
  - Sammlungen werden nicht mehr unnötig neu geladen.
- **Bedienung**
  - Deutsche Texte in den Auswahlfeldern.
  - Cookie-Hinweis und Einführung erscheinen nacheinander.
  - Leere Bereiche zeigen einen nächsten Schritt.
  - Login auf dem Handy korrigiert.
- **Design**
  - Einheitliche Ecken.
  - Feste Bedeutung der Akzentfarben.
  - Einheitliche Farben für Trainingsinhalte.
- **Fehler mit echten Daten behoben**
  - Ladeanzeige statt „leer“.
  - Kein falsches „Ungespeicherte Änderungen“ mehr in der Periodisierung.
  - Einheiten-Karten.
  - Platzhalter statt „?“.
- **Design-Aufräumen**
  - Gesperrte Menüpunkte ausgeblendet.
  - Einheitliche Seitenköpfe.
  - Changing-Teams im App-Stil.
  - Vereinsfoto als Banner.
  - Größere Schrift.
  - Ungültige Farbangaben korrigiert.
  - Handy-Menü auf „Grafik erstellen“ korrigiert.
- **Changing-Teams**
  - Fairere Team-Zusammenstellung: weniger wiederholte Paarungen.
  - Ausgeglichene Feldverteilung.
  - Torhüter rotieren über alle Felder.
- **Drucken & PDF**
  - Alle PDF-Exporte (Periodisierung, Wochenplan, Matrix, geteilte Ansicht) brachen sofort ab. Grund: html2canvas kannte die Farben von Tailwind 4 nicht. Ersetzt durch html2canvas-pro.
  - PDF-Export: kein blasses Ergebnis mehr, Seitenränder, Seitenumbrüche möglichst zwischen Zeilen.
  - Druck: Versteckte Elemente (Handy-Ansicht, Bedienleisten) werden nicht mehr mitgedruckt.
  - Cockpit-Druck wartet, bis das Auswahlfenster zu ist. Vorher wurde manchmal nur der Dialog oder eine leere Seite gedruckt.
  - Changing-Teams-PDF nutzt die installierte Bibliothek und funktioniert ohne Internet.
  - `package-lock.json` ist wieder synchron, `npm ci` funktioniert.
  - Alle „PDF“-Buttons laufen über den Druckdialog („Als PDF speichern“): echter Text, scharf, Dateiname vorbelegt. „Matrix (PDF)“ druckt nur Kopf + Matrix. Der alte Bild-Export (html2canvas) ist entfernt.
  - Kompaktes Drucklayout für die Wochendramaturgie-Matrix: gleich breite Tagesspalten, kleinere Schrift, Kopfzeile wiederholt sich auf jeder Seite, lange Zeilen dürfen umbrechen. Spielphase und Prinzip stehen als schlichte Liste da. Ergebnis im Test: 3 statt 6 Seiten, Gesamtplan 6 statt 8.
  - Eingabefelder erscheinen im Ausdruck als normaler Text (Ankreuzfelder als ☑/☐) statt als Kästchen.
