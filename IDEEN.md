# CoachCanvas – Ideen & offene Punkte

Unsere gemeinsame Liste für alles, was noch ansteht. Neue Ideen einfach unten bei „Ideen-Sammlung“ eintragen. Erledigtes wandert nach unten ins Archiv.

**Stand:** 31.12.2026

---

## 🔴 Wichtig (Sicherheit & Daten)

- [ ] **Gastkonto absichern** (Konto bleibt aktiv – wird für App-Prüfungen genutzt)
  - Das Gast-Passwort stand bis 18.12. im Code und ist in der Git-Historie weiter sichtbar. Passwort in Firebase ändern und nicht mehr in den Code schreiben.
  - Hat das Gastkonto eine höhere Rolle als „Neuanmeldung“, sieht und ändert jeder damit eure Daten.
  - Ziel: Der Gast darf über die Datenbank-Regeln nur lesen, und nur Beispieldaten.
- [ ] **Sicherheits-Check vom 19.12. – offene Lücken**
  - [x] **Schutz pro Mannschaft in Firebase** (28.12.): Regeln sind eingefügt und aktiv. Einheiten und Wochenpläne laden und ändern nur noch Trainer, die für die Mannschaft freigegeben sind.
  - [x] **Vereine trennen: Reihenfolge beim Einschalten** (28.12. erledigt, live und aktiv)
    - [x] 1. Neue App-Version auf Netlify veröffentlichen.
    - [x] 2. Neue Regeln aus `firestore.rules` in Firebase einfügen.
    - [x] 3. Nutzerverwaltung, Kasten „Vereine“: Trainer und Mannschaften prüfen, dann „Vereine zuordnen“. Lässt sich dort zurücknehmen.
    - [x] 4. Alle Trainer laden die App einmal neu.
  - [ ] **Abos: Reihenfolge beim Einschalten** (App live und Regeln aktiv seit 28.12.)
    - [x] 1. Neue App-Version auf Netlify veröffentlichen.
    - [x] 2. Neue Regeln aus `firestore.rules` in Firebase einfügen. Erst danach das erste Abo vergeben.
    - [x] 3. Nutzerverwaltung, „Übungen freigeben“: Teaser-Vorschläge übernehmen (28.12.).
    - [ ] 4. Vor dem ersten Kunden: Übungen dort auf Basis oder Plus stellen.
  - [ ] **Gastkonto prüfen:** Es sieht und ändert weiter alles, was die Nutzerverwaltung ihm erlaubt.
  - [ ] **Spieltagsvorbereitung** kann weiter jeder freigeschaltete Nutzer lesen (nach der Vereinstrennung nur noch im eigenen Verein), geteilte Pläne auch ändern.
  - Die 11 alten Passwörter bleiben auf Lennards Wunsch in der Datenbank stehen, sie haben keine Funktion mehr.
  - [ ] **KI-Endpunkte** (`server.ts`) prüfen keinen Login. Beim Umzug auf Netlify Functions absichern, sonst kann jeder das Gemini-Kontingent verbrauchen.
  - [ ] **Superuser-Konto** wird über die E-Mail erkannt: Zwei-Faktor-Anmeldung für dieses Google-Konto einschalten.
- [x] **Firestore-Regeln abgeglichen** (28.12.): Aktive Regeln ins Repository übernommen. Künftig zuerst `firestore.rules` ändern und testen, dann in Firebase einfügen.
- [ ] **Gastkonto-Rolle zurücksetzen**
  - Nach Tests die Rolle wieder auf „Neuanmeldung“ stellen, solange das Gastkonto nicht abgesichert ist.
- [ ] **Plan „Vollgas-Pressing & Gegenpressing-Fokus (Klopp-Style)“ prüfen**
  - Mannschaft: 1. Mannschaft, KW 44.
  - Bei einem Test am 17.12. sind dort 7 leere Standard-Trainingstage gespeichert worden. Die Ursache ist behoben.
  - Leere Tage bei Bedarf löschen.

## 🟠 Größere Baustellen

- [ ] **3 hochgeladene Übungen mit falscher Trainingsphase**
  - Dort steht die Spielphase (z. B. „Mit Ball: Aufbau“) auch als Trainingsphase. Die App blendet das inzwischen aus. Bereinigen der Daten nur nach Absprache.
- [ ] **Wochenplanung: Daten aus der alten KW-Logik prüfen**
  - U15: Woche 18 und Woche 19 sind beide KW 46 (9.–15.11.). Bitte entscheiden, welche Woche bleibt oder wohin Woche 18 gehört.
  - Früher wurden Tagesinhalte und Wochenziele einer Einheit in mehrere Wochen geschrieben. Diese Texte lassen sich nicht automatisch zurückholen. Beim Durchsehen der Wochen darauf achten.
  - Die korrigierten Daten werden erst gespeichert, wenn ein Plan das nächste Mal gespeichert wird. Ein einmaliges Speichern aller Pläne ist möglich, aber nur nach Absprache.

- [ ] **Übungsbilder selbst zeichnen statt speichern** (Test vom 27.12., ersetzt die Idee „Bilder in Firebase Storage auslagern“)
  - Warum: Die 175 geprüften Übungen sind rund 40 MB groß, fast alles davon sind Bilder. Die Zeichnungsdaten allein brauchen unter 1 MB. Firebase Storage würde den Tarif „Blaze“ mit Zahlungsdaten brauchen.
  - [x] Testversion: Die App zeichnet alle Bilder aus den Zeichnungsdaten, auch beim Teilen, Drucken und HTML-Export. Hochgeladene Bilder bleiben gespeichert.
  - [x] Fehler behoben: Beim Bearbeiten oder Kopieren einer Übung mit hochgeladenem Bild ging das Bild verloren.
  - Gemessen an einer Kopie der Daten (langsames Handy, 10 Mbit/s): Erstes Öffnen der Übungssammlung rund 9 statt 44 Sekunden, aber erst ohne die alten Bilder.
  - [x] Neue und geänderte Zeichnungen werden ohne fertiges Bild gespeichert (28.12.). Nur auf Netlify-Testseiten wird es noch mitgespeichert, weil die Live-Seite älter sein kann.
  - [x] Knopf für Superuser in der Nutzerverwaltung, Kasten „Übungen schneller laden“: Sicherung herunterladen, Datei prüfen, alte Bilder entfernen, bei Bedarf wiederherstellen.
  - [ ] Neue Version auf Netlify veröffentlichen, danach drückt Lennard den Knopf. Erst dadurch wird es schneller.
  - [ ] Der Kasten zeigt auch die Größe von Einheiten und Wochenplänen. Sind die groß, dort als Nächstes nach Bildern und Anhängen schauen.
  - Technik: `src/lib/exercisePictures.ts`, `src/lib/designerFrames.ts`, `src/components/ExercisePicture.tsx`, `src/lib/pictureCleanup.ts`, `src/components/PictureCleanupCard.tsx`.
- [ ] **KI-Funktionen auf Netlify zum Laufen bringen**
  - Die Gemini-Endpunkte in `server.ts` brauchen einen eigenen Server und funktionieren auf Netlify deshalb nicht.
  - Lösung: Netlify Functions.
