import { TrainingSession } from "@/types";

export interface FieldAuditResult {
  key: string;
  label: string;
  category: string;
  totalSessions: number;
  filledCount: number;
  filledPct: number;
  emptyCount: number;
  emptyPct: number;
  defaultValueDescription: string;
  defaultCount: number;
  defaultPct: number;
  userInputCount: number;
  userInputPct: number;
  min: number | string;
  max: number | string;
  median: number | string;
  avg: number | string;
  recommendation: string;
  details: string;
}

export interface ExerciseAuditResult {
  totalSessions: number;
  sessionsWithExercises: number;
  sessionsWithoutExercises: number;
  totalExerciseSlots: number;
  uniqueExerciseIds: number;
  exercisesPerSession: {
    min: number;
    max: number;
    median: number;
    avg: number;
  };
  parallelTracksCount: number;
  parallelTracksPct: number;
  customNotesCount: number;
  customNotesPct: number;
  customSketchesCount: number;
  customSketchesPct: number;
  customCoachingCount: number;
  customCoachingPct: number;
  customProcedureCount: number;
  customProcedurePct: number;
  customDurationsCount: number;
  customDurationsPct: number;
  customCategoriesCount: number;
  customCategoriesPct: number;
}

/**
 * Calculates the median of an array of numbers
 */
export function calculateMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 10) / 10;
}

/**
 * Calculates basic stats: min, max, median, avg
 */
export function calculateNumericStats(values: number[]) {
  if (values.length === 0) {
    return { min: "-", max: "-", median: "-", avg: "-" };
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const median = calculateMedian(values);
  const sum = values.reduce((acc, curr) => acc + curr, 0);
  const avg = Math.round((sum / values.length) * 10) / 10;
  return { min, max, median, avg };
}

/**
 * Helper to check if a value is null, undefined, or empty
 */
function isEmpty(val: any): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === "string") return val.trim().length === 0;
  if (Array.isArray(val)) return val.length === 0;
  if (typeof val === "object") return Object.keys(val).length === 0;
  if (typeof val === "number") return isNaN(val);
  return false;
}

/**
 * Executes a deep audit over all training sessions
 */
