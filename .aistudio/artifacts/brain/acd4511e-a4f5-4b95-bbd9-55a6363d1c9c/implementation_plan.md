# Bereinigung doppelter Mannschaften & Absicherung der Tagestypen

Beseitigung doppelter Teameinträge (U19) in Firestore und allen Dropdown-Menüs sowie dauerhafte Verhinderung unabsichtlicher Matchday-Statuswechsel.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> Basierend auf deinen Antworten werden folgende Maßnahmen umgesetzt:

- **Entscheidung 1 (Team-Deduplizierung & DB-Bereinigung)**: 
  - Die `teams`-Collection in Firestore wird automatisch bereinigt: Bei Teams mit identischem oder nur durch Leerzeichen abweichendem Namen (z. B. `"U19"` vs. `"U19 "`) werden Duplikate zusammengeführt.
  - `saveTeam` in `lib/db.ts` prüft vor jedem Neuanlegen case-insensitiv und getrimmt (`trim().toLowerCase()`), um doppelte Einträge in Zukunft unmöglich zu machen.
  - Alle Dropdowns in der gesamten App (`SessionsTab`, `PeriodizationTab`, `UserProfileModal`, `UserManagement`) deduplizieren Teamauswahlen strikt und getrimmt.
- **Entscheidung 2 (Entfernung der unabsichtlichen Klick-Umschalter)**:
  - Die versteckten Klick-Schaltflächen (`handleCycleDayType`), die bei Berührung sofort von *Training* auf *Matchday* umspringen, werden in der Wochendramaturgie-Tabelle und in den Tages-Karten restlos entfernt.
  - Tagestypen können nur noch bewusst und gezielt über ein festes Menü (`<select>`) gewählt werden.
- **Entscheidung 3 (Kalenderansicht & Zukunftsabsicherung)**:
  - In `VereinsAdminCalendarView.tsx` wird die verbliebene `includes("spiel")`-Anzeigeheuristik gelöscht, die Trainingsschwerpunkte wie *Passspiel* fälschlicherweise als Matchday im Kalender angezeigt hat.
  - Bestehende Planungsdaten bleiben unangetastet; alle zukünftigen Speicherungen und Interaktionen sind gegen Statusverfälschungen abgesichert.

---

### 1. Overview & Core Concept

- **Problem 1 (Doppelte U19)**:
  In Firestore existierten mehrere Team-Dokumente für `"U19"` (oder mit trailing whitespace `"U19 "`). Da `ComboboxInput` in `SessionsTab.tsx` die Daten ungefiltert darstellte (`options={teams.map(t => t.name)}`) und `PeriodizationTab.tsx` ein whitespace-sensitives `new Set` verwendete, tauchte "U19" mehrfach auf.
- **Problem 2 (Zufälliger Matchday)**:
  1. In `NLZWeeklyPlanCockpit.tsx` war das Status-Badge auf jedem Wochentagskopf als unscheinbarer Klick-Button (`handleCycleDayType`) verdrahtet. Jeder versehentliche Klick oder Touch auf mobilen Geräten schaltete die Einheit sofort von *Training* auf *Matchday* um.
  2. Im Vereinskaleder (`VereinsAdminCalendarView.tsx`) existierte noch eine Textabfrage `schwerpunktLower.includes("spiel")`, die jede Übung mit "Spiel" im Namen visuell als Matchday darstellte.

---

### 2. User Experience & Visual Design

- **Team-Dropdowns (`SessionsTab.tsx`, `PeriodizationTab.tsx`, etc.)**:
  - Jede Mannschaft erscheint garantiert exakt **ein einziges Mal**, alphabetisch sauber sortiert, ohne Leerzeichenfehler.
  - Neue Mannschaften werden beim Tippen automatisch bereinigt und dedupliziert.