- [ ] **Technische Wartbarkeit**
  - [ ] `@types/react` fehlt, deshalb werden Fehler bei Komponenten-Eigenschaften nicht erkannt.
  - [ ] Sehr große Dateien aufteilen, z. B. `SessionsTab.tsx` (über 2.000 Zeilen) und `PeriodizationTab.tsx`.

## 🟡 Kleinere Verbesserungen

- [ ] **Drucken & PDF – Idee**
  - [ ] Uhrzeit je Übung (z. B. „18:15 Uhr“) mit auf den Ausdruck der Einheit, wenn ein Beginn eingetragen ist.
- [ ] **Barrierefreiheit – Rest**
  - Einige selbst gebaute Symbol-Schaltflächen (ohne Text) haben noch keine Beschriftung für Screenreader.
- [ ] **Feste Liste „SVM U14“ in Changing Teams entfernen**
  - Sobald der Kader der SVM U14 im Bereich „Kader“ gepflegt ist, ist die eingebaute Liste überflüssig.
- [ ] **Trainer-Zuordnung vereinheitlichen**
  - Das Profilfeld „Team“ und die neuen Trainer-Listen der Mannschaften sind noch getrennt.
  - Langfristig nur noch eine Zuordnung pflegen.
- [ ] **Altes Konto übernehmen und löschen** (28.12.)
  - Lennard hat zwei Konten mit derselben E-Mail. Alles vom alten Konto soll zum aktuellen gehören, danach kommt das alte weg.
  - [x] Kasten „Altes Konto übernehmen“ in der Nutzerverwaltung (nur Superuser mit doppeltem Konto): Vorschau, alles übernehmen, zurücknehmen, altes Konto löschen.
  - Übernommen werden Übungen, Einheiten, Wochenpläne, Spieltagspläne und Freigaben. Dazu zwei Übungen mit dem Kürzel „LB“ ohne Konto (von Lennard bestätigt). Verein und Teilen bleiben wie bisher.
  - [ ] Version live stellen, danach drückt Lennard die Knöpfe.
  - [ ] Danach in Firebase unter „Authentication“ nachsehen, ob es dort noch eine Anmeldung mit der alten Kennung gibt.
  - [ ] Wenn alles erledigt ist, kann der Kasten wieder aus der App.
  - Technik: `src/lib/oldAccount.ts`, `src/components/OldAccountCard.tsx`.
- [ ] **Superuser-Bereiche nach dem Design-Update prüfen**
  - Spieltagsvorbereitung und Nutzerverwaltung konnten mit dem Gastkonto nicht angesehen werden.

- [ ] **Rechtliches – Rest** (Check vom 21.12., keine Rechtsberatung)
  - In Firebase/Google Cloud und Netlify die Auftragsverarbeitungs-Bedingungen (DPA) annehmen (nur mit Lennards Konto).
  - Logo selbst hosten (Originaldatei nötig); danach Abschnitt 10 der Datenschutzerklärung anpassen.
  - Alte Anwesenheits-Einträge „verletzt“ stehen noch in der Datenbank (werden als „Fehlt“ angezeigt und beim nächsten Speichern überschrieben). Endgültig bereinigen nur mit Zustimmung.
  - Bestehende Nutzer haben die neuen Nutzungsbedingungen noch nicht aktiv bestätigt (evtl. einmaliger Hinweis nach dem Login).
  - Beim Entfernen eines Nutzers wird nur das Profil gelöscht, nicht das Anmeldekonto (in Firebase von Hand löschen).
  - KI-Funktionen laufen über `server.ts`, das bei Netlify nicht mitläuft. Falls die KI live genutzt werden soll: Gemini in die Datenschutzerklärung aufnehmen.

- [ ] **Wochenplan-Tage, die vom Kalender abweichen**
  - Bleiben bewusst, wie sie sind. Bei Gelegenheit einzeln klären: Einheit öffnen, speichern, auswählen, was gilt.

## 💡 Ideen-Sammlung

_Hier landen neue Ideen, bevor wir sie einordnen._

- **UI/UX-Check vom 20.12.** (Details im Chat)
  - [ ] (zurückgestellt) KI-Knöpfe: KI ist nur für den Superuser freigeschaltet, die Knöpfe sind für Trainer aber sichtbar (z. B. „Texte harmonisieren (KI)“).
  - [x] Hellgraue Texte (Platzhalter, Hinweise) sind schwer lesbar. (27.12.)
  - [ ] Videoanalyse: „Exportieren“ ist aktiv, obwohl kein Video geladen ist.
- **Logo und App-Symbol selbst hosten** – liegen bei einem fremden Bilddienst (i.postimg.cc, 10 Stellen + `manifest.json`). `public/logo.png` ist beschädigt und lässt sich nicht öffnen. Dafür wird die Original-Logodatei gebraucht.
- **App am Platz offline nutzbar machen** – Die App lässt sich installieren, lädt aber ohne Netz nicht (kein Service Worker). Wichtig für den Spielzeit-Tracker.
- **Mannschaften aufräumen** – „NLZ Emsland U19 “ hat ein Leerzeichen am Ende, „1234“ und „Test“ sind Test-Mannschaften.
- **Spielerübersicht** (Lennard, 30.12.) – gebaut, mit Lennards Ja am 31.12. in der Hauptversion
  - Im Kader gibt es oben zwei Reiter: „Spieler“ (Kader pflegen wie bisher) und „Übersicht“. Die bisherige Tabelle „Trainingsbeteiligung“ ist in die Übersicht gewandert.
  - Pro Spieler: Minuten mit Anteil an der Spielzeit, Einsätze, Startelf, Durchschnitt und Trainingsquote. Ein Tipp auf die Spaltenüberschrift sortiert, ein Tipp auf den Spieler zeigt alle Spiele und verpasste Trainings.
  - Gezeigt wird die neueste Saison (Wechsel am 1. Juli). Gibt es mehrere, lässt sich umschalten.
  - Spieler, die aus dem Kader entfernt wurden, stehen mit ihren Minuten unter „Nicht mehr im Kader“.
  - Grenze: Es zählen nur Spiele, die im Spielzeit-Tracker mit gewählter Mannschaft gespeichert wurden, nicht die aus „Eigener Kader (nur ich)“.
  - Kein Ausdruck, weil die Datenschutzerklärung Spielerdaten in Ausdrucken ausschließt.
  - Technik: `src/components/PlayerOverview.tsx`, `src/lib/playerOverview.ts`. Keine neuen Datenbank-Regeln nötig.
