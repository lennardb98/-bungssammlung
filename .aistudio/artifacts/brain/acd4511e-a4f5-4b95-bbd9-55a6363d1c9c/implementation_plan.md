# UI-Bereinigung, Team-Restriktion für Admins & Feature-Integration

Dieser Plan adressiert direkt die gewünschte Beschränkung der Periodisierungspläne für Admins/Vereinsadmins sowie die Bereinigung redundanter UI-Elemente und ungenutzter Buttons.

---

## 1. Kern-Änderung: Periodisierungsplan-Sichtbarkeit für Admins & Vereinsadmins

### Ausgangslage
- Aktuell sehen `admin` und `vereinsadmin` standardmäßig alle Periodisierungspläne aller Mannschaften im Dropdown-Menü, während `trainer` bereits sauber auf ihr eigenes Team sowie freigeschaltete Mannschaften eingeschränkt sind.

### Geplante Lösung
- **Einheitliche Rechteprüfung (`PeriodizationTab.tsx`, `LandingPageTab.tsx`, `UserManagement.tsx`)**:
  - Weder `admin` noch `vereinsadmin` sehen standardmäßig alle Periodisierungspläne.
  - Zugriff auf alle Pläne (`canSeeAllPeriodizations === true`) hat standardmäßig ausschließlich der System-`superuser`, es sei denn, einem Nutzer wird in der Nutzerverwaltung explizit `"Alle Pläne"` zugewiesen.
  - Standardmäßig gilt für `admin`, `vereinsadmin`, `cheftrainer` und `trainer`:
    - Sichtbar sind **nur** das eigene Team (`profile.team`), zugewiesene Teams (`profile.assignedTeams`) sowie die in der Nutzerverwaltung freigeschalteten Teams (`profile.visiblePeriodizationTeams`).
- **Dropdown-Anzeige**:
  - Im Dropdown-Menü der Periodisierung werden nur die für den jeweiligen Admin/Vereinsadmin freigeschalteten Mannschaften aufgeführt.
  - Die Option `"Alle Mannschaften"` bündelt analog zu den Trainern ausschließlich die freigeschalteten Teams.
- **Nutzerverwaltung (`UserManagement.tsx` & `RolePermissionsManager.tsx`)**:
  - In der Tabelle zeigt die Spalte für Periodisierungspläne bei Admins und Vereinsadmins standardmäßig `"Gewählte Mannschaften"` mit dem MultiSelectDropdown für Teams.
  - Der Standard-Wert für `canSeeAllPeriodizations` wird auch in den Rollen-Standards auf `false` gesetzt.

---

## 2. UI-Bereinigung: Redundante Buttons & veraltete Funktionen

1. **Einheiten-Planer (`SessionsTab.tsx`)**:
   - Entfernen des doppelten äußeren Zurück-Buttons `#btn-back-to-wochendramaturgie-top`, da direkt darunter das Kontext-Banner bereits den Zurück-Button mit KW- und Tagesbezeichnung enthält.
2. **Periodisierungsplan (`PeriodizationTab.tsx`)**:
   - Entfernen des redundanten Buttons `"Neue Woche anhängen"` aus der unteren schwebenden Aktionsleiste. Das Hinzufügen weiterer Wochen ist bereits prominent und sticky im Kopfbereich über `+ Weitere Woche planen` gelöst.
   - Die Fußleiste wird fokussiert auf `"Änderungen speichern"` und den schnellen Plan-Export.
3. **Moderne Inline-Rückmeldung statt Browser-Alert**:
   - Beim Kopieren des Freigabelinks im Teilen-Modal wird `window.alert("Direkt-Link wurde kopiert!")` durch einen animierten Inline-Status (`<Check className="text-emerald-500" /> Link kopiert!`) ersetzt.
4. **Icon-Harmonisierung**:
   - Vereinheitlichung auf `<Share2 />` für Freigabe- und Teilen-Aktionen.
   - Vereinheitlichung auf `<Printer />` für Druckansichten und `<Download />` bzw. `<FileDown />` für Dateien.
5. **Code-Bereinigung**:
   - Entfernen veralteter Modal-States (`isCreateModalOpen`, `newPlanTitle`, etc.) aus alten Plan-Erstellungsdialogen zugunsten des kanonischen 1-Klick-Teammodells.

---

## 3. Feature-Integration: Spieltagsvorbereitung für Trainer öffnen

- **`src/App.tsx`**:
  - Die Komponente `MatchdayPrepTab` (Kabinenbesprechung, Spieltagsuhr, Phasen-Timeline und Taktiktafel) war bisher fälschlicherweise auf `isSuperuser` beschränkt.
  - Freigabe für alle Trainer, Cheftrainer und Admins in Desktop- und Mobile-Navigation.

---

## 4. Bestätigung & Umsetzung

Klicke auf **Proceed**, um diese Anpassungen direkt im Code umzusetzen und zu verifizieren.