- **Wochendramaturgie (`NLZWeeklyPlanCockpit.tsx`)**:
  - **Kein versehentliches Umschalten mehr**: Das Tagestyp-Badge (`⚽ TE`, `🏆 MD`, `🧘 Frei`) ist eine reine Statusanzeige und kein triggerbarer Schnellwechsel-Knopf mehr.
  - Zur gezielten Änderung steht dem Trainer in der Spaltenansicht und Detailkarte ein klares, eindeutiges Dropdown-Menü zur Verfügung.
- **Vereins-Kalender (`VereinsAdminCalendarView.tsx`)**:
  - Trainingseinheiten mit Titeln wie *„Passspiel“* oder *„Spielform“* werden korrekt und zuverlässig mit dem grünen Trainings-Badge dargestellt und nicht mehr als roter Matchday.

---

### 3. Key Product Decisions & Trade-Offs

- **Entscheidung: Deduplizierung an der Wurzel (DB & UI)**:
  - *Gewählter Ansatz*: Sowohl die Schreiblogik (`saveTeam`), als auch eine einmalige Bereinigungsfunktion in Firestore sowie alle UI-Dropdowns werden abgesichert.
  - *Begründung*: UI-Filter allein würden das Problem in der Datenbank belassen; DB-Logik allein schützt nicht vor historischen Altlasten. Beides zusammen garantiert 100 % Konsistenz.
- **Entscheidung: Streichen von `handleCycleDayType`**:
  - *Gewählter Ansatz*: Verzicht auf das "Durchklicken" per Klick auf die Kopfzeile.
  - *Begründung*: Die Bequemlichkeit eines 1-Klick-Wechsels stand in keinem Verhältnis zu den gravierenden Fehlern durch versehentliche Klicks beim Navigieren oder Scrollen.

---

### 4. Technical Architecture & Data Strategy

#### Datenfluss & Bereinigungs-Architektur

```
┌────────────────────────────────────────────────────────┐
│             Firestore 'teams' Collection               │
│   - Automatische Deduplizierung bei Abruf              │
│   - Bereinigung doppelter Dokumente (z. B. "U19")      │
└──────────────────────────┬─────────────────────────────┘
                           │
             ┌─────────────┴─────────────┐
             ▼                           ▼
   ┌───────────────────┐       ┌───────────────────┐
   │  Einheitenplanung │       │ Wochendramaturgie │
   │  (SessionsTab)    │       │ (Periodization)   │
   │  - canonical Map  │       │ - canonical Map   │
   │  - clean options  │       │ - clean options   │
   └───────────────────┘       └───────────────────┘
```

#### Konkrete Anpassungen im Code:

1. **`lib/db.ts`**:
   - `saveTeam`: Prüfen, ob bereits ein Team mit `cleanName = name.trim().toLowerCase()` existiert. Falls ja, bestehende ID zurückgeben.
   - `cleanupDuplicateTeams`: Funktion, die doppelte Team-Dokumente in Firestore konsolidiert.
   - `subscribeToTeams`: Liefert nach Namen getrimmte und case-insensitiv deduplizierte Teams an alle Listener zurück.
2. **`src/components/SessionsTab.tsx`**:
   - Zeile 2080 (`uniqueTeams`) und Zeile 2303 (`options` in `ComboboxInput`): Strikte Normalisierung mit `.trim()` und deduplizierter Map.
3. **`src/components/PeriodizationTab.tsx`**:
   - Zeile 2026 (`planTeams`) und Zeile 4893: Normalisierung mit `.trim()` und Filterung über Case-Insensitive Set.
4. **`src/components/NLZWeeklyPlanCockpit.tsx`**:
   - Zeilen 3606–3622 und Zeilen 2798–2811: Entfernen des `handleCycleDayType`-Click-Handlers auf den Status-Badges.
   - Tagestyp wird ausschließlich über das explizite Dropdown-Menü gesteuert.
5. **`src/components/VereinsAdminCalendarView.tsx`**:
   - Zeile 405: Entfernen der fehlerhaften Heuristik `schwerpunktLower.includes("spiel")`.
6. **Verifikation**:
   - `compile_applet` und `lint_applet` (`tsc --noEmit`).
