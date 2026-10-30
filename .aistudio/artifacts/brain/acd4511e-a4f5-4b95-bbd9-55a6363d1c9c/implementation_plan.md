# Rollen- & Rechtebasierte Teambeschränkung in der Periodisierung

Implementierung einer präzisen Berechtigungsprüfung im Periodisierungstab (`PeriodizationTab`) und Startseiten-Cockpit (`LandingPageTab`), sodass Trainer nur diejenigen Mannschaften im Dropdown-Menü sehen und auswählen können, die für sie freigeschaltet sind.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> Basierend auf deinen Antworten im Klärungsdialog:
> 1. **Freigeschaltete Teams**: Normale Trainer sehen ausschließlich ihr eigenes Hauptteam (`profile.team`), zugewiesene Teams (`profile.assignedTeams`) sowie die in der Nutzerverwaltung explizit hinterlegten Teams (`profile.visiblePeriodizationTeams`).
> 2. **Superuser & Admins**: Superuser, Admins und Nutzer mit aktivem Schalter `canSeeAllPeriodizations: true` behalten weiterhin uneingeschränkten Zugriff auf alle registrierten Mannschaften.
> 3. **Option „Alle Mannschaften“**: Bleibt auch für eingeschränkte Trainer erhalten, filtert bzw. aggregiert die Ansicht aber strikt nur über die für diesen Nutzer freigeschalteten Teams (keine Fremdteams).
> 4. **Standard-Auswahl**: Beim Öffnen der Periodisierung wird für den Trainer automatisch sein primäres freigeschaltetes Team ausgewählt.

---

### 1. Overview & Core Concept

- **Problemstellung**: Bislang listete das Mannschafts-Dropdown im Periodisierungstab alle existierenden Teams des Vereins / Systems auf, sodass Trainer auch Pläne anderer Mannschaften ansehen oder anlegen konnten.
- **Lösung**: Konsistente Kopplung des Dropdowns und der Planauswahl an das rollenbasierte Rechtesystem aus `UserProfile` (`canSeeAllPeriodizations`, `visiblePeriodizationTeams`, `assignedTeams`, `team`).
- **Ergebnis**: Trainer sehen nur ihren eigenen sportlichen Bereich. Keine fremden Jahrgänge oder unbefugte Pläne im Auswahlmenü.

---

### 2. Detaillierte Berechtigungslogik

```
                      User öffnet Periodisierung
                                  │
                   Ist Superuser / Admin ODER
                canSeeAllPeriodizations === true ?
                                  │
                 ┌────────────────┴────────────────┐
                Ja                                 Nein
                 │                                  │
         Alle Teams anzeigen                Freigeschaltete Teams ermitteln:
         - profile.team                     - profile.team
         - alle registrierten Teams         - profile.assignedTeams
         - alle Pläne                       - profile.visiblePeriodizationTeams
                 │                                  │
                 ▼                                  ▼
         Volle Teamauswahl                 Gefilterte Teamauswahl
       ("Alle Mannschaften")              ("Alle Mannschaften", aber nur
                                            freigeschaltete Teams gebündelt)
```

---

### 3. Technische Umsetzungsschritte [Abgeschlossen]

1. **`src/components/PeriodizationTab.tsx`** [✓ Erledigt]:
   - Berechtigte Teams ermittelt (`allowedPeriodizationTeams`, `isTeamAllowed`).
   - `planTeams` strikt auf diese berechtigten Teams begrenzt.
   - `visiblePlansForUser` gefiltert, sodass unberechtigte Pläne für eingeschränkte Trainer nicht geladen oder angezeigt werden.
   - Initialzustand und `handleTeamSelectChange`:
     - Wenn Trainer ein bestimmtes Team ausgewählt hat oder "Alle Mannschaften" wählt, werden nur Pläne aus den freigeschalteten Teams geladen/angezeigt.
     - Wenn der Trainer genau 1 Team besitzt, wird direkt dieses Team ausgewählt.
     - Sicherheitsabfragen für direkte Verlinkungen (`targetPlanId`).
   - Starten einer neuen Periodisierung (`handleStartTeamPeriodization`): Zugriffsschutz mit `isTeamAllowed`.
   - Musterpläne-Import auf Admins/Superuser beschränkt.

2. **`src/components/LandingPageTab.tsx`** [✓ Erledigt]:
   - `activePlan` auf die freigeschalteten Teams des eingeloggten Nutzers abgestimmt, damit auch im Startseiten-Cockpit keine fremden Periodisierungspläne geladen werden.

3. **`UserManagement.tsx` & `RolePermissionsManager.tsx`** [✓ Erledigt]:
   - Standardberechtigung für reguläre Trainerrollen synchronisiert (Admins/Cheftrainer sehen standardmäßig alle Pläne; normale Trainer sehen ihre freigeschalteten Teams).

4. **Verifikation & Test** [✓ Erledigt]:
   - `compile_applet`: Erfolgreich kompiliert (0 Fehler).
   - `lint_applet`: TypeScript Type-Check erfolgreich (0 Fehler).
