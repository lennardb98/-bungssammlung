# UI & UX Konsolidierung, Bereinigung & Icon-Harmonisierung

Umfassende Bereinigung überflüssiger Textblöcke, Straffung redundanter Buttons, Harmonisierung aller Aktions-Icons (insbesondere für Teilen, Exportieren und Bearbeiten) sowie Vereinheitlichung der Navigation mit direkter Integration des Uploads in die Übungssammlung.

---

### User Review & Critical Decisions

> [!IMPORTANT]
> Alle zentralen Weichenstellungen basieren auf deinen Rückmeldungen:
> 1. **Icon-Harmonisierung**:
>    - **Teilen-Aktion**: Bisher wurde im Periodisierungstab das `Link2`-Icon verwendet, während im Einheiten- und Übungs-Tab `Share2` genutzt wurde. Dies wird app-weit einheitlich auf `Share2` mit konsistentem Label ("Teilen" / "Per Link teilen") und einheitlicher Akzentfarbe standardisiert.
>    - **Export- & Druck-Icons**: Einheitliche Verwendung von `Printer` bzw. `Download` über alle Tabs hinweg (Periodisierung, Einheiten, Übungen).
>    - **Standard-Aktions-Icons**: Durchgängige Vereinheitlichung für Bearbeiten (`Pencil`), Kopieren (`Copy`), Löschen (`Trash2`) und Schließen (`X`).
> 2. **Veraltete Hilfetexte & Banner**:
>    - Entfernen statischer, raumgreifender Erklär-Kästen (z. B. der violett-grüne "Technisch-Taktischer Periodisierungs-Planer (Manueller Export)"-Banner und der permanente iframe-Druckhinweis).
>    - Kürzung von redundanten Füllsätzen und statischen Beschreibungen.
> 3. **Redundante Buttons auflösen**:
>    - Im Periodisierungstab: Beibehalten des Haupt-Buttons `+ Weitere Woche planen` oben rechts; Entfernen des doppelten `Neue Woche`-Buttons in der Tabellenleiste.
>    - In der Einheitenplanung: Beibehalten eines einzigen, prominenten `Zurück zur Wochendramaturgie`-Buttons (Entfernen des doppelten Buttons im Karten-Header).
>    - In der Sidebar: Zusammenfassung doppelter Feedback-Links zu einer sauberen Menü-Aktion.
> 4. **Navigation & Upload-Bündelung**:
>    - Labels vereinheitlichen: Immer "Übungssammlung" und "Nutzerverwaltung" (in Desktop und Mobile gleich).
>    - Upload-Funktion aus der Sidebar entfernen und direkt als "Übung hochladen"-Button in den Header der "Übungssammlung" integrieren.

---

### 1. Overview & Core Concept

- **Ziel**: Eine moderne, ruhige und professionelle Arbeitsumgebung für Trainer ohne Klick-Zweifel, ohne uneinheitliche Icons und ohne überflüssige Textblöcke.
- **Wirkung**: Mehr vertikaler Platz für Trainingsdaten, einheitliche visuelle Signalsprache (gleiche Funktion = gleiches Icon) und ein klares Menü.

---

### 2. Detaillierte Icon- & Button-Harmonisierungsmatrix

| Funktion | Bisheriger Zustand (uneinheitlich) | Neuer einheitlicher Standard | Betroffene Tabs |
| :--- | :--- | :--- | :--- |
| **Link / Teilen** | `Link2` in Periodisierung vs. `Share2` in Einheiten & Übungen | **`Share2`** (mit einheitlicher Akzentuierung & Tooltip) | `PeriodizationTab`, `SessionsTab`, `BrowseTab` |
| **Drucken / PDF** | `FileDown`, `Printer`, `Download` vermischt | **`Printer`** für Direktdruck & **`Download`** für Datei-Export | `PeriodizationTab`, `SessionsTab`, `BrowseTab` |
| **Bearbeiten** | `Edit`, `Pencil`, `Edit3` gemischt | **`Pencil`** mit konsistenter 16px/18px Skalierung | Alle Tabs & Modals |
| **Kopieren / Duplizieren** | `Copy`, teils ohne Icon | **`Copy`** mit einheitlichem `(Kopie)`-Workflow | `BrowseTab`, `SessionsTab`, `PeriodizationTab` |
| **Neue Woche planen** | 2 Buttons (`+ Weitere Woche planen` + `Neue Woche`) | **Ein primärer Button** oben im Kontrollbalken | `PeriodizationTab` |
| **Zurück zur Woche** | 2 identische Buttons über der Karte & im Header | **Ein strukturierter Zurück-Button** mit KW-Badge | `SessionsTab` |

---

### 3. User Experience & Visual Design

