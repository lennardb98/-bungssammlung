# Verbesserungs- & Ausbauplan für Trainer-Applet

Dieser Plan umfasst die vier wirkungsvollsten Verbesserungen für die praktische Trainingsarbeit, die Belastungssteuerung und die nahtlose Verzahnung von Periodisierung und Platzarbeit.

---

## 1. Smarte Übungsvorschläge passend zum Wochenziel & Leitprinzip

### Aktueller Stand:
In der Einheitenplanung (`SessionsTab`) wählt der Trainer Übungen entweder aus der Gesamtliste oder über manuelle Filter aus. Die bereits in der Wochendramaturgie hinterlegten taktischen Schwerpunkte (Spielphase, Leitprinzip, Tagesschwerpunkt) werden bei der Übungsauswahl noch nicht automatisch als intelligenter Filter vorgeschlagen.

### Geplante Verbesserung:
- Im Übungsauswahl-Dialog erscheint oben ein prominenter Schnellfilter: **„Passend zum aktuellen Wochenziel & Prinzip“**.
- Erkennt das System z. B. Spielphase *„Offensiv / Ballbesitz“* und Leitprinzip *„Tiefe bespielen“*, werden sofort die bestpassenden Übungen priorisiert angezeigt.
- Spart dem Trainer bei jeder Einheit mehrere Klicks und sorgt für eine methodisch saubere Trainingsgestaltung.

---

## 2. Visuelle Belastungssteuerung & NLZ-Rhythmusampel

### Aktueller Stand:
Die physische Belastung (`intensity`) und kognitive Belastung (`cognitiveLoad`) werden in der Tabelle als Text-Badges („Low“, „Medium“, „High“) angezeigt. Eine grafische Belastungskurve über die Wochentage hinweg fehlt.

### Geplante Verbesserung:
- **Belastungs-Mini-Graph & Wochen-Rhythmus:**
  - Oberhalb oder innerhalb der Wochendramaturgie wird eine intuitive Belastungskurve eingeblendet:
    - **MD-4 / MD-3 (Belastungstag):** Kraft & Schnelligkeit / hohe Belastung (Rot/Orange)
    - **MD-2 / MD-1 (Abschluss/Aktivierung):** Taktischer Feinschliff & Spritzigkeit (Gelb/Grün)
    - **MD (Matchday):** Wettkampf (Purpur)
    - **MD+1 (Kompensation/Regeneration):** Ruhetag oder leichtes Auslaufen (Blau/Grün)
  - Frühwarnung bei Fehlplanungen: Erkennt z. B., wenn am Vortag des Spiels (MD-1) irrtümlich eine hohe Belastung (`High`) gewählt wurde, und blendet einen dezenten Hinweis ein.

---

## 3. Kompakter 1-Seiten-Trainingszettel für den Platz (DIN A4 Print/PDF)

### Aktueller Stand:
Der aktuelle PDF-Export umfasst oft mehrere Seiten oder eine tabellarische Detailansicht, die auf dem Platz oder dem Klemmbrett unhandlich sein kann.

### Geplante Verbesserung:
- Neuer Export-Button: **„Trainingszettel (DIN A4 Platz-Format)“**.
- Garantiert auf genau **einer DIN-A4-Seite** im Hoch- oder Querformat:
  - Kopfzeile: Mannschaft, Datum, Wochenziel & Tagesschwerpunkt.
  - Zeitstrahl der Übungen (Aufwärmen, Hauptteil I, Hauptteil II, Schlussform).
  - Taktikskizzen/Spielfeldgrafiken übersichtlich nebeneinander.
  - Die wichtigsten Coachingpunkte und Organisationsdaten (Feldgröße, Bälle, Leibchen) kompakt lesbar.

---

## 4. Nahtloser Transfer: Spieltagsanalyse -> Nächstes Wochenziel

### Aktueller Stand:
Nach dem Spieltag (`MatchdayPrepTab` bzw. Sektion H im Cockpit) erfasst das Trainerteam die Erkenntnisse („Was müssen wir verbessern?“). Um dieses Thema in der Folgewoche zum Wochenziel zu machen, muss der Text bisher manuell neu eingegeben werden.

### Geplante Verbesserung:
- Ein Button **„Als Wochenziel für nächste KW übernehmen“** direkt in der Evaluation.
- Überträgt die formulierten Trainingsschwerpunkte automatisch in das `learningGoal` der Folgewoche.
- Schließt den Entwicklungs-Kreislauf: Spieltag -> Erkenntnis -> Wochenplanung -> Trainingseinheit.

---

## Umsetzungsschritte

1. **Phase 1 (Smarte Übungsvorschläge):** Anbindung der Übungsauswahl in `SessionsTab` an die aktuellen Dramaturgie-Schwerpunkte.
2. **Phase 2 (Visuelle Belastungsampel):** Integration der Rhythmus- und Belastungsanzeige in die Wochendramaturgie-Tabelle und das Cockpit.
3. **Phase 3 (Kompakter DIN-A4 Platzdruck):** Spezielles 1-Seiten-Drucktemplate mit Spielfeldskizzen.
4. **Phase 4 (Transfer Matchday -> Folgewoche):** 1-Klick-Übernahme der Spieltagserkenntnisse.