- **Nutzerverwaltung mit E-Mails** (28.12.) – zurückgestellt: Lennard möchte es erstmal so lassen, noch nichts gebaut
  - Empfehlung: mit Schritt 1 anfangen.
  - **Schritt 1 – ohne neue Dienste, voraussichtlich kostenlos**
    - [ ] „Passwort vergessen?“ auf der Anmeldeseite.
    - [ ] Neue Nutzer anlegen, ohne ein Passwort zu vergeben: Sie bekommen eine Mail und legen es selbst fest.
    - [ ] E-Mail-Adresse bei der Registrierung bestätigen. Bestehende Nutzer mit unbestätigter Adresse werden nicht ausgesperrt.
    - Die Mails verschickt Firebase selbst, auf Deutsch und mit Absendername „CoachCanvas“. Die Absenderadresse ist eine technische von Firebase, Mails können im Spam landen. Antworten können an Lennards Adresse gehen.
  - **Schritt 2 – braucht mehr Einrichtung**
    - [ ] Konten ganz löschen (heute verschwindet nur das Profil, siehe „Rechtliches – Rest“).
    - [ ] Mails von eigener Adresse und mit eigenen Texten, z. B. „Du wurdest für die U14 freigegeben“.
    - Nötig dafür: ein geheimer Firebase-Schlüssel, den Lennard selbst bei Netlify hinterlegt, und ein Versanddienst, am besten mit eigener Internetadresse.
- **Abos für die App** (Lennard, 28.12.) – gebaut am 28.12., Einschalten siehe oben unter „Wichtig“
  - Konzept: https://claude.ai/artifact/HXTNzgCNKHYT6sDU9DRzXP
  - Lennards Idee: ein Abo mit allen Funktionen und eins nur mit Einheitenplanung und Übungssammlung, eventuell mit abgestuft freigegebenen Übungen.
  - Umgesetzt: Abos „Planung“ und „Komplett“. Jede Übung ist „Nur intern“, „Basis“ oder „Plus“. Abo, Paket und Laufzeit stehen in der Nutzerverwaltung, getrennt von der Rolle.
  - „Planung“ enthält Kalender, Übungssammlung, Zeichnen und „Mein Abo“. „Komplett“ enthält alles und beide Übungspakete.
  - Ohne Abo („Verein“) bleibt alles wie bisher, auch die alte Rolle „Standard-Abo“.
  - Nach dem Ablauf (Lennard, 28.12.): Eigene Einheiten, Pläne und Übungen bleiben lesbar, ändern geht erst nach der Verlängerung. Aus der Übungssammlung sind nur noch die Teaser sichtbar, auch keine mit allen geteilten Übungen. Das gilt auch in den Datenbank-Regeln.
  - Teaser: 10 Vorschläge (alle von Lennard) stehen in `src/lib/plans.ts`. Übernommen und getauscht werden sie unter „Übungen freigeben“.
  - Grenze: Übungen, die in eigenen Einheiten stecken, bleiben dort sichtbar.
  - Mit allen Trainern geteilte Übungen sieht jeder Kunde mit laufendem Abo, egal in welchem Paket.
  - Vereinswechsel (Lennard, 28.12.): In der Nutzerverwaltung kommt ein Trainer jederzeit in einen anderen oder neuen Verein. Dabei wird gewählt, ob eigene Übungen und welche Mannschaften (mit Einheiten, Wochenplan, Kader) mitgehen. Mannschaften mit weiteren Trainern sind nicht vorausgewählt.
  - „Komplett“ für Einzeltrainer (28.12.): Wer allein in einem eigenen Verein ist, wird mit „Komplett“ automatisch Vereinsadmin mit allen Wochenplänen. Fehlt etwas, steht in der Nutzerverwaltung „Freischalten“. Die erste Mannschaft legt der Kunde im Kader oder in der Wochenplanung an. Kunden mit Abo sehen kein Hintergrundbild eines anderen Vereins. Ohne Abo ändert sich nichts, neue Firebase-Regeln sind nicht nötig.
  - Reihenfolge:
    - [x] Vereine in der Datenbank trennen (28.12. eingeschaltet).
    - [x] Abo und Laufzeit in der Nutzerverwaltung, Menü und Datenbank-Regeln passend dazu.
    - [x] Übungsstufen und Seite „Übungen freigeben“, auch in den Datenbank-Regeln.
    - [x] Seite „Mein Abo“ für Kunden.
    - [ ] Online-Bezahlung, vorerst von Hand freischalten.
  - Entschieden (Lennard, 28.12.): Wochenplanung nur im Komplett-Abo, Plus bleibt ohne. „Komplett“ gibt es auch für Einzeltrainer. Am Anfang von Hand freischalten und selbst Rechnungen schreiben. Vereine trennen: grundsätzlich ja.
  - Noch offen: Verkauf an einzelne Trainer oder an Vereine. Deshalb so bauen, dass beides geht.
  - Vereine und Teilen, entschieden (Lennard, 28.12.):
    - Alle heutigen Trainer gehören zu „SV Meppen / NLZ Emsland“, nur Christian Ransmann zu „FSV Ochtrup“. Der Verein steht fest in der Nutzerverwaltung.
    - Jeder Trainer stellt im Profil ein, mit wem die eigenen Übungen geteilt werden: nicht teilen, nur im eigenen Verein oder mit allen Trainern. Ausnahmen stehen an der einzelnen Übung, mit denselben Stufen. Voreingestellt: nicht teilen.
    - Freigaben aus der Nutzerverwaltung („Alle Übungen“ oder einzelne Ersteller) gelten weiter, auch bei „nicht teilen“. Das Teilen kommt nur dazu.
    - Über das Teilen entscheidet nur der an der Übung eingetragene Trainer, kein Admin.
    - Auch der Superuser sieht in Übungen, Kalender und Plänen nur den eigenen Verein und Geteiltes. Die Nutzerverwaltung zeigt alle.
    - Grenze: Nimmt ein Trainer eine Übung zurück, fehlt sie auch in fremden Einheiten, die sie verwenden. Wer sie behalten will, kopiert sie. Einzelne Übungen und Einheiten bleiben per Link lesbar.
  - Vor dem Verkauf klären: Zustimmung der Trainer, deren Übungen verkauft werden.
- **Zeitleiste in der Einheit** (Lennard, 28.12.) – gebaut, mit Lennards Ja am 29.12. in der Hauptversion
  - Beim Lesen einer Einheit steht oben ein Balken mit allen Übungen, so breit wie die Minuten, in den Farben für Aufwärmen, Üben, Spielen und Athletik. Er bleibt beim Scrollen stehen, ein Tipp springt ohne Animation zur Übung. Gilt auch für geteilte Links. Der Ausdruck enthält die Zeitleiste nicht.
  - Farben (Lennard, 28.12.): Grün in drei Stufen, Aufwärmen hell, Üben mittel, Spielen dunkel, Athletik gelb. Gilt überall, wo Trainingsinhalte farbig sind.
  - Neues Feld „Beginn“ beim Bearbeiten der Einheit. Ohne Beginn steht statt der Uhrzeit „Minute 15 bis 40“. Nach einer Übung ohne Dauer steht keine Zeit mehr.
  - Technik: `src/components/SessionTimeline.tsx`, `src/lib/sessionTimeline.ts`. Namen und Farben der Trainingsinhalte stehen in `src/lib/trainingContent.ts`.
  - [ ] Mögliche Ergänzung: „Beginn“ aus der letzten Einheit der Mannschaft vorschlagen.
