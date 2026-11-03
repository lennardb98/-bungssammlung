# Fehlerbehebung: TypeError (teamName.trim is not a function) im Periodisierungstab

Schnelle und vollständige Beseitigung des Laufzeitfehlers beim Öffnen des Periodisierungstabs durch korrekte String-Übergabe an `isTeamAllowed` und defensive Absicherung der Berechtigungsprüfung.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> Die genaue Ursache der Fehlermeldung aus deinem Stack-Trace wurde lokalisiert:

- **Ursache des Fehlers**: In `PeriodizationTab.tsx` (Zeile 2033 & 2034) wurde bei der Filterung der Teams für Trainer mit eingeschränkten Rechten `teams.filter(isTeamAllowed)` aufgerufen. `teams` enthält jedoch Team-Objekte (`{ id, name, ... }`), während `isTeamAllowed` einen String erwartet und `teamName.trim()` aufruft. Dadurch stürzte der Tab mit `TypeError: teamName.trim is not a function` ab.
- **Lösung**:
  1. In `planTeams` wird `t.name` bzw. `p.team` als String an `isTeamAllowed` übergeben (`isTeamAllowed(t.name)` bzw. `isTeamAllowed(p.team)`).
  2. `isTeamAllowed` wird zusätzlich defensiv programmiert: Falls jemals ein Objekt übergeben wird, extrahiert die Funktion automatisch `.name` oder `.team` und fängt `undefined`/`null` sicher ab, sodass ein Crash technisch unmöglich ist.

---

### 1. Overview & Core Concept

- **Betroffene Komponente**: `src/components/PeriodizationTab.tsx`
- **Symptom**: Beim Anklicken des Periodisierungs-Tabs stürzte die App mit einem Fehler in `useMemo` (`hxe/g`, `hxe/Oa`, `hz/Ws.useMemo`) ab.
- **Ziel**: Sofortige Wiederherstellung der vollen Stabilität beim Laden und Anzeigen des Periodisierungstabs für alle Benutzerrollen (Superuser, Admin, Trainer).

---

### 2. User Experience & Visual Design

- Der Periodisierungs-Tab öffnet sich wieder sofort und fehlerfrei.
- Die bereinigte und deduplizierte Mannschaftsauswahl (`planTeams`) bleibt voll erhalten.

---

### 3. Key Product Decisions & Trade-Offs

- **Entscheidung: Mehrschichtige Absicherung (Type-Safety & Runtime-Guard)**:
  - *Gewählter Ansatz*: Sowohl die Aufrufstellen in `planTeams` korrigieren als auch `isTeamAllowed` selbst mit einem Runtime-Guard ausstatten.
  - *Begründung*: Selbst wenn an künftigen Stellen versehentlich ein Objekt an `isTeamAllowed` übergeben wird, stürzt die Anwendung niemals wieder ab.

---

### 4. Technical Architecture & Data Strategy

#### Code-Änderungen in `src/components/PeriodizationTab.tsx`:

1. **Defensive Absicherung von `isTeamAllowed` (ab Zeile 709)**:
```ts
const isTeamAllowed = useCallback((input: any) => {
  if (canSeeAllPeriodizations) return true;
  if (!input) return false;
  const teamName = typeof input === "string" ? input : (input.name || input.team || "");
  if (!teamName || typeof teamName !== "string") return false;
  const norm = teamName.trim().toLowerCase();
  return allowedPeriodizationTeams.some(t => t.trim().toLowerCase() === norm);
}, [canSeeAllPeriodizations, allowedPeriodizationTeams]);
```

2. **Korrektur in `planTeams` (Zeilen 2031–2036)**:
```ts
} else {
  allowedPeriodizationTeams.forEach(t => candidates.push(t));
  teams.forEach(t => {
    if (t.name && isTeamAllowed(t.name)) candidates.push(t.name);
  });
  visiblePlansForUser.forEach(p => {
    if (p.team && isTeamAllowed(p.team)) candidates.push(p.team);
  });
}
```

3. **Verifikation**:
   - `compile_applet` und `lint_applet` (`tsc --noEmit`).