export function auditTrainingSessions(sessions: TrainingSession[]): {
  fieldResults: FieldAuditResult[];
  exerciseResults: ExerciseAuditResult;
} {
  const total = sessions.length;

  if (total === 0) {
    return {
      fieldResults: [],
      exerciseResults: {
        totalSessions: 0,
        sessionsWithExercises: 0,
        sessionsWithoutExercises: 0,
        totalExerciseSlots: 0,
        uniqueExerciseIds: 0,
        exercisesPerSession: { min: 0, max: 0, median: 0, avg: 0 },
        parallelTracksCount: 0,
        parallelTracksPct: 0,
        customNotesCount: 0,
        customNotesPct: 0,
        customSketchesCount: 0,
        customSketchesPct: 0,
        customCoachingCount: 0,
        customCoachingPct: 0,
        customProcedureCount: 0,
        customProcedurePct: 0,
        customDurationsCount: 0,
        customDurationsPct: 0,
        customCategoriesCount: 0,
        customCategoriesPct: 0
      }
    };
  }

  // Helper to compile a row
  const evaluateField = (
    key: string,
    label: string,
    category: string,
    checkFn: (s: TrainingSession) => {
      isFilled: boolean;
      isDefault: boolean;
      numericValue?: number;
    },
    defaultValueDescription: string,
    customRecommendationRule?: (filledPct: number, defaultPct: number, userPct: number) => string,
    detailsText: string = ""
  ): FieldAuditResult => {
    let filledCount = 0;
    let defaultCount = 0;
    let userInputCount = 0;
    const numericValues: number[] = [];

    sessions.forEach((s) => {
      const res = checkFn(s);
      if (res.isFilled) {
        filledCount++;
        if (res.isDefault) {
          defaultCount++;
        } else {
          userInputCount++;
        }
      } else {
        if (res.isDefault) {
          defaultCount++;
        }
      }

      if (res.numericValue !== undefined && !isNaN(res.numericValue)) {
        numericValues.push(res.numericValue);
      }
    });

    const emptyCount = total - filledCount;
    const filledPct = Math.round((filledCount / total) * 1000) / 10;
    const emptyPct = Math.round((emptyCount / total) * 1000) / 10;
    const defaultPct = Math.round((defaultCount / total) * 1000) / 10;
    const userInputPct = Math.round((userInputCount / total) * 1000) / 10;

    const { min, max, median, avg } = calculateNumericStats(numericValues);

    let rec = "";
    if (customRecommendationRule) {
      rec = customRecommendationRule(filledPct, defaultPct, userInputPct);
    } else {
      if (userInputPct >= 60) {
        rec = "Kernfeld (Unbedingt beibehalten)";
      } else if (userInputPct >= 20) {
        rec = "Optional / In 'Erweitert' einklappbar";
      } else if (defaultPct >= 85) {
        rec = "Default-Trägheit (Feld ggf. fixieren oder vereinfachen)";
      } else if (filledPct < 15) {
        rec = "Kandidat zum Entfernen (Kaum bis nie genutzt)";
      } else {
        rec = "Prüfen / Ggf. entschlacken";
      }
    }

    return {
      key,
      label,
      category,
      totalSessions: total,
      filledCount,
      filledPct,
      emptyCount,
      emptyPct,
      defaultValueDescription,
      defaultCount,
      defaultPct,
      userInputCount,
      userInputPct,
      min,
      max,
      median,
      avg,
      recommendation: rec,
      details: detailsText
    };
  };

  const fieldResults: FieldAuditResult[] = [
    // 1. Rahmendaten
    evaluateField(
      "date",
      "Datum",
      "Rahmendaten",
      (s) => ({ isFilled: !isEmpty(s.date), isDefault: false }),
      "Kein Default (Pflicht)",
      (f) => (f >= 90 ? "Kernfeld (Pflicht)" : "Fehlende Datumsangaben prüfen")
    ),
    evaluateField(
      "team",
      "Mannschaft / Jahrgang",
      "Rahmendaten",
      (s) => ({ isFilled: !isEmpty(s.team), isDefault: false }),
      "Kein Default (Pflicht)",
      (f) => (f >= 80 ? "Kernfeld (Zentrale Trennung)" : "Mannschafts-Pflicht prüfen")
    ),
    evaluateField(
      "title",
      "Titel der Einheit",
      "Rahmendaten",
      (s) => {
        const val = (s.title || "").trim();
        const autoPattern = /^(.+)\s\(\d{2}\.\d{2}\.\d{4}|\d{4}-\d{2}-\d{2}\)$/;
        const isAuto = autoPattern.test(val) || val.startsWith("Trainingseinheit") || val.startsWith("Training (");
        return {
          isFilled: !isEmpty(val),
          isDefault: isAuto
        };
      },
      "Auto-generiert: 'Team (Datum)'",
      (_, def, user) =>
        user > 30
          ? "Beibehalten (Trainer nutzen eigene Titel)"
          : `Auto-Generierung reicht zu ${def}% (Eingabe optional belassen)`
    ),
    evaluateField(
      "durationMinutes",
      "Gesamtdauer (Minuten)",
      "Rahmendaten (Numerisch)",
      (s) => {
        const num = Number(s.durationMinutes) || 90;
        const isDef = num === 90;
        return {
          isFilled: true,
          isDefault: isDef,
          numericValue: num
        };
      },
      "90 Minuten",
      (_, def, user) =>
        user > 35
          ? `Wichtig (In ${user}% angepasst, Ø ${sessions.length ? Math.round(sessions.reduce((a, b) => a + (Number(b.durationMinutes) || 90), 0) / sessions.length) : 90} Min.)`
          : `Default-Dominanz (${def}% belassen 90 Min.)`
    ),
    evaluateField(
      "pitch",
      "Trainingsplatz",
      "Rahmendaten",
      (s) => ({ isFilled: !isEmpty(s.pitch), isDefault: false }),
      "Leer ('')",
      (f) => (f < 15 ? "Kandidat zum Entfernen (Kaum gepflegt)" : "Optional einklappbar")
    ),
    evaluateField(
      "playerCount",
      "Spieleranzahl / Kader",
      "Rahmendaten",
      (s) => {
        const num = parseFloat(String(s.playerCount).replace(/[^0-9.]/g, ""));
        return {
          isFilled: !isEmpty(s.playerCount),
          isDefault: false,
          numericValue: !isNaN(num) ? num : undefined
        };
      },
      "Leer ('')",
      (f) => (f < 20 ? "Kandidat zum Entfernen / Optional" : "Als Kurzfeld beibehalten")
    ),
    evaluateField(
      "coachTeam",
      "Trainerteam vor Ort",
      "Rahmendaten",
      (s) => ({ isFilled: !isEmpty(s.coachTeam), isDefault: false }),
      "Leer ('')",
      (f) => (f < 15 ? "Kandidat zum Entfernen (Kaum gepflegt)" : "Optional einklappbar")
    ),

    // 2. Taktik & NLZ-Dramaturgie
    evaluateField(
      "gamePhase",
      "Spielphase (Mit Ball, Umschalten...)",
      "Taktik & Dramaturgie",
      (s) => ({ isFilled: !isEmpty(s.gamePhase), isDefault: false }),
      "Leer ('')",
      (f) => (f >= 50 ? "Kernfeld (Philosophie-Treue hoch)" : "Schulung / Pflichtfeld prüfen")
    ),
    evaluateField(
      "principle",
      "Spielprinzip",
      "Taktik & Dramaturgie",
      (s) => ({ isFilled: !isEmpty(s.principle), isDefault: false }),
      "Leer ('')",
      (f) => (f >= 40 ? "Wichtiges Ausbildungsfeld" : "Optional / Auswahldialog vereinfachen")
    ),
    evaluateField(
      "learningGoal",
      "Lernziel / Schwerpunkt",
      "Taktik & Dramaturgie",
      (s) => ({ isFilled: !isEmpty(s.learningGoal), isDefault: false }),
      "Leer ('')",
      (f) => (f >= 40 ? "Kernfeld für Didaktik" : "Optional einklappbar")
    ),
    evaluateField(
      "weeklyGoal",
      "Wochenziel",
      "Taktik & Dramaturgie",
      (s) => ({ isFilled: !isEmpty(s.weeklyGoal), isDefault: false }),
      "Leer ('')",
      (f) => (f >= 30 ? "Wichtig für NLZ-Synchronisation" : "Ggf. nur aus Periodisierungsplan ziehen")
    ),
    evaluateField(
      "dayFunction",
      "Tagesfunktion (Aktivieren, Vertiefen...)",
      "Taktik & Dramaturgie",
      (s) => ({ isFilled: !isEmpty(s.dayFunction), isDefault: false }),
      "Leer ('')",
      (f) => (f < 15 ? "Kandidat zum Entfernen (Kaum gepflegt)" : "Optional einklappbar")
    ),
    evaluateField(
      "methodology",
      "Methodik / Lehrweise",
      "Taktik & Dramaturgie",
      (s) => ({ isFilled: !isEmpty(s.methodology), isDefault: false }),
      "Leer ('')",
      (f) => (f < 15 ? "Kandidat zum Entfernen (Kaum genutzt)" : "Optional einklappbar")
    ),
    evaluateField(
      "videoInput",
      "Video-Input / Clip-Impuls",
      "Taktik & Dramaturgie",
      (s) => ({ isFilled: !isEmpty(s.videoInput), isDefault: false }),
      "Leer ('')",
      (f) => (f < 10 ? "Kandidat zum Entfernen (Nische / ungenutzt)" : "Optional einklappbar")
    ),

    // 3. Belastungssteuerung
    evaluateField(
      "intensity",
      "Physische Intensität",
      "Belastung",
      (s) => {
        const val = s.intensity || "Medium";
        const isDef = val === "Medium";
        return { isFilled: true, isDefault: isDef };
      },
      "Medium (Mittel)",
      (_, def, user) =>
        user > 30
          ? `Aktiv gesteuert (${user}% abweichend von Medium)`
          : `Default-Trägheit (${def}% unberührt bei 'Medium')`
    ),
    evaluateField(
      "cognitiveLoad",
      "Kognitive Belastung",
      "Belastung",
      (s) => {
        const val = s.cognitiveLoad || "Mittel";
        const isDef = val === "Mittel";
        return { isFilled: true, isDefault: isDef };
      },
      "Mittel",
      (_, def, user) =>
        user > 25
          ? `Gezielt genutzt (${user}% geändert)`
          : `Default-Trägheit (${def}% unberührt bei 'Mittel')`
    ),

    // 4. Notizen & Spezifische Bereiche
    evaluateField(
      "notes",
      "Allgemeine Notizen",
      "Notizen",
      (s) => ({ isFilled: !isEmpty(s.notes), isDefault: false }),
      "Leer ('')",
      (f) => (f >= 30 ? "Beibehalten (Freitext wichtig)" : "Kompaktes Notizfeld anbieten")
    ),
    evaluateField(
      "athleticNotes",
      "Athletik-Schwerpunkt",
      "Notizen",
      (s) => ({ isFilled: !isEmpty(s.athleticNotes || s.athletics), isDefault: false }),
      "Leer ('')",
      (f) => (f < 15 ? "Kandidat zum Entfernen / Nur für Spezialtrainer" : "Optional einklappbar")
    ),
    evaluateField(
      "goalkeeperNotes",
      "Torwart-Schwerpunkt",
      "Notizen",
      (s) => ({ isFilled: !isEmpty(s.goalkeeperNotes || s.goalkeeper), isDefault: false }),
      "Leer ('')",
      (f) => (f < 15 ? "Kandidat zum Entfernen / Nur für Spezialtrainer" : "Optional einklappbar")
    ),

    // 5. Kategorie-Zeiten (Rein Numerisch)
    evaluateField(
      "categoryDurations.aufwaermen",
      "Kategorie-Zeit: Aufwärmen (Minuten)",
      "Kategorie-Zeiten (Numerisch)",
      (s) => {
        const min = Number(s.categoryDurations?.aufwaermen) || 0;
        return {
          isFilled: min > 0,
          isDefault: min === 0,
          numericValue: min > 0 ? min : undefined
        };
      },
      "0 Min.",
      (f) => (f > 40 ? "Genutzt (Minuten aktiv erfasst)" : "Prüfen: Auto-Summe aus Übungen bevorzugen")
    ),
    evaluateField(
      "categoryDurations.athletik",
      "Kategorie-Zeit: Athletik (Minuten)",
      "Kategorie-Zeiten (Numerisch)",
      (s) => {
        const min = Number(s.categoryDurations?.athletik) || 0;
        return {
          isFilled: min > 0,
          isDefault: min === 0,
          numericValue: min > 0 ? min : undefined
        };
      },
      "0 Min.",
      (f) => (f > 25 ? "Selektiv genutzt" : "Kandidat für Verschlankung (Kaum genutzt)")
    ),
    evaluateField(
      "categoryDurations.ueben",
      "Kategorie-Zeit: Üben (Minuten)",
      "Kategorie-Zeiten (Numerisch)",
      (s) => {
        const min = Number(s.categoryDurations?.ueben) || 0;
        return {
          isFilled: min > 0,
          isDefault: min === 0,
          numericValue: min > 0 ? min : undefined
        };
      },
      "0 Min.",
      (f) => (f > 40 ? "Genutzt (Minuten aktiv erfasst)" : "Prüfen: Auto-Summe aus Übungen bevorzugen")
    ),
    evaluateField(
      "categoryDurations.spielen",
      "Kategorie-Zeit: Spielen (Minuten)",
      "Kategorie-Zeiten (Numerisch)",
      (s) => {
        const min = Number(s.categoryDurations?.spielen) || 0;
        return {
          isFilled: min > 0,
          isDefault: min === 0,
          numericValue: min > 0 ? min : undefined
        };
      },
      "0 Min.",
      (f) => (f > 40 ? "Genutzt (Minuten aktiv erfasst)" : "Prüfen: Auto-Summe aus Übungen bevorzugen")
    ),

    // 6. Periodisierungs-Verknüpfung
    evaluateField(
      "periodizationLink",
      "Verknüpfung mit Periodisierungsplan",
      "System & Verknüpfung",
      (s) => ({ isFilled: !isEmpty(s.periodizationLink), isDefault: false }),
      "Keine Verknüpfung (null)",
      (f) => (f >= 50 ? "Hohe Dramaturgie-Bindung" : "Viele Trainings noch autark angelegt")
    )
  ];

  // ==========================================
  // ÜBUNGSLEVEL-AUDIT (Exercise Level Deep-Dive)
  // ==========================================
  let sessionsWithExercises = 0;
  let sessionsWithoutExercises = 0;
  let totalExerciseSlots = 0;
  const uniqueExerciseIds = new Set<string>();
  const exercisesPerSessionCounts: number[] = [];

  let parallelTracksCount = 0;
  let customNotesCount = 0;
  let customSketchesCount = 0;
  let customCoachingCount = 0;
  let customProcedureCount = 0;
  let customDurationsCount = 0;
  let customCategoriesCount = 0;

  sessions.forEach((s) => {
    const rawIds = s.exerciseIds || [];
    const count = rawIds.length;
    exercisesPerSessionCounts.push(count);

    if (count > 0) {
      sessionsWithExercises++;
      totalExerciseSlots += count;
    } else {
      sessionsWithoutExercises++;
    }

    // Check parallel tracks (nested array)
    let hasSplit = false;
    rawIds.forEach((item) => {
      if (Array.isArray(item)) {
        hasSplit = true;
        item.forEach((id) => {
          if (id) uniqueExerciseIds.add(id.split("-split-")[0]);
        });
      } else if (item) {
        uniqueExerciseIds.add(item.split("-split-")[0]);
      }
    });
    if (hasSplit) parallelTracksCount++;

    // Exercise customizations on session level
    if (s.exerciseNotes && Object.values(s.exerciseNotes).some((v) => !isEmpty(v))) {
      customNotesCount++;
    }
    if (
      (s.exerciseSketches && Object.values(s.exerciseSketches).some((v) => !isEmpty(v))) ||
      (s.exerciseCanvasStates && Object.values(s.exerciseCanvasStates).some((v) => !isEmpty(v)))
    ) {
      customSketchesCount++;
    }
    if (s.exerciseCoaching && Object.values(s.exerciseCoaching).some((v) => !isEmpty(v))) {
      customCoachingCount++;
    }
    if (s.exerciseProcedure && Object.values(s.exerciseProcedure).some((v) => !isEmpty(v))) {
      customProcedureCount++;
    }
    if (s.exerciseDurations && Object.values(s.exerciseDurations).some((v) => Number(v) > 0)) {
      customDurationsCount++;
    }
    if (s.exerciseCategories && Object.values(s.exerciseCategories).some((v) => !isEmpty(v))) {
      customCategoriesCount++;
    }
  });

  const exStats = calculateNumericStats(exercisesPerSessionCounts);

  const exerciseResults: ExerciseAuditResult = {
    totalSessions: total,
    sessionsWithExercises,
    sessionsWithoutExercises,
    totalExerciseSlots,
    uniqueExerciseIds: uniqueExerciseIds.size,
    exercisesPerSession: {
      min: typeof exStats.min === "number" ? exStats.min : 0,
      max: typeof exStats.max === "number" ? exStats.max : 0,
      median: typeof exStats.median === "number" ? exStats.median : 0,
      avg: typeof exStats.avg === "number" ? exStats.avg : 0
    },
    parallelTracksCount,
    parallelTracksPct: Math.round((parallelTracksCount / total) * 1000) / 10,
    customNotesCount,
    customNotesPct: Math.round((customNotesCount / total) * 1000) / 10,
    customSketchesCount,
    customSketchesPct: Math.round((customSketchesCount / total) * 1000) / 10,
    customCoachingCount,
    customCoachingPct: Math.round((customCoachingCount / total) * 1000) / 10,
    customProcedureCount,
    customProcedurePct: Math.round((customProcedureCount / total) * 1000) / 10,
    customDurationsCount,
    customDurationsPct: Math.round((customDurationsCount / total) * 1000) / 10,
    customCategoriesCount,
    customCategoriesPct: Math.round((customCategoriesCount / total) * 1000) / 10
  };

  return { fieldResults, exerciseResults };
}