- **Übung abspielen** (Lennard, 30.12.) – gebaut, mit Lennards Ja am 31.12. in der Hauptversion
  - Knopf „Übung abspielen“ im Übungsfenster, in der geöffneten Einheit und bei geteilten Links. Die Zeichnung füllt den Bildschirm und baut sich auf: Aufbau, dann jede Mannschaft, dann jeder Pfeil einzeln.
  - Läuft von selbst oder im eigenen Tempo mit den Pfeiltasten daneben. Quer gehaltenes Handy wird unterstützt.
  - Die Pfeile kommen in der Reihenfolge, in der sie gezeichnet wurden. In der Einheit wird die abgewandelte Skizze oder das ausgewählte Bild abgespielt.
  - Hochgeladene Bilder haben keinen Knopf, weil es dazu keine Zeichnungsdaten gibt.
  - [ ] Mögliche Ergänzung: Reihenfolge der Pfeile beim Zeichnen ändern.
  - [ ] Mögliche Ergänzung: Bei mehreren Bildern laufen die Spieler von einer Aufstellung zur nächsten.
  - Technik: `src/components/ExercisePlayer.tsx`, `src/lib/drawingSteps.ts`. Keine neuen Firebase-Regeln nötig.
- **Bausteine mit „Best-Practice“-Einheiten** (Lennard, 28.12.) – noch nichts gebaut
  - Lennards Idee: eine Funktion für Bausteine und zu jedem Baustein komplette „Best-Practice“-Einheiten.
  - Stand heute: Bausteine in diesem Sinn gibt es in der App nicht. Ähnlich sind nur „Musterpläne laden“ (ganze Wochenpläne) und „Standard-Wochenplan“ (Vorlage für die Wochenstruktur), beide in der Wochenplanung.
  - Zu klären: Was genau ist ein Baustein? Annahme bis dahin: ein Trainingsthema wie „Spielaufbau“ oder „Gegenpressing“.
  - Vorschlag für die Umsetzung (noch nicht abgestimmt):
    - [ ] Übersicht der Bausteine, je Baustein mit Kurzbeschreibung, passenden Übungen und fertigen Einheiten.
    - [ ] Fertige Einheit mit Datum und Mannschaft in den Kalender übernehmen. Es entsteht eine eigene Kopie, das Original bleibt unverändert.
    - [ ] Festlegen, wer Bausteine und „Best-Practice“-Einheiten anlegen und ändern darf.
  - Bei den geplanten Abos mitdenken: In welchem Abo sind die Bausteine enthalten?
- **Vergleich mit guten Apps auf Mobbin** (Lennard, 28.12.) – Punkte 2 bis 4 gebaut (baut auf der Zeitleiste auf), mit Lennards Ja am 29.12. in der Hauptversion
  - Entschieden: „Frühere Einheit übernehmen“ kommt nicht („im Alltag nicht mega sinnvoll“).
  - [x] Geöffnete Einheit am Handy: Zeitleiste und Übungen zuerst, laufender Teil mit „Jetzt“ und Ende. Bearbeiten, Teilen, Drucken und Skizzengröße liegen im Menü „…“, Ziele und Notizen unter den Übungen. „Jetzt“ erscheint nur am Trainingstag und nur mit eingetragenem Beginn und Dauern. Am Computer bleibt die Ansicht, dort kommt nur „Jetzt“ dazu. (`SharedSessionView.tsx`, `SessionTimeline.tsx`)
  - [x] Filter „Wie viele Spieler?“ als Zahl, auch beim Hinzufügen in der Einheit: 14 findet „12+2“ und „12 bis 18“. „X“ und „egal“ passen immer, „?“ und leere Angaben nie. (`src/lib/playerCount.ts`)
  - [x] Im Übungsfenster Knopf „In Einheit“: nächste Einheiten, angefangene Einheit oder neue Einheit, mit „Zurücknehmen“. (`AddToSession.tsx`)
  - [x] Dabei gefunden: Der Ausdruck aus einem geöffneten Fenster war halb abgeschnitten, behoben in `src/index.css`.
  - [ ] Kleinigkeiten: „Hoch (High)“ in der Einheit, leere „Smarte Empfehlungen“ beim Hinzufügen, abgeschnittene Spalte „Abo“ am Handy.
- **Feldspieler und Torhüter getrennt** (Lennard, 30.12.) – gebaut, mit Lennards Ja am 31.12. in der Hauptversion
  - Übung: zwei Felder. Neutrale Spieler zählen als Feldspieler. Bleibt „Torhüter“ leer, gilt die Zahl wie bisher für alle zusammen.
  - Suche (Übungssammlung und Übungsauswahl in der Einheit): zum Beispiel 12 Feldspieler und 2 Torhüter. Fehlen Torhüter, bleibt die Übung mit dem Hinweis „braucht 2 TW“ stehen.
  - Plus bei der Spieleranzahl heißt immer Torhüter, bei allen Trainern (Lennard, 30.12.). Die App liest „12+2“ selbst als „12 + 2 TW“, niemand muss etwas nachtragen. Zahlen im Übungsnamen (oft neutrale Spieler) wertet sie nicht aus.
  - Technik: Gespeichert wird weiter ein Text („12 + 2 TW“), keine neuen Firebase-Regeln nötig.
- **Übungskacheln: Ablauf schneller sehen** (Lennard, 28.12.) – entschieden am 28.12.: bleibt, wie es ist, nichts gebaut
  - Lennards Idee: Kacheln als Carousel, am Handy durch Wischen Infos zum Ablauf zeigen.
  - Einschätzung: eher nicht. Wischen wird leicht übersehen, in der Kachel ist wenig Platz für den Ablauf, beim Scrollen wischt man aus Versehen, und Übungen lassen sich schlechter vergleichen.
  - Schon vorhanden: Ein Tipp auf die Kachel öffnet ein Fenster mit Bild, Ablauf und Coachingpunkten. Am Handy steht der Ablauf dort erst unter Bild und Eckdaten.
  - Gegenvorschlag: Knopf „Ablauf“ auf der Kachel, der unten ein Fenster mit Bild, Ablauf und Coachingpunkten öffnet.
  - Kleinere Alternative: kein neuer Knopf, sondern im vorhandenen Fenster den Ablauf direkt unter das Bild setzen.
