# Strikte 1:1-Feldtrennung: Trainingsziele vs. Notizen

Vollständige Entkopplung von Trainingszielen (`learningGoal`, `dailyGoal`, `focus`) und Notizen (`notes`). Notizen werden niemals mehr als Ziel in der Periodisierung angezeigt oder überschrieben.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> Die genaue Ursache für das Auftauchen von Notizen als Ziel wurde lokalisiert:

- **Ursache**: 
  1. In `NLZWeeklyPlanCockpit.tsx` (Zeile 3679 & 3683) hatte das Tabellenfeld *„Trainingsziel“* einen Fallback auf Notizen (`value={... || day.notes || ""}`) und schrieb bei jeder Tastatureingabe den Wert in **alle** Felder gleichzeitig: `{ notes: val, learningGoal: val, dailyGoal: val, focus: val }`.
  2. Im Notizfeld der Tageskarten (Zeile 2983 & 2989) passierte das Umgekehrte: Freie Notizen wurden in `notes`, `focus` und `learningGoal` geschrieben.
  3. Bei leerem Trainingsziel zeigte die Tabelle dadurch automatisch die Einheiten-Notizen (z. B. *"Treffpunkt 18 Uhr"*) in der Ziel-Zeile an und speicherte sie beim nächsten Klick dauerhaft als Ziel ab.
- **Lösung**:
  - **Striktes 1:1-Mapping**: 
    - *Trainingsziel* liest und schreibt **ausschließlich** `learningGoal`, `dailyGoal`, `focus`.
    - *Notizen* liest und schreibt **ausschließlich** `notes`.
  - Alle Quer-Fallbacks (`|| day.notes` beim Ziel und `|| day.learningGoal` bei den Notizen) werden restlos entfernt.

---

### 1. Overview & Core Concept

- **Problemstellung**: Trainer bemerkten, dass organisatorische Einheitennotizen plötzlich als taktisches Tagesziel in der Periodisierung auftauchten.
- **Lösung**: Saubere und isolierte Feldtrennung in der Benutzeroberfläche (`NLZWeeklyPlanCockpit.tsx`, `SessionsTab.tsx`) sowie in der Daten-Synchronisation (`lib/db.ts`).

---

### 2. User Experience & Visual Design

- **Wochendramaturgie – Tabelle (`NLZWeeklyPlanCockpit.tsx`)**:
  - Zeile 2 *„Trainingsziel“*: Zeigt nur noch echte Trainingsziele an. Bleibt das Ziel leer, steht dort der neutrale Platzhalter `"Trainingsziel..."` – **keine** Einheiten-Notizen mehr.
- **Wochendramaturgie – Tageskarten**:
  - Das freie Notizfeld speichert ausschließlich in `day.notes` und berührt das taktische Tagesziel nicht.
  - Das Trainingsziel-Feld speichert ausschließlich in `day.learningGoal` / `day.dailyGoal` / `day.focus` und berührt die Notizen nicht.

---

### 3. Key Product Decisions & Trade-Offs

- **Entscheidung: Keine Quer-Fallbacks zwischen inhaltlich fremden Feldern**:
  - *Gewählter Ansatz*: Ein Notizfeld darf niemals als Fallback für ein Trainingsziel herhalten, und ein Trainingsziel darf niemals ein Notizfeld befüllen.
  - *Begründung*: Trainingsziele sind sportlich-taktische Vorgaben (z. B. *"Verhalten bei Ballverlust"*), während Notizen organisatorisch sind (z. B. *"Hütchen mitnehmen"*). Eine Vermischung zerstört die Qualität der Trainingsdaten.

---

### 4. Technical Architecture & Data Strategy

#### Feld-Zuordnung

```
┌─────────────────────────────────┐       ┌─────────────────────────────────┐
│        Einheitenplanung         │       │        Wochendramaturgie        │
│          (SessionsTab)          │       │         (Cockpit Tab)           │
├─────────────────────────────────┤       ├─────────────────────────────────┤
│ session.learningGoal            │ ◄───► │ day.learningGoal / day.dailyGoal│
├─────────────────────────────────┤       ├─────────────────────────────────┤
│ session.notes                   │ ◄───► │ day.notes                       │
├─────────────────────────────────┤       ├─────────────────────────────────┤
│ session.athleticNotes           │ ◄───► │ day.athletics                   │
├─────────────────────────────────┤       ├─────────────────────────────────┤
│ session.goalkeeperNotes         │ ◄───► │ day.goalkeeper                  │
└─────────────────────────────────┘       └─────────────────────────────────┘
          ▲                                         ▲
          └──────── Keine Quer-Verbindungen ────────┘
```

#### Konkrete Anpassungen im Code:

1. **`src/components/NLZWeeklyPlanCockpit.tsx`**:
   - Zeile 3679: Fallback `|| day.notes` entfernen:
     ```tsx
     value={day.learningGoal || day.dailyGoal || day.focus || ""}
     ```
   - Zeile 3683: Notizen nicht mehr mit dem Ziel überschreiben:
     ```tsx
     handleUpdateDay(idx, { learningGoal: val, dailyGoal: val, focus: val });
     ```
   - Zeile 2983 & 2987–2993: Freies Notizfeld strikt auf `day.notes` begrenzen:
     ```tsx
     value={day.notes || ""}
     // onChange nur:
     copy[idx] = { ...copy[idx], notes: val };
     ```
2. **`lib/db.ts`**:
   - In `syncSessionToPeriodizationDay` (Zeile 1237):
     ```ts
     const effectiveGoal = sessionData.learningGoal !== undefined
       ? sessionData.learningGoal
       : (sessionData.focus !== undefined ? sessionData.focus : (d.learningGoal || d.dailyGoal || d.focus || ""));
     ```
     Sicherstellen, dass `notes` ausschließlich `sessionData.notes` übernimmt und niemals in `effectiveGoal` einfließt.
   - In `syncPeriodizationDayToSessions`:
     `updates.learningGoal` übernimmt nur `day.learningGoal || day.dailyGoal || day.focus || ""`.
     `updates.notes` übernimmt nur `day.notes || ""`.
3. **Verifikation**:
   - `compile_applet` und `lint_applet` (`tsc --noEmit`).