/**
 * Formats a value safely for RFC 4180 CSV with quotes when needed
 */
function escapeCsv(val: any, delimiter: string = ";"): string {
  if (val === null || val === undefined) return "";
  let str = String(val);
  if (str.includes(delimiter) || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates the full CSV String for the Field Audit
 * Uses ';' as default delimiter for German Excel compatibility
 */
export function generateFieldsCsvString(
  fieldResults: FieldAuditResult[],
  delimiter: string = ";"
): string {
  const headers = [
    "Feld_Schluessel",
    "Feld_Bezeichnung",
    "Kategorie",
    "Gesamt_Einheiten",
    "Befuellt_Anzahl",
    "Befuellt_Prozent",
    "Leer_Anzahl",
    "Leer_Prozent",
    "Default_Wert",
    "Default_Genutzt_Anzahl",
    "Default_Genutzt_Prozent",
    "Echte_Usereingabe_Anzahl",
    "Echte_Usereingabe_Prozent",
    "Min",
    "Max",
    "Median",
    "Durchschnitt",
    "Rework_Empfehlung"
  ];

  const rows = fieldResults.map((r) => [
    escapeCsv(r.key, delimiter),
    escapeCsv(r.label, delimiter),
    escapeCsv(r.category, delimiter),
    escapeCsv(r.totalSessions, delimiter),
    escapeCsv(r.filledCount, delimiter),
    escapeCsv(`${r.filledPct}%`, delimiter),
    escapeCsv(r.emptyCount, delimiter),
    escapeCsv(`${r.emptyPct}%`, delimiter),
    escapeCsv(r.defaultValueDescription, delimiter),
    escapeCsv(r.defaultCount, delimiter),
    escapeCsv(`${r.defaultPct}%`, delimiter),
    escapeCsv(r.userInputCount, delimiter),
    escapeCsv(`${r.userInputPct}%`, delimiter),
    escapeCsv(r.min, delimiter),
    escapeCsv(r.max, delimiter),
    escapeCsv(r.median, delimiter),
    escapeCsv(r.avg, delimiter),
    escapeCsv(r.recommendation, delimiter)
  ]);

  return [headers.join(delimiter), ...rows.map((row) => row.join(delimiter))].join("\r\n");
}

/**
 * Generates the full CSV String for the Exercise Level Deep Dive
 */
export function generateExerciseLevelCsvString(
  ex: ExerciseAuditResult,
  delimiter: string = ";"
): string {
  const headers = ["Metrik_Bereich", "Kennzahl", "Wert", "Prozent", "Rework_Empfehlung_Fazit"];

  const rows = [
    [
      "Übungs-Zuordnung",
      "Gesamtzahl analysierter Trainingseinheiten",
      ex.totalSessions,
      "100%",
      "Basis aller Auswertungen"
    ],
    [
      "Übungs-Zuordnung",
      "Einheiten MIT hinterlegten Übungen",
      ex.sessionsWithExercises,
      `${Math.round((ex.sessionsWithExercises / (ex.totalSessions || 1)) * 1000) / 10}%`,
      ex.sessionsWithExercises > ex.totalSessions * 0.8 ? "Kern-Feature der App" : "Viele Trainings ohne Übungen"
    ],
    [
      "Übungs-Zuordnung",
      "Einheiten OHNE Übungen (nur Notizen/Spiele)",
      ex.sessionsWithoutExercises,
      `${Math.round((ex.sessionsWithoutExercises / (ex.totalSessions || 1)) * 1000) / 10}%`,
      "Für reine Spieltage oder Kurznotizen gedacht"
    ],
    [
      "Übungs-Umfang",
      "Gesamt verplante Übungs-Slots",
      ex.totalExerciseSlots,
      "-",
      "Summe aller verknüpften Übungen"
    ],
    [
      "Übungs-Umfang",
      "Unterschiedliche Übungen (Varianz)",
      ex.uniqueExerciseIds,
      "-",
      "Zeigt die Diversität des Übungskatalogs"
    ],
    [
      "Übungen pro Einheit",
      "Minimum Übungen je Training",
      ex.exercisesPerSession.min,
      "-",
      "Untergrenze"
    ],
    [
      "Übungen pro Einheit",
      "Maximum Übungen je Training",
      ex.exercisesPerSession.max,
      "-",
      "Obergrenze"
    ],
    [
      "Übungen pro Einheit",
      "Median Übungen je Training",
      ex.exercisesPerSession.median,
      "-",
      "Typische Übungsanzahl pro Einheit (Standardwert für UI-Slots)"
    ],
    [
      "Übungen pro Einheit",
      "Durchschnittliche Übungen je Training",
      ex.exercisesPerSession.avg,
      "-",
      "Orientierungsgröße für Vorlagen"
    ],
    [
      "Stationstraining / Parallelschienen",
      "Einheiten mit Parallelschienen (Splits)",
      ex.parallelTracksCount,
      `${ex.parallelTracksPct}%`,
      ex.parallelTracksPct > 15 ? "Beibehalten (Trainer nutzen 2 Stationen gleichzeitig)" : "Nischen-Feature (ggf. einklappbar)"
    ],
    [
      "Übungs-Customization",
      "Eigene Notiz pro Übung (exerciseNotes)",
      ex.customNotesCount,
      `${ex.customNotesPct}%`,
      ex.customNotesPct > 20 ? "Wichtig: Trainer individualisieren Übungsanweisungen" : "Wird selten befüllt"
    ],
    [
      "Übungs-Customization",
      "Skizze abgewandelt (Taktiktafel aufgerufen)",
      ex.customSketchesCount,
      `${ex.customSketchesPct}%`,
      ex.customSketchesPct > 10 ? "Wichtig: Trainer zeichnen Varianten auf der Taktiktafel" : "Ggf. Button unauffälliger platzieren"
    ],
    [
      "Übungs-Customization",
      "Ablauf-Text überschrieben (exerciseProcedure)",
      ex.customProcedureCount,
      `${ex.customProcedurePct}%`,
      ex.customProcedurePct > 15 ? "Beibehalten" : "Kandidat zum Verstecken (Katalogablauf reicht meist)"
    ],
    [
      "Übungs-Customization",
      "Coachingpunkte überschrieben (exerciseCoaching)",
      ex.customCoachingCount,
      `${ex.customCoachingPct}%`,
      ex.customCoachingPct > 15 ? "Beibehalten" : "Kandidat zum Verstecken (Katalog reicht)"
    ],
    [
      "Übungs-Customization",
      "Übungsdauer manuell angepasst (exerciseDurations)",
      ex.customDurationsCount,
      `${ex.customDurationsPct}%`,
      ex.customDurationsPct > 25 ? "Wichtig: Trainer steuern Einzelübungsminuten" : "Ggf. automatische Zeitverteilung"
    ],
    [
      "Übungs-Customization",
      "Kategorie überschrieben (exerciseCategories)",
      ex.customCategoriesCount,
      `${ex.customCategoriesPct}%`,
      ex.customCategoriesPct > 15 ? "Beibehalten" : "Kaum genutzt (Katalog-Kategorie wird übernommen)"
    ]
  ];

  return [
    headers.join(delimiter),
    ...rows.map((row) => row.map((cell) => escapeCsv(cell, delimiter)).join(delimiter))
  ].join("\r\n");
}

/**
 * Downloads a CSV string in the browser with UTF-8 BOM so Excel opens it cleanly
 */
export function triggerCsvDownload(filename: string, csvContent: string) {
  const bom = "\uFEFF";
  const blob = new Blob([bom + csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