- **Handy-Navigation verbessert** (Lennard, 31.12.) – fertig, am 31.12. in die Hauptversion übernommen
  - Lennards Frage: Ist das Erstellen von Einheiten einfach genug, und lassen sich Pop-ups gut bedienen? Nach der Einschätzung: „Ja verbesser das mal“.
  - Eingaben schützen:
    - [x] „Abbrechen“ und „X“ fragen nach, sobald etwas eingegeben ist. Ohne Eingabe gehen sie direkt zu.
    - [x] Gibt es eine angefangene Einheit, fragen „Neue Einheit“ und das Bearbeiten einer anderen Einheit erst nach.
  - Pop-ups:
    - [x] Zurück-Taste schließt das oberste Pop-up, auch das Menü „Mehr“ und die Auswahl von Spielphase und Prinzipien. (`src/lib/backToClose.ts`; neue Fenster mit `Dialog`, `ConfirmDialog` oder `Popup` können das von selbst)
    - [x] Übung hinzufügen: Filter am Handy hinter einem Knopf. Ohne Empfehlungen öffnet sich gleich „Alle Übungen“.
    - [x] Nicht mehr abgeschnitten: „Einheit für diesen Tag bereits vorhanden“, „Mein Profil“, Übungsvorschau, Startseite der Wochenplanung ohne Plan, Kopfzeile der Spielphasen-Auswahl.
    - [x] Übungsvorschau beginnt oben beim Bild statt bei den Bewertungen.
  - Einheit erstellen am Handy (am Computer bleibt das Formular, wie es war):
    - [x] Oben nur Datum, Mannschaft, Lernziel und Übungen, der Rest unter „Mehr Angaben“. Dort steht, was schon ausgefüllt ist.
    - [x] „Einheit speichern“ ist immer sichtbar.
    - [x] „+“ im Kalender übernimmt den angetippten Tag und die Mannschaft von der Startseite.
    - [x] Nach dem Speichern: kurzer Hinweis statt Fenster, und der Kalender zeigt den Tag der Einheit.
    - [x] Größere Schrift in den Eingabefeldern, damit das iPhone beim Antippen nicht hineinzoomt.
  - [ ] Auf einem echten Handy ausprobieren: Zurück-Wischen und Tippen in Felder. Geprüft ist es nur in simulierter Handygröße.
- **Übersicht und Tabs beurteilt** (Lennard, 31.12.) – die vier Fehler sind behoben und mit Lennards Ja am 31.12. in der Hauptversion, der Rest ist nicht beauftragt
  - Fehler:
    - [x] Übersicht, „Rückblick & Trainer-Reflexion“: Antwort 2 und 3 landeten in der Einheit unter „Athletik“ und „Torwart“, Antwort 1 in den Notizen. Jetzt eigenes Feld `reflection`, in der geöffneten Einheit als „Rückblick“ sichtbar, nicht in geteilten Links und nicht auf dem Ausdruck.
      - Früher gespeicherte Antworten bleiben, wo sie sind: Von geplanten Notizen lassen sie sich nicht unterscheiden.
    - [x] Der Rückblick fragt erst nach dem Trainingsende. Ohne eingetragenen Beginn gilt das heutige Training ab 20 Uhr als beendet (Annahme). (`src/lib/nextTraining.ts`)
    - [x] „Ausblick auf den nächsten Matchday“ zeigt nur noch, was im Wochenplan steht, sonst „Noch keine Notizen zum Gegner“ oder „Gegner noch offen“.
    - [x] Spieltagsvorbereitung zeigt das Wochenziel aus dem Plan. Gibt es für das Spieldatum keine Planwoche, fehlt der Balken, statt eine andere Woche zu zeigen. (`MatchdayPrepTab.tsx`)
    - [ ] Spieltagsvorbereitung: Die Trainer-Notizen sind mit Beispieltext vorbefüllt („Gegner steht im 4-4-2 flach …“).
    - [x] Übersicht am Handy und Tablet: Die Tabelle „Wochendramaturgie“ zeigt nur noch den gewählten Tag in voller Breite, nichts ist mehr verdeckt.
  - Übersicht kürzen:
    - [ ] Tabelle „Wochendramaturgie“ herausnehmen, sie gehört in die Wochenplanung. Nächstes Spiel und Rückblick klein darunter.
    - [ ] „Alle Mannschaften“: pro Mannschaft eine kompakte Zeile statt einer großen Karte.
  - Tabs:
    - [ ] Kalender: Spiele aus dem Wochenplan anzeigen und das Lernziel statt „Vorbereiten“ oder „Belasten“.
    - [ ] Menü: Übungssammlung zu „Planen“; Kader, Spielzeit und Turnier zusammen; „Changing Teams Turnier“ kürzer, weil abgeschnitten.
    - [ ] Wochenplanung: Fußzeile „NLZ Emsland Ausbildungsdokument“ steht auch bei anderen Vereinen, der Speichern-Hinweis auch beim Lesen.
    - [ ] Videoanalyse am Handy: Werkzeugleiste ist abgeschnitten.
- **Materialliste für Einheiten** (Lennard, 30.12.) – fertig, am 31.12. in die Hauptversion übernommen
  - In der geöffneten Einheit und bei geteilten Links steht oben „Material: 1 Großtor, 4 Minitore, 8 Hütchen, 12 Bälle“, auch auf dem Ausdruck. Ein Tipp zeigt, welche Übung was braucht.
  - Gezählt wird aus den Zeichnungen. Es gilt der höchste Bedarf einer Übung, weil Material weiterverwendet wird. Gleichzeitige Gruppen werden zusammengezählt. Aufgeklappt steht auch, was man braucht, wenn alles vorher aufgebaut wird.
  - Bei mehreren Bildern zählt das mit dem höchsten Bedarf, bei einer abgewandelten Skizze die Skizze.
  - Übungen mit hochgeladenem Bild oder ohne Zeichnung stehen unter „Nicht auszählbar“. Lässt sich in der ganzen Einheit nichts zählen, erscheint keine Liste.
  - Grenze: Gezählt wird nur, was eingezeichnet ist. Ersatzbälle fehlen also.
  - [ ] Mögliche Ergänzung: Leibchen aus den Spielerfarben ableiten.
  - Technik: `src/lib/sessionMaterial.ts`, `src/components/SessionMaterialList.tsx`. Keine neuen Firebase-Regeln nötig.

---

## 🛠 Gut zu wissen

- **Deploy-Vorschau und Google-Login**
  - Jeder Pull Request bekommt bei Netlify eine eigene Vorschau-Adresse (`deploy-preview-<Nummer>--….netlify.app`).
  - Damit die Google-Anmeldung dort funktioniert, muss die Adresse in Firebase unter **Authentication → Einstellungen → Autorisierte Domains** eingetragen sein.
  - Vorschauen baut Netlify nur für Pull Requests, die auf `main` zeigen. Die Vorschau speichert in die **echte** Datenbank.
- **Testen ohne echte Daten:** Die Firebase-Emulatoren (Anmeldung und Firestore) laufen lokal. So lassen sich Anlegen, Verschieben und Löschen gefahrlos durchspielen. Ausnahme: „Nutzer direkt erstellen“ legt das Anmeldekonto auch beim Testen im echten Firebase an.
- **Design-Regeln für Ecken und Farben** stehen als Kommentar oben in `src/index.css`.
- **Seitenköpfe** nutzen den Baustein `src/components/PageHeader.tsx`.
- **Leere Bereiche und Ladeanzeigen** nutzen `src/components/EmptyState.tsx` (`EmptyState`, `LoadingState`).

---

## ✅ Erledigt

