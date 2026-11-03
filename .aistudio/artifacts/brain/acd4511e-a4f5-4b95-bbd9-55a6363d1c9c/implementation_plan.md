# Überarbeiteter Plan: Exklusive Tagestyp-Führung in der Wochendramaturgie

Beseitigung unkontrollierter Statuswechsel (Matchday, Training, Frei) bei voller Beibehaltung der einfachen Einheitenplanung ohne zusätzliches Auswahlfeld.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> Folgende Anpassungen wurden auf Basis deiner Rückmeldung eingearbeitet:

- **Entscheidung 1 (Kein Auswahlfeld in der Einheitenplanung)**: Die Einheitenplanung bleibt schlank und fokussiert. Es wird **kein** neues Auswahlfeld für den Tagestyp in die Einheitenplanung eingefügt. Die Steuerung von Tagestypen (`⚽ Training`, `🏆 Spieltag / Matchday`, `🧘 Frei / Ruhetag`) verbleibt **exklusiv in der Wochendramaturgie**.
- **Entscheidung 2 (Impliziter Trainingstag & Schutz von Matchdays)**: 
  - Eine geplante Einheit bedeutet implizit, dass gearbeitet/trainiert wird.
  - Wenn ein Tag in der Wochendramaturgie vom Trainer als **Matchday (🏆 Spieltag)** deklariert wurde, bleibt er ein Spieltag – die fehlerhafte Wort-Erkennung (`includes("spiel")`) wird restlos gelöscht, sodass eine Trainingsnotiz wie *„Passspiel“* oder *„Abschlussspiel“* einen Spieltag nicht mehr verfälschen kann.
- **Entscheidung 3 (Verhalten bei Ruhetagen)**: Wenn für einen Tag, der in der Wochendramaturgie als `Frei / Ruhetag` markiert ist, eine Einheit gespeichert wird, wird der Trainer über das bestehende Konflikt-Modal gefragt, ob der Ruhetag in der Wochendramaturgie auf Training umgestellt oder der Ruhetag beibehalten werden soll.

---

### 1. Overview & Core Concept

- **Problemstellung**: In `lib/db.ts` und `src/lib/periodizationRecovery.ts` prüfte das System bisher bei jedem Speichern einer Einheit:
  ```ts
  const isMatch = titleLower.includes("spiel") || ...
  ```
  Da fast jede Fußballübung das Wort „spiel“ enthält (*Passspiel, Spielformen, Positionsspiel*), wurde der Tag in der Wochendramaturgie jedes Mal automatisch und unkontrolliert auf `match` (Spieltag) umgestellt.
- **Lösung**:
  - Die Wochendramaturgie ist die **alleinige und führende Quelle** für den Tagestyp (`type: "training" | "match" | "rest"`).
  - Beim Speichern einer Trainingseinheit wird der Tagestyp der Wochendramaturgie respektiert: War der Tag bereits `training` oder `match`, bleibt er genau das.
  - Die Keyword-Heuristik wird vollständig entfernt.

---

### 2. User Experience & Visual Design

- **Einheitenplanung (`SessionsTab.tsx`)**:
  - Bleibt optisch und funktional exakt so sauber und aufgeräumt wie bisher. Kein störendes oder redundantes Typ-Dropdown.
  - Beim Speichern an einem als `Frei` deklarierten Tag schützt das Abgleich-Modal vor versehentlichem Überschreiben des Ruhetags.
- **Wochendramaturgie (`NLZWeeklyPlanCockpit.tsx`)**:
  - Behält das bewährte Tagestyp-Auswahlmenü in der Kopfzeile (`⚽ TE`, `🏆 MD`, `🧘 Frei`).
  - Absolute Stabilität: Änderungen des Trainers an den Tagestypen in der Wochendramaturgie bleiben dauerhaft fest gespeichert.

---

### 3. Key Product Decisions & Trade-Offs

- **Entscheidung: Trennung von Inhalten und Tagestyp-Metadaten**:
  - *Gewählter Ansatz*: Die Wochendramaturgie definiert die strukturelle Architektur der Woche (wann ist Match, wann ist Frei, wann ist Training). Die Einheitenplanung füllt die Trainingstage mit konkreten Übungen, Inhalten und Zeiten.
  - *Begründung*: Trainer wollen beim Entwerfen einer Trainingseinheit nicht jedes Mal aufs Neue ankreuzen müssen, ob es ein Trainingstag ist – das ist durch die Einheit selbst bereits impliziert.
- **Entscheidung: Beseitigung aller `includes("spiel")`-Filter**:
  - *Gewählter Ansatz*: Vollständiges Löschen jeglicher heuristischer Texterkennung zur Typ-Ermittlung.
  - *Begründung*: Beseitigt zu 100 % die Ursache für das bisherige unkontrollierte Umspringen.

---

### 4. Technical Architecture & Data Strategy

#### Datenfluss & Verantwortlichkeiten

```
┌─────────────────────────────────────────────────────────────┐
│                    Wochendramaturgie                        │
│            (NLZWeeklyPlanCockpit.tsx)                       │
│  - Einziger Ort für Tagestyp-Definition (TE, MD, Frei)      │
│  - Trainer bestimmt die Wochenstruktur                      │
└──────────────────────────────┬──────────────────────────────┘
                               │
            ┌──────────────────┴──────────────────┐
            ▼                                     ▼
┌───────────────────────────────┐   ┌─────────────────────────┐
│     lib/db.ts Synchronisation │   │  Einheitenplanung       │
│  - Bewahrt day.type           │   │  (SessionsTab.tsx)      │
│  - KEINE Text-Heuristik mehr  │◄──┤  - Plant Übungen/Ziele  │
│  - Bei 'rest': Konflikt-Check │   │  - Kein Typ-Auswahlfeld │
└───────────────────────────────┘   └─────────────────────────┘
```

#### Konkrete Anpassungen im Code:
1. **`lib/db.ts` (`syncSessionToPeriodizationDay`)**:
   - Zeilen 1232–1243: Vollständiges Löschen der `isMatch`-Textanalyse (`titleLower.includes("spiel")`).
   - Wenn der Tag in der Wochendramaturgie `match` ist, bleibt er `match`.
   - Wenn der Tag `training` ist, bleibt er `training`.
   - Wenn der Tag `rest` ist und eine Einheit synchronisiert wird, übernimmt er `training` nur bei Bestätigung über den Konfliktdialog.
2. **`src/lib/periodizationRecovery.ts`**:
   - Zeilen 240 und 838: Löschen der `includes("spiel")`-Heuristik, damit auch die manuelle Notfall-Wiederherstellung keine Tage mehr verfälscht.
3. **`src/components/SessionsTab.tsx`**:
   - **Kein** neues Tagestyp-Auswahlfeld im UI.
   - Schärfung des bestehenden Konflikt-Dialogs, falls eine Einheit an einem Ruhetag (`type: "rest"`) angelegt wird.
4. **Verifikation**:
   - Durchlauf von `compile_applet` und `lint_applet` (`tsc --noEmit`).