#### A. Periodisierung (`PeriodizationTab.tsx`)
- **Banner-Entfernung**: Löschen des blockierenden "Sync Status Banners" und des iframe-Printhinweises.
- **Top Controls**: Klar gegliederte Leiste mit Mannschaftsauswahl, Wochenanzahl und dem primären `+ Weitere Woche planen`-Button.
- **Icon-Standard**: Umstellung des Teilen-Buttons von `Link2` auf `Share2`. Vereinheitlichung des PDF/Druck-Buttons.
- **Tabellen-Header**: Entfernung des redundanten zweiten "Neue Woche"-Buttons. Die Ansichtsumschaltung (Cockpit, Tabelle, Direkt-Editieren) erhält mehr Atemraum.

#### B. Einheiten-Planer (`SessionsTab.tsx`)
- **Header & Navigation**: Konsolidierung der Zurück-Buttons auf eine einzige saubere Aktionsleiste mit KW-Kontext.
- **Icon-Standard**: Sicherstellen, dass die Teilen-Aktion identisch wie in der Periodisierung mit `Share2` und einheitlichem Feedback dargestellt wird.
- **Beschreibungen**: Straffung der Unterzeilen bei Neuanlage und Bearbeitung.

#### C. Übungssammlung & Upload (`BrowseTab.tsx` & `App.tsx`)
- **Aktionsleiste**: Neben "Neue Übung erstellen" (öffnet Designer) erscheint der Button **"Übung hochladen"**.
- **Integrierter Upload-Dialog**: Klick auf "Übung hochladen" öffnet das Upload- und Optimierungsformular direkt als modaler Dialog. Der separate Reiter "Hochladen" in der Sidebar entfällt.
- **Icon-Standard**: Teilen-Icon als `Share2` mit konsistentem Hover- und Klick-Verhalten.

#### D. Sidebar & App-Rahmen (`App.tsx`)
- Einheitliche Beschriftung: "Übungssammlung" statt "Sammlung", "Nutzerverwaltung" statt "Nutzer".
- Entfernen des verwaisten "Hochladen"-Menüpunkts.
- Reduktion der Feedback-Links in der Sidebar-Fußzeile auf einen einzigen, klaren Eintrag.

---

### 4. Technical Architecture & System Layout

```
┌────────────────────────────────────────────────────────────────────────┐
│                        App Navigation / Sidebar                        │
│   Übersicht · Übungssammlung · Einheiten · Periodisierung · Designer   │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
         ┌─────────────────────────┴─────────────────────────┐
         ▼                                                   ▼
┌───────────────────────────────────┐       ┌───────────────────────────────────┐
│     Übungssammlung (BrowseTab)    │       │     Periodisierung & Cockpit      │
│  ┌─────────────────────────────┐  │       │  ┌─────────────────────────────┐  │
│  │ Aktionen:                   │  │       │  │ Aktionen:                   │  │
│  │ [Zeichnen]  [Hochladen]     │  │       │  │ [Team-Wahl] [+ Neue Woche]  │  │
│  │ [Share2] Teilen             │  │       │  │ [Share2] Teilen             │  │
│  └─────────────────────────────┘  │       │  │ [Printer] Druck/PDF         │  │
│  - Integrierter Upload-Modal      │       │  └─────────────────────────────┘  │
│  - Keine überflüssigen Hilfetexte │       │  - Keine doppelten Buttons        │
└───────────────────────────────────┘       └───────────────────────────────────┘
```

---

### 5. Konkrete Umsetzungsschritte

1. **`src/components/PeriodizationTab.tsx`**:
   - Icon von `Link2` auf `Share2` umstellen.
   - Doppelte "Neue Woche"-Buttons entfernen.
   - Große statische Banner (Sync-Status und iframe-Druckhinweis) entfernen.
   - Fülltexte entschlacken.
2. **`src/components/SessionsTab.tsx`**:
   - Doppelte "Zurück zur Wochendramaturgie"-Buttons zu einem sauberen Aktions-Button konsolidieren.
   - Teilen-Icon und Modal-Aktionen angleichen (`Share2`).
3. **`src/components/BrowseTab.tsx`**:
   - Button "Übung hochladen" mit `UploadCloud`-Icon im Header integrieren.
   - Upload-Modal mit Bild-Upload, Details und optionaler KI-Optimierung einbinden.
   - Icons für Teilen (`Share2`), Bearbeiten (`Pencil`) und Drucken angleichen.
4. **`src/App.tsx`**:
   - "Hochladen" aus der Sidebar und dem Mobile-Menü entfernen.
   - Bezeichnungen auf "Übungssammlung" und "Nutzerverwaltung" vereinheitlichen.
   - Doppelte Feedback-Buttons bereinigen.
5. **Verifikation**:
   - `compile_applet` und `lint_applet` ausführen.
   - Optische und funktionale Prüfung aller Tabs und Buttons.