### Ausdrucke verbessern (30.12.2026) – mit Lennards Ja am 31.12. in der Hauptversion
- **Hochformat** für Übungen und Einheiten. Wochenplan, Matrix und Saisonplan bleiben im Querformat (`src/components/PrintPortrait.tsx`).
- **Übungen:** ein gemeinsames Druckblatt für alle Stellen (`src/components/ExercisePrintSheet.tsx`), meist eine Seite statt zwei bis drei. Neuer Knopf „Drucken“ im Übungsfenster.
- **Einheiten:** weniger Leerraum, Coaching und Variationen nebeneinander, Datum in deutscher Schreibweise, Athletik und Torwart nicht mehr doppelt. Im Test 4 statt 7 Seiten.
- **Wochenplan:** Sehr lange Trainingsziele stehen gekürzt in der Tabelle, der volle Text folgt direkt darunter (`src/lib/printText.ts`). Leere Auswahlfelder zeigen nur noch einen Strich, Formulierungshilfen werden nicht mitgedruckt.
- **Fehler behoben:** Der Ausdruck aus einem geöffneten Fenster war in der veröffentlichten Version weiter halb abgeschnitten. Die Korrektur vom 29.12. wirkte nur im Entwicklungsmodus.

- **Selbst registrieren repariert** (28.12.)
  - Die App las beim Registrieren alle Einladungen, das erlauben die Regeln nur dem Superuser. Jetzt liest sie nur die eigene Einladung.

- **Zugriff pro Mannschaft an einer Stelle** (28.12.)
  - Nutzerverwaltung: Bei jedem Trainer stehen Übungen, Einheiten, Periodisierungspläne und jetzt auch der Kader zusammen unter „Freigaben“. Der Kader wird extra freigegeben, bestehende Zuordnungen bleiben und stehen weiter auch im Bereich „Kader“.
  - Wer für eine Mannschaft freigegeben ist (Einheiten oder Pläne), kann in der Datenbank beides lesen und speichern. Grund: Einheit und Wochenplan werden immer zusammen gespeichert, sonst schlüge das Speichern fehl. Eine Einheit löschen dürfen weiter nur Ersteller und Superuser.
  - Die App lädt nur noch die freigegebenen Mannschaften statt aller Einheiten und Pläne.
  - Die Hauptmannschaft im eigenen Profil ändern nur noch Admins, weil sie Zugriff gibt.
  - Neue Nutzer sehen nicht mehr automatisch alle Wochenpläne, sondern nur die ihrer Mannschaft.
  - Fehler behoben: Verein oder Mannschaft eines Trainers ließen sich in der Nutzerverwaltung nicht leeren.
  - Technik: `src/lib/teamAccess.ts`, `lib/db.ts`, `firestore.rules`, `src/components/TeamNameCheckCard.tsx`. Regeln testen: `npm run test:rules` (nur Emulatoren, keine echten Daten).

- **Feedback-Fenster nur einmal pro Training** (27.12.)
  - „Wie lief das Training?“ kommt beim ersten Öffnen ab dem Tag nach dem Training und danach nicht mehr, auch wenn man es wegklickt. Zukünftige Trainings, Spiele und ältere Trainings werden nicht abgefragt.
  - Gilt über alle Geräte: Gemerkt wird es im eigenen Profil (`feedbackPromptedUntil`) und zusätzlich im Browser. Keine neue Firestore-Regel nötig.
  - Bewertungen ohne Kommentar werden jetzt gespeichert. Vorher schlug das Abschicken ohne Meldung fehl.
  - Technik: `src/lib/feedbackPrompt.ts`, `src/components/DailyExerciseFeedbackModal.tsx`.

- **Übungskacheln zeigen das ganze Bild** (27.12.)
  - Die Kacheln in der Übungssammlung schneiden das gezoomte Bild nicht mehr ab, alle Spieler sind zu sehen. Der Zoom auf den genutzten Teil des Felds bleibt.

- **Design: Startseite, Lesen-Ansicht, Schrift** (27.12.)
  - Startseite zeigt oben das nächste Training der gewählten Mannschaft: große Zeichnung der längsten Übung, Ablauf mit Minuten, Knopf „Einheit öffnen“ und die Woche von Montag bis Sonntag. Tippen auf einen Tag öffnet die Einheit oder plant eine neue.
  - Vereinsadmins und Superuser schalten darunter zwischen „Woche <Mannschaft>“ und „Alle Mannschaften“ um.
  - „Lesen“ in der Wochenplanung ist reiner Text ohne Eingabefelder. Leere Abschnitte fallen weg, der Stift springt zum passenden Abschnitt in „Bearbeiten“. Ausdruck und geteilte Links sind unverändert.
  - Kleinste Schrift am Bildschirm 13 statt 8 bis 11 Pixel, graue Texte und grüne Knöpfe dunkler. Im Ausdruck bleiben die alten Größen.
  - Kleine Fehler: Der Rückblick zeigt das letzte vergangene Training (vorher auch zukünftige), Mannschaftskürzel „15“ statt „U1“, „Einheit öffnen“ statt „Shared View“, falsches Etikett „Vereinsadmin“ entfernt.
  - Technik: `src/lib/nextTraining.ts`, `src/components/NextTraining.tsx`, `src/components/WeeklyPlanReadView.tsx`, Schriftgrößen in `src/index.css`.

- **Sperrmodus im Spielzeit-Tracker** (26.12.)
  - Knopf „Sperren“ oben im Tracker, dann eine PIN mit 4 Ziffern festlegen. Danach kann ein Spieler das Gerät bedienen, ohne in andere Bereiche zu kommen.
  - Gesperrt gehen nur Anpfiff/Pause, „Pause nachträglich“ (seit 31.12.), Wechsel und Rückgängig. Menü, Mannschaft, Kader, Auswertung, Archiv, „Neues Spiel“ und die Spieleranzahl sind weg.
  - Eine nachgetragene Pause lässt sich 30 Sekunden lang mit „Rückgängig“ zurücknehmen, die Uhr läuft dann weiter, als wäre nichts gewesen.
  - Die Sperre bleibt bei Zurück-Taste, Neuladen, eingetippter Adresse und in weiteren Tabs. Nach 5 falschen PINs gibt es eine Wartezeit.
  - PIN vergessen: Wer sich mit Passwort anmeldet, entsperrt mit dem Kontopasswort. Bei Google-Anmeldung endet die Sperre 60 Minuten nach dem Antippen von selbst, weil dort auf dem eigenen Handy oft ein Tipp zum Anmelden reicht.
  - Grenze: Den Browser selbst kann die App nicht sperren. Dafür „Geführter Zugriff“ (iPhone) oder „App anheften“ (Android) nutzen.
  - Technik: `src/lib/trackerLock.ts`, `src/components/TrackerLock.tsx`. Die Sperre liegt nur auf dem Gerät, keine neue Firestore-Regel nötig.

- **„Mannschaften rückwirkend umbenennen“ entfernt** (26.12.)
  - Der Kasten oben in der Nutzerverwaltung ist weg. Gespeicherte Daten ändern sich dadurch nicht.
  - Damit gibt es in der App keinen Weg mehr, eine Mannschaft umzubenennen. Einheiten, Pläne und Nutzerrechte hängen am Namen: Wer ihn nur direkt in Firebase unter `teams` ändert, trennt sie von der Mannschaft.
  - Wird es wieder gebraucht (z. B. Saisonwechsel): Der alte Code steht in der Git-Historie (`TeamRenamingManager.tsx`, `renameTeamGlobally`).

- **Löschen durch Gedrückthalten** (23.12.)
  - Lösch-Buttons müssen knapp eine Sekunde gedrückt bleiben (Maus, Finger, Leertaste oder Enter). Ein kurzer Druck löscht nichts und zeigt „Zum Löschen gedrückt halten“.
  - Einfache „Wirklich löschen?“-Fenster und das zweimalige Antippen in Changing Teams sind dafür weg.
  - Das Fenster bleibt, wo es eine Folge erklärt: Einheit (verschwindet aus Kalender und Wochenplan), Nutzer, Saison-Phase, Spieler auf dem Platz. Dort wird der Lösch-Button im Fenster gehalten.
  - Nicht betroffen: Filter und Auswahlen aufheben, „Original wiederherstellen“, Radierer und Entf-Taste beim Zeichnen und in der Videoanalyse.
  - Neue Lösch-Buttons nutzen den Baustein `components/ui/hold-to-delete-button.tsx`.

- **Gemeinsame Einheit für Wochenplan und Kalender** (23.12.)
  - Eine Einheit gibt es nur noch einmal. Wochenplan und Kalender zeigen dieselbe, egal wo sie angelegt, geändert, verschoben oder gelöscht wird. Beides wird in einem Schritt gespeichert.
  - Wochentag und KW ergeben sich immer aus dem Datum. Im Wochenplan wählt man ein Datum statt einer KW-Nummer.
  - Löschen fragt vorher nach und gilt überall. Der Tag ist danach frei.
  - Vorlagen überschreiben keine Tage, an denen schon eine Einheit steht.
  - Ältere Tage, bei denen Plan und Kalender Verschiedenes sagen, bleiben unverändert und tragen den Hinweis „Weicht vom Kalender ab“. Wer so eine Einheit im Kalender speichert, wird gefragt, was gilt.
  - Technik: Der Plantag verweist mit `unitId` auf die Einheit (`src/lib/sharedUnit.ts`), Tests laufen mit `npm test`.

- **Rechtstexte & Datenschutz** (21.12.)
  - Anwesenheit: Status „Verletzt“ entfernt (Gesundheitsdaten). Es gibt nur noch Da / Entschuldigt / Fehlt; alte „verletzt“-Einträge werden als „Fehlt“ gezeigt. Reflexionsfrage „verletzte Spieler“ neutral formuliert.
  - Impressum: TMG → DDG.
  - Datenschutzerklärung neu: Hosting (Netlify), Firebase inkl. USA-Übermittlung, Spielerdaten (keine Gesundheitsdaten, Verein = Verantwortlicher), Teilen-Links, Feedback-Formular, externe Bilder, Speicherdauer, Rechte, Aufsichtsbehörde NRW.
  - Neue Nutzungsbedingungen mit Pflichten beim Eintragen von Spielerdaten und Auftragsverarbeitung nach Art. 28 DSGVO; Hinweis bei Anmeldung/Registrierung, Links in Menü und Anmeldeseite.
  - Fehler behoben: Impressum/Datenschutz ließen sich auf der Anmeldeseite nicht öffnen.
  - Cookie-Hinweis: „Verstanden“ statt „Einverstanden“; Google-Symbol beim Login wird nicht mehr von Google-Servern geladen.

- **Einheitlicher Stil** (21.12.)
  - Schreibmaschinen-Schrift (bei KW, Datum, Zahlen) überall durch die normale Schrift ersetzt. Zahlen stehen trotzdem sauber untereinander. Nur Fehlermeldungen und der Teilen-Link behalten sie.
  - Emojis aus Feldnamen, Spaltenköpfen und Auswahllisten entfernt (Wochenplanung, Standard-Wochenplan, Kalender, geteilte Einheit, Übungsfilter, Übersicht).
  - Bewusst geblieben: farbige Punkte bei Belastung und Phasenfarbe (zeigen die Farbe in Auswahllisten), Häkchen ✓, die Symbole der Spielphasen und die Schlagworte im Übungs-Feedback (die stehen so in den gespeicherten Daten).
  - Changing Teams: Knöpfe haben jetzt dieselbe Abrundung wie im Rest der App.

- **Übersicht aufgeräumt + „Heute“-Fehler** (21.12.)
  - Die drei Kacheln unten (Übungssammlung / Kalender / Wochenplanung) sind weg – sie haben nur das Menü wiederholt.
  - Die Wochendramaturgie hat „Heute“ nur nach dem Wochentag markiert (z. B. Montag 30.11. als „Heute“, obwohl der 21.12. war). Jetzt wird „Heute“ nur markiert, wenn das Datum wirklich stimmt. Liegt heute nicht in der gezeigten Woche, steht unten „Heute liegt nicht in dieser Woche“ und es gibt keinen „Zurück zu Heute“-Knopf.

- **Anwesenheit, Handy-Leiste, Spielzeit kompakt, Nutzerliste** (18.12.)
  - Anwesenheit: Im Kalender eine Einheit öffnen → „Anwesenheit“ (da / entschuldigt / fehlt – „verletzt“ wurde am 21.12. entfernt, „Alle übrigen auf Da“). Die Mannschaft wird über den Namen der Einheit gefunden. Gespeichert unter `team_kader/{Mannschaft}/anwesenheit/{Einheit}` – nicht im Teilen-Link, nicht im Ausdruck. Keine neue Firestore-Regel nötig.
  - Im Bereich „Kader“ zeigt „Trainingsbeteiligung“ pro Spieler die Zahlen und die Quote.
  - Handy-Leiste: „Spielzeit“ statt „Turnier“ (Turnier jetzt unter „Mehr“).
  - Spielzeit-Tracker auf dem Handy: Titel und Mannschaft in einer Zeile, Uhr und „Anpfiff“ nebeneinander.
  - Nutzerliste: Der Fehler trat in Kalender, Übungssammlung und Zeichnen auf (nicht in der Wochenplanung). Die Liste wird jetzt nur noch für Admins geladen. Trainernamen kommen sonst aus den Übungen.

- **Kader pro Mannschaft** (18.12.)
  - Neuer Bereich „Kader“ unter „Verwaltung“: Spieler je Mannschaft mit Nummer, Name, Position (TW/Feld) und Jahrgang. Mehrere Spieler lassen sich auf einmal einfügen.
  - Admins legen unter „Trainer dieser Mannschaft“ fest, wer zur Mannschaft gehört. Ein Trainer kann mehrere Mannschaften haben.
  - Spielzeit-Tracker: Mannschaft oben wählen. Die Spieler kommen aus dem Kader, das Archiv sehen alle Trainer der Mannschaft. „Eigener Kader (nur ich)“ gibt es weiter.
  - Changing Teams: Unter „Kader laden“ die Spieler einer Mannschaft übernehmen.
  - Firestore-Regel `team_kader` ist aktiv und geprüft (18.12.): Trainer nur für eigene Mannschaften, ohne Login kein Zugriff. Mit dem Gastkonto in der Mannschaft „Test“ durchgetestet, Probedaten danach gelöscht.
  - Daten: `team_kader/{Mannschaft}` und `team_kader/{Mannschaft}/spiele`. Trainer stehen in `teams/{Mannschaft}.trainerUids`.

- **Spielzeit-Tracker in der Toolbox** (18.12.)
  - Spieluhr, Einsatzminuten pro Spieler, Wechsel per Antippen, Rückgängig, „Pause nachträglich“, Auswertung als Text oder Excel.
  - Läuft weiter, auch wenn die Seite neu geladen wird. Bildschirm bleibt an, solange die Uhr läuft.
  - Kader und Spiel-Archiv (mit Saison-Auswertung und Excel) pro Trainer in der Datenbank. Firestore-Regel `spielzeit` ist aktiv (geprüft 18.12.).

- **Navigation neu** (18.12.)
  - Laptop: Seitenleiste in Gruppen – Übersicht · Planen (Wochenplanung, Kalender, Spieltagsvorbereitung) · Toolbox (Übungssammlung, Videoanalyse, Changing Teams Turnier) · Verwaltung.
  - Umbenannt: Einheiten → Kalender, Periodisierung → Wochenplanung, Changing-Teams → Changing Teams Turnier.
  - „Grafik erstellen“ ist kein eigener Menüpunkt mehr, sondern läuft über „Neue Übung“ in der Übungssammlung (Standard-Abo behält den Punkt).
  - Handy: Leiste unten mit Start, Kalender, Übungen, Turnier und „Mehr“ (alle Bereiche nach Gruppen).
  - Jeder Bereich hat eine eigene Adresse (z. B. `#/kalender`): Zurück-Taste, Neuladen und Lesezeichen funktionieren.
  - Wochenplanung auf dem Handy: Die Kopfbox rutschte über die Inhalte darunter. Sie klebt jetzt nur noch am Laptop oben fest.

- **Kleine Verbesserungen** (18.12.)
  - Changing-Teams: Turnierstand (inkl. laufender Runde) und Spieler-Vorlagen werden pro Trainer in der Datenbank gesichert und sind auf allen Geräten verfügbar. Lokal bleibt eine Kopie für offline. Firestore-Regel `changing_teams` ist aktiv (geprüft 18.12.).
  - Changing-Teams: Beliebig viele benannte Vorlagen pro Trainer. Die feste Liste „SVM U14“ sehen nur noch Superuser. Die alte „Eigene“-Vorlage wird automatisch übernommen.
  - Teilen-Hinweis korrigiert („ohne Konto ansehen, aber nicht bearbeiten“).
  - Barrierefreiheit: Seite als Deutsch markiert, 18 Symbol-Buttons mit Screenreader-Beschriftung.
  - Vereinsfoto: Deckkraft-Regler entfernt, Vorschau zeigt das Foto in voller Stärke.
  - „CSV-Audit“ (Entwickler-Auswertung der Feldnutzung) aus Einheiten und Statistik entfernt.

- **Teilen-Links ohne Gast-Anmeldung** (18.12.)
  - Wer einen Link öffnet, wird nicht mehr automatisch als Gast angemeldet und landet nicht mehr in der App. Die Inhalte sind trotzdem ohne Account sichtbar (getestet: Übung, Einheit).
  - Statt „Zurück zur App“ sehen Besucher ohne Account „Anmelden“.
  - Das Gast-Passwort steht nicht mehr im Code.

### Dezember 2026 (Pull Request #1)

- **Übungssammlung auf dem Handy** (21.12.): Filter hinter einem Knopf „Filter“ (zeigt die Zahl aktiver Filter), Übungen sofort sichtbar. „Filter zurücksetzen“ im ausgeklappten Bereich, Favoriten als Stern.

- **Handy-Kopfzeile** (21.12.): Seitenname oben rechts entfernt (stand direkt darunter noch einmal), Logo mit fester Größe.

- **„Neue Übung“-Formulare vereinheitlicht** (21.12.)
  - Hochladen und Zeichnen haben jetzt dieselben Felder und Namen: Name der Übung, Trainer, Trainingsziel(e), Trainingstyp, Trainingsphase, Spieleranzahl, Spielphase & Unterphasen, Taktische Prinzipien, Methoden & Steuerungsformen, Organisation, Ablauf, Variationsmöglichkeiten, Coachingpunkte.
  - Fehler behoben: Hochladen hat die Spielphase auch als Trainingsphase gespeichert. Hochladen hat jetzt ein eigenes Feld „Trainingsphase“, Zeichnen ein Feld „Methoden“.
  - Filter in der Übungssammlung: „Alle Spielphasen“ / „Alle Trainingsphasen“ statt zweimal „Alle Phasen“, keine Emojis, Beschriftungen auf einer Höhe.

- **Wochenplanung aufgeräumt** (21.12.)
  - Eine Kopfleiste: Mannschaft, Plan-Name mit Zeitraum, Ansicht „Woche | Saison“ und ein Menü „Mehr“ (Woche hinzufügen, Standard-Wochenplan, Plan teilen, Saisonplan drucken, Musterpläne).
  - In der Woche nur noch „Lesen | Bearbeiten“. „Matrix“ war identisch mit „Dokument“ und ist weg.
  - Ein Druck-Knopf pro Ansicht: „Woche drucken / teilen“ in der Woche, „Saisonplan drucken“ im Menü.
  - KW-Auswahl zeigt den Datumsbereich (KW 49 · 30.11.–06.12.). Doppelte KW-Anzeigen und „NLZ Emsland Vorlage“ entfernt.
  - Eine Ebene weniger Rahmen um den Wochenplan, auf dem Handy deutlich kürzerer Kopf.
  - „NLZ Muster“ (überschreibt die Woche mit Beispieldaten) nur noch im Bearbeiten-Modus.

- **Kalender auf dem Handy neu** (20.12.)
  - Startet mit „Termine“: Wochenstreifen (wischen oder Pfeile, Punkte in Mannschaftsfarbe) und darunter die Einheiten der Woche als kompakte Zeilen.
  - Leere Tage werden zusammengefasst, ohne Einheiten in der Woche gibt es Sprünge zur letzten/nächsten Einheit.
  - Ein Tipp auf einen Tag öffnet kein Formular mehr, sondern zeigt den Tag mit „Einheit planen“.
  - Kompakter Kopf (Ansicht, Mannschaft, Zeitraum hinter einem Knopf) und ein runder +-Knopf.
  - In der Monatsansicht führt ein Tipp auf einen Tag zur Terminliste dieses Tages.
  - „Zurück zur Wochendramaturgie“ erscheint nur noch, wenn man wirklich aus der Wochenplanung kommt.
  - Am Computer bleibt alles wie bisher.

- **Kalenderwochen überall richtig** (20.12.)
  - Jede Woche bekommt ihre echte KW aus dem Datum, alle sieben Tage liegen im Bereich Mo–So dieser Woche (z. B. KW 49 = 30.11.–06.12.).
  - Gilt für Wochenplanung, Übersicht, Kalender, Vereinsansicht, Saison-Zeitleiste und geteilte Pläne.
  - Vorlagen kopieren keine Daten und verknüpften Einheiten mehr in alle Wochen.
  - Eine Einheit landet nur noch in der Woche ihres Datums und überschreibt keine anderen Wochen.
  - Übersicht weist darauf hin, wenn für die aktuelle KW noch keine Woche geplant ist.
  - Zeitraum im Plan-Kopf jetzt als 23.11.2026 – 06.12.2026.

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
