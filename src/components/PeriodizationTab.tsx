import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useAuth } from "./AuthProvider";
import { subscribeToTeams, subscribeToExercises, subscribeToSessions, saveSession, subscribeToPeriodizationPlans, savePeriodizationPlan, sharePeriodizationPlanAsync, syncPeriodizationDayToSessions, updateSession } from "@/lib/db";
import { Team, Exercise, TrainingSession, PeriodizationPlan, MesoWeek, MacroPhase, WeeklyTrainingDay, CustomWeeklyTemplate } from "@/types";
import { SharedSessionView } from "./SharedSessionView";
import { SessionDetailModal } from "./SessionDetailModal";
import { NLZWeeklyPlanCockpit } from "./NLZWeeklyPlanCockpit";
import { GoalFormulationAssistantModal } from "./GoalFormulationAssistantModal";
import { GamePhaseSelect } from "./GamePhaseSelect";
import { PrincipleSelect } from "./PrincipleSelect";
import { GAME_PHASES_DATA, MAIN_GAME_PHASES, getAllGamePhaseOptions, parseGamePhase, getPhaseItems } from "../lib/gamePhases";
import { ALL_PRINCIPLES_FLAT } from "../lib/principles";
import { getPeriodizationShareLink, generatePeriodizationHtml, downloadStandaloneHtml } from "../lib/shareUtils";
import { autoRestoreAllTeamPeriodizationPlans, consolidateAllTeamPlansAsync, calculateNextWeekBoundaries } from "../lib/periodizationRecovery";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AutoResizeInput } from "@/components/ui/auto-resize-input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Calendar,
  Layers,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  FileText,
  TrendingUp,
  BarChart2,
  Info,
  Sparkles,
  Link2,
  Share2,
  Check,
  Search,
  BookOpen,
  Sliders,
  Printer,
  ChevronRight,
  RefreshCw,
  FolderOpen,
  Clock,
  Pencil,
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  Table as TableIcon,
  CalendarDays,
  FileSpreadsheet,
  Download,
  ListFilter,
  Eye,
  SlidersHorizontal,
  Save,
  Copy,
  LayoutGrid,
  Target,
  X,
  FileDown,
  Loader2
} from "lucide-react";
import { printAsPdf } from "../lib/pdfExport";
import {
  parseDateParts,
  formatDateGerman,
  getISOWeekNumber,
  getCalculatedDateForDay,
  getTodayIsoDate,
  getTodayISOWeek,
  getGermanWeekdayName,
  getMatchDayOffset,
  isSessionMatchingDay,
  getEffectiveWeekKw,
  getCanonicalPlanIdForTeam,
  addDaysIso,
  weekdayOffset,
  getWeekMondayIso,
  getMondayIso,
  GERMAN_WEEKDAYS,
  GERMAN_WEEKDAY_NAMES as WEEKDAY_NAMES
} from "../lib/dateUtils";

export {
  parseDateParts,
  formatDateGerman,
  getISOWeekNumber,
  getCalculatedDateForDay,
  getTodayIsoDate,
  getTodayISOWeek,
  getGermanWeekdayName,
  getMatchDayOffset,
  isSessionMatchingDay,
  getEffectiveWeekKw,
  WEEKDAY_NAMES
};

// Helper to find the current or closest week for a periodization plan
export function findCurrentOrClosestWeekId(plan: PeriodizationPlan | null | undefined): string | null {
  if (!plan || !plan.weeks || plan.weeks.length === 0) return null;

  // Vergleich über den echten Montag der Woche (inkl. Jahr) – nicht nur über die KW-Nummer,
  // sonst würde z. B. KW 51/2025 als „aktuelle Woche“ im Dezember 2026 gelten.
  const todayMonday = getMondayIso(getTodayIsoDate());
  const todayMs = Date.parse(todayMonday + "T12:00:00Z");

  let closestWeek = plan.weeks[0];
  let minDiff = Infinity;
  for (const week of plan.weeks) {
    const monday = getWeekMondayIso(week, plan.startDate);
    if (!monday) continue;
    if (monday === todayMonday) return week.id;
    const diff = Math.abs(Date.parse(monday + "T12:00:00Z") - todayMs);
    if (diff < minDiff) {
      minDiff = diff;
      closestWeek = week;
    }
  }
  return closestWeek?.id || plan.weeks[0].id;
}

/** true, wenn die Woche die aktuelle Kalenderwoche (Mo–So von heute) ist */
export function isWeekCurrent(week: MesoWeek | null | undefined, planStartDate?: string): boolean {
  if (!week) return false;
  return getWeekMondayIso(week, planStartDate) === getMondayIso(getTodayIsoDate());
}

// Tactical Periodization Standard Presets (DFB / UEFA / FIFA standards)
export const GAME_PHASES_OPTIONS = getAllGamePhaseOptions();

export const PRINCIPLES_OPTIONS = ALL_PRINCIPLES_FLAT;

export const METHODOLOGY_OPTIONS = [
  "Ganzheitlich (Spielform / Großfeld)",
  "Spielform (Positionsspiel / Rondo)",
  "Übungsform (Technik / Passfolge)",
  "Taktikspiel (Überzahl/Unterzahl)",
  "Match-Simulation (11v11 / 9v9)",
  "Analytisch (Drills / Abläufe)",
  "Intervall / Kleinfeld (3v3 / 4v4)"
];

export const DAY_FUNCTION_OPTIONS = [
  "Individualisieren / Aktivieren",
  "Entwickeln (Schwerpunkt)",
  "Vertiefen & Belasten (Großfeld)",
  "Stabilisieren & Vorbereiten (Abschluss)",
  "Matchday (Wettkampf)",
  "Regeneration / Ruhetag"
];

export const COGNITIVE_LOAD_OPTIONS = [
  "Niedrig",
  "Mittel",
  "Hoch"
];

// Default standard weekly structure template (universal weekly routine with all 7 days: Mo-So)
export const DEFAULT_WEEKLY_TEMPLATE: WeeklyTrainingDay[] = [
  {
    id: "tmpl-mo",
    dayName: "Montag",
    type: "rest",
    dayFunction: "Regeneration / Ruhetag",
    focus: "Regeneration & Kompensation",
    learningGoal: "Körperliche & mentale Erholung nach dem Spieltag",
    gamePhase: "Regeneration / Analyse",
    principle: "Raumkontrolle & Kompaktheit",
    methodology: "Analytisch (Drills / Abläufe)",
    intensity: "Low",
    cognitiveLoad: "Niedrig",
    durationMinutes: 60,
    notes: "Auslaufen, Mobilität & Video-Rückblick auf das vergangene Spiel"
  },
  {
    id: "tmpl-di",
    dayName: "Dienstag",
    type: "training",
    dayFunction: "Entwickeln (Schwerpunkt)",
    focus: "Spieldynamik & Pressing",
    learningGoal: "Verhalten bei Ballverlust & Gegenpressing",
    gamePhase: "Umschalten nach Ballverlust (Gegenpressing)",
    principle: "Gegenpressing & Sofortiger Zugriff (3-Sekunden-Regel)",
    methodology: "Spielform (Positionsspiel / Rondo)",
    intensity: "Medium",
    cognitiveLoad: "Hoch",
    durationMinutes: 90,
    notes: "Grundformen, Rondo 4v4+3, Gegenpressing-Zonen"
  },
  {
    id: "tmpl-mi",
    dayName: "Mittwoch",
    type: "training",
    dayFunction: "Individualisieren / Aktivieren",
    focus: "Athletik, Schnelligkeit & Positionstraining",
    learningGoal: "Individuelle Technik & Schnelligkeitsausdauer",
    gamePhase: "Ballbesitz / Spielaufbau",
    principle: "Positionsspiel (Dreiecks- & Rautenspiel)",
    methodology: "Übungsform (Technik / Passfolge)",
    intensity: "High",
    cognitiveLoad: "Mittel",
    durationMinutes: 90,
    notes: "Athletischer Reiz, Positionsgruppen & individuelle Schwerpunkte"
  },
  {
    id: "tmpl-do",
    dayName: "Donnerstag",
    type: "training",
    dayFunction: "Vertiefen & Belasten (Großfeld)",
    focus: "Taktik & Großfeld-Abläufe",
    learningGoal: "Linien überspielen im Spielaufbau",
    gamePhase: "Ballbesitz / Spielaufbau",
    principle: "Geduldiger Spielaufbau (Überzahl schaffen)",
    methodology: "Taktikspiel (Überzahl/Unterzahl)",
    intensity: "High",
    cognitiveLoad: "Hoch",
    durationMinutes: 90,
    notes: "Große Spielformen 11v11 / 8v8, Positionsspiel, Belastung & Ecken/Freistöße"
  },
  {
    id: "tmpl-fr",
    dayName: "Freitag",
    type: "training",
    dayFunction: "Stabilisieren & Vorbereiten (Abschluss)",
    focus: "Abschlusstraining & Spritzigkeit",
    learningGoal: "Torabschluss nach Verlagerung & Boxbesetzung",
    gamePhase: "Ballbesitz / Spielaufbau",
    principle: "Flügelspiel & Überladen",
    methodology: "Übungsform (Technik / Passfolge)",
    intensity: "Low",
    cognitiveLoad: "Mittel",
    durationMinutes: 75,
    notes: "Torschussformen, Reaktionsformen, Frische & Standardsituationen"
  },
  {
    id: "tmpl-sa",
    dayName: "Samstag",
    type: "rest",
    dayFunction: "Aktivieren / Ruhetag",
    focus: "Matchday-Vorbereitung / Pause",
    learningGoal: "Mentale Frische & Vorbereitung",
    gamePhase: "Standardsituationen (Offensiv / Defensiv)",
    principle: "Raumkontrolle & Kompaktheit",
    methodology: "Ganzheitlich (Spielform / Großfeld)",
    intensity: "Low",
    cognitiveLoad: "Niedrig",
    durationMinutes: 45,
    notes: "Optionale Aktivierung oder Ruhetag vor dem Spieltag"
  },
  {
    id: "tmpl-so",
    dayName: "Sonntag",
    type: "match",
    dayFunction: "Matchday (Wettkampf)",
    focus: "Punktspiel (Wettkampf)",
    learningGoal: "Umsetzung der Wochenprinzipien im Wettkampf",
    gamePhase: "1. Ballbesitz (Spielaufbau / eigen)",
    principle: "Raumkontrolle & Kompaktheit",
    methodology: "Match-Simulation (11v11 / 9v9)",
    intensity: "High",
    cognitiveLoad: "Hoch",
    durationMinutes: 90,
    notes: "Matchday! Team-Besprechung, Einwärmen & volle Ausrichtung auf 3 Punkte."
  }
];

/**
 * Baut die Tage einer Woche aus einer Vorlage.
 * Datum und verknüpfte Einheiten werden NIE aus der Vorlage übernommen (sonst landen
 * Termine einer Woche in allen Wochen). Mit mondayIso bekommt jeder Tag das Datum
 * seines Wochentags; mit existingDays bleiben die Einheiten des jeweiligen Wochentags erhalten.
 */
export function createTemplateDays(
  template?: WeeklyTrainingDay[],
  mondayIso?: string,
  existingDays?: WeeklyTrainingDay[]
): WeeklyTrainingDay[] {
  const source = (template && template.length > 0) ? template : DEFAULT_WEEKLY_TEMPLATE;
  return source.map((day, idx) => {
    const off = weekdayOffset(day.dayName);
    const offset = off >= 0 ? off : idx;
    const existing = existingDays?.find(d => weekdayOffset(d.dayName) === offset);
    const { date: _templateDate, ...rest } = day;
    return {
      ...rest,
      id: `day-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 7)}`,
      ...(mondayIso ? { date: addDaysIso(mondayIso, offset) } : {}),
      sessionIds: existing?.sessionIds ? [...existing.sessionIds] : []
    };
  });
}

// 3 High-Quality Prototypical Presets in German (Technical-Tactical)
const PLAN_PRESETS: PeriodizationPlan[] = [
  {
    id: "preset-positionsspiel",
    title: "Positionsspiel & Ballbesitz (Guardiolas DNA)",
    team: "A-Jugend",
    startDate: "2026-08-01",
    endDate: "2026-10-24",
    description: "Periodisierter Plan zur Einführung strukturierten Angriffsspiels. Schwerpunkt liegt auf offenen Körperhaltungen, Schaffen von Dreiecken und Halbraum-Rotationsmustern.",
    createdAt: Date.now(),
    phases: [
      {
        id: "p1",
        name: "Vorbereitung I: Orientierung & Struktur",
        tacticalTheme: "Positionsspiel in den Aufbauphasen",
        startWeek: 1,
        endWeek: 4,
        goals: "Grundaufstellung im 3-2-4-1 und 4-3-3 festigen. Richtungsänderungen und strukturierte Überzahl in Spielnähe etablieren.",
        color: "bg-blue-50 text-blue-700 border-blue-200 ring-blue-500/30 text-blue-600 bg-blue-50/50 hover:bg-blue-50"
      },
      {
        id: "p2",
        name: "Vorbereitung II: Zonen-Progression",
        tacticalTheme: "Bespielen der Halbräume & Vertikales Durchstecken",
        startWeek: 5,
        endWeek: 8,
        goals: "Schnittstellenbälle und Overlaps der Schienenspieler. Positionsübergreifende Rotationen im Mittelfeld unter Druck.",
        color: "bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/30 text-emerald-600 bg-emerald-50/50 hover:bg-emerald-50"
      },
      {
        id: "p3",
        name: "Hauptwettbewerb: Spielfluss & Restverteidigung",
        tacticalTheme: "Absicherung & Dominanz im letzten Drittel",
        startWeek: 9,
        endWeek: 12,
        goals: "Konterabsicherung (Restverteidigung) durch abkippende Sechser. Kreieren von qualitativer Überzahl an den Flügeln.",
        color: "bg-purple-50 text-purple-700 border-purple-200 ring-purple-500/30 text-purple-600 bg-purple-50/50 hover:bg-purple-50"
      }
    ],
    weeks: [
      {
        id: "w1",
        weekNumber: 1,
        phaseId: "p1",
        tacticalFocus: "Spielaufbau über Dreierkette mit abkippender Sechs",
        technicalFocus: "Passschärfe & ballfernes Freilaufen",
        physicalLoad: "Medium",
        notes: "Umfangreiches Passspiel in Diamantformen. Fokus auf die offene Stellung der Innenverteidiger beim Aufdrehen.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "w2",
        weekNumber: 2,
        phaseId: "p1",
        tacticalFocus: "Schaffen von Passdreiecken im Zentrum",
        technicalFocus: "Orientierung vor Ballannahme (Vororientierung)",
        physicalLoad: "High",
        notes: "Umfangreiche 4v4 + 3 Rondo-Variationen. Die Spieler sollen kontinuierlich den Kopf heben, bevor sie den Ball empfangen.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "w3",
        weekNumber: 3,
        phaseId: "p1",
        tacticalFocus: "Ausweichen in die Halbspur (Rotationsbewegungen)",
        technicalFocus: "Klatsch-Schnittstelle Kombinationen ('Up-Back-Through')",
        physicalLoad: "Medium",
        notes: "Aktivierung des Achters, der entgegenkommt und klatschen lässt für den tiefen Lauf des Außenverteidigers.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "w4",
        weekNumber: 4,
        phaseId: "p1",
        tacticalFocus: "Gegenpressing-Zonen nach Ballverlust etablieren",
        technicalFocus: "Enges, proaktives Zweikampfverhalten",
        physicalLoad: "Low",
        notes: "Erste Stabilisierung nach Ballverlust. 5-Sekunden-Regel einführen: Sofortiges Jagen mit mindestens 2 Spielern um die Kugel.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "w5",
        weekNumber: 5,
        phaseId: "p2",
        tacticalFocus: "Halbraumüberladung und Verlagerung",
        technicalFocus: "Gewichtsverlagerung & Tempowechsel im Dribbling",
        physicalLoad: "High",
        notes: "Spielverlagerung üben. Gegner auf einer Seite locken und dann mit scharfem, flachem Ball auf die unbesetzte Seite verlagern.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "w6",
        weekNumber: 6,
        phaseId: "p2",
        tacticalFocus: "Bespielen der Schnittstellen der gegnerischen Kette",
        technicalFocus: "Steilpässe mit korrektem Schnittstellendruck",
        physicalLoad: "High",
        notes: "Mesozyklus 2 Peak. Intensives 8v8 mit Endzonen. Vertikale Läufe aus der Tiefe forcieren.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "w7",
        weekNumber: 7,
        phaseId: "p2",
        tacticalFocus: "Kreuzen der Stürmer & Tiefenlaufwege",
        technicalFocus: "Flankenbälle auf den 2. Pfosten & Flugbälle",
        physicalLoad: "Medium",
        notes: "Flügelüberladung. Hinterlaufen (Overlapping) des Außenverteidigers einfordern.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "w8",
        weekNumber: 8,
        phaseId: "p2",
        tacticalFocus: "Taktisches Foulspiel & Restabsicherung minimieren",
        technicalFocus: "Unterbinden von Passwegen per Schattenlauf",
        physicalLoad: "Low",
        notes: "Regenerative Einheiten. Taktisches Stellungsspiel im 11gegen11 ohne hohe Laufbelastung.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "w9",
        weekNumber: 9,
        phaseId: "p3",
        tacticalFocus: "Angriffspressing gegen geordneten Spielaufbau",
        technicalFocus: "Zulaufen von Passwinkeln des Keepers",
        physicalLoad: "High",
        notes: "Erhöhte physische Belastung. Wettkampfnah trainieren. Anlaufverhalten im Kollektiv schulen.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "w10",
        weekNumber: 10,
        phaseId: "p3",
        tacticalFocus: "Gegenpressing in Unterzahl-Situationen",
        technicalFocus: "Zweikampfverzögerung (Tactical Delaying)",
        physicalLoad: "Medium",
        notes: "Fokus auf schnelles Umschalten nach hinten. Verteidigen bei Überzahlangriffen des Gegners.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "w11",
        weekNumber: 11,
        phaseId: "p3",
        tacticalFocus: "Temporegulierung bei eigener Führung (Spielfluss)",
        technicalFocus: "Kurzpasskombinationen zur Ballbehauptung",
        physicalLoad: "Medium",
        notes: "Den Ball in den eigenen Reihen laufen lassen, um den gegnerischen Abwehrriegel mental müde zu spielen.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "w12",
        weekNumber: 12,
        phaseId: "p3",
        tacticalFocus: "Vorbereitung auf defensiv tiefstehende Teams",
        technicalFocus: "Flache, scharfe Hereingaben & Distanzschüsse",
        physicalLoad: "Low",
        notes: "Regenerativer Mesozyklus-Abschluss. Spielerische Feinabstimmung vor dem großen Spiel.",
        exerciseIds: [],
        sessionIds: []
      }
    ]
  },
  {
    id: "preset-umschaltpressing",
    title: "Vollgas-Pressing & Gegenpressing-Fokus (Klopp-Style)",
    team: "1. Mannschaft",
    startDate: "2026-08-15",
    endDate: "2026-11-07",
    description: "Periodisierter Plan für intensives Umschaltspiel. Fokus liegt auf extrem schnellen Läufen nach Ballverlust, kollektivem Zusammenziehen der Räume und direkten vertikalen Gegenkontern.",
    createdAt: Date.now(),
    phases: [
      {
        id: "up-p1",
        name: "Phase I: Jäger-Mentalität & Grundlagen",
        tacticalTheme: "Pressingauslöser identifizieren & Attackieren",
        startWeek: 1,
        endWeek: 4,
        goals: "Konditionierung des instinktiven Nachsetzens innerhalb von 2 Sekunden. Aggressives Anlaufen am Seitenrand.",
        color: "bg-rose-50 text-rose-700 border-rose-200 ring-rose-500/30 text-rose-600 bg-rose-50/50 hover:bg-rose-50"
      },
      {
        id: "up-p2",
        name: "Phase II: Vertikales Umschalten",
        tacticalTheme: "Umschaltspiel nach Ballgewinn (10-Sekunden-Ziel)",
        startWeek: 5,
        endWeek: 8,
        goals: "Schnellstmöglicher Tiefenpass in den Rücken der Abwehr nach Balleroberung. Abschluss innerhalb von max. 10 Sekunden trainieren.",
        color: "bg-amber-50 text-amber-700 border-amber-200 ring-amber-500/30 text-amber-600 bg-amber-50/50 hover:bg-amber-50"
      },
      {
        id: "up-p3",
        name: "Phase III: Pressingfallen",
        tacticalTheme: "Lenken des Gegners im Mittelfeld",
        startWeek: 9,
        endWeek: 12,
        goals: "Den Spielaufbau des Gegners bewusst nach innen lenken, um dort im Dreieck zuzugreifen und Ballverluste zu provozieren.",
        color: "bg-orange-50 text-orange-700 border-orange-200 ring-orange-500/30 text-orange-600 bg-orange-50/50 hover:bg-orange-50"
      }
    ],
    weeks: [
      {
        id: "up-w1",
        weekNumber: 1,
        phaseId: "up-p1",
        tacticalFocus: "Gegenpressing im vorderen Drittel",
        technicalFocus: "Zweikampfführung von hinten & aggressiver Ballraub",
        physicalLoad: "High",
        notes: "Extrem hohe Laufintensität. Kurze Sprints dominieren. Sofortiges Nachsetzen nach eigenem Ballverlust.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "up-w2",
        weekNumber: 2,
        phaseId: "up-p1",
        tacticalFocus: "Kompaktierung des Raumes um den Ball",
        technicalFocus: "Abschirmen des Gegners mittels Körperkontakt",
        physicalLoad: "High",
        notes: "Umfangreiche Kleinspielformen (3v3, 4v4) auf engstem Raum, um schnelles Verschieben einzuschleifen.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "up-w3",
        weekNumber: 3,
        phaseId: "up-p1",
        tacticalFocus: "Kommunikation und kollektiver Pressingauslöser",
        technicalFocus: "Sprintkoordination & Abstoppbewegungen",
        physicalLoad: "Medium",
        notes: "Lauftraining gepaart mit kognitiven Signalen (Rufen des Trainers, schlechter Pass des Gegners).",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "up-w4",
        weekNumber: 4,
        phaseId: "up-p1",
        tacticalFocus: "Wiederaufbau nach fehlgeschlagenem Pressing",
        technicalFocus: "Schattenlauf im Mittelfeldzentrum",
        physicalLoad: "Low",
        notes: "Regenerative Wochenplanung. Fokus liegt hier auf Videoanalysen und lockeren Verschiebungs-Taktikeinheiten.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "up-w5",
        weekNumber: 5,
        phaseId: "up-p2",
        tacticalFocus: "Umschalten von Abwehr auf Angriff (Vertikalisierung)",
        technicalFocus: "Vertikalpässe aus dem Handgelenk, flache Schnittstellenbälle",
        physicalLoad: "High",
        notes: "Ballgewinn-Szenarien. Sobald der Ball gewonnen wird, muss der erste Blick zwingend nach vorne gerichtet sein.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "up-w6",
        weekNumber: 6,
        phaseId: "up-p2",
        tacticalFocus: "Konterabsicherung im Sprintduell",
        technicalFocus: "Laufwege über Kreuz im Sturmzentrum",
        physicalLoad: "High",
        notes: "Schaltspielzeit reduzieren. Sprints über mittlere Distanz (25-30 Meter) forcieren.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "up-w7",
        weekNumber: 7,
        phaseId: "up-p2",
        tacticalFocus: "Zweites Umschalten (Nachsetzen bei Konterverlust)",
        technicalFocus: "Kombiniertes Tackling & Ballweiterleitung",
        physicalLoad: "Medium",
        notes: "Spielformen bei denen Mannschaften nach Konterverlust direkt wieder tief verteidigen müssen.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "up-w8",
        weekNumber: 8,
        phaseId: "up-p2",
        tacticalFocus: "Strategisches Stellungsspiel im mittleren Block",
        technicalFocus: "Abfangen von Flugbällen durch gezieltes Heraustreten",
        physicalLoad: "Low",
        notes: "Regenerierung und Verfeinerung. Standard-Periodisierung.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "up-w9",
        weekNumber: 9,
        phaseId: "up-p3",
        tacticalFocus: "Präparieren von Balleroberfallen am Flügel",
        technicalFocus: "Tackling-Technik an der Außenlinie",
        physicalLoad: "High",
        notes: "Den gegnerischen Außenverteidiger isolieren und zu zweit (Doppeln) am Spielfeldrand blockieren.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "up-w10",
        weekNumber: 10,
        phaseId: "up-p3",
        tacticalFocus: "Spielfortsetzung aus chaotischen Ballgewinnen",
        technicalFocus: "One-Touch Steilpässe unter maximalem Gegnerdruck",
        physicalLoad: "Medium",
        notes: "Chaosdrills mit schnellem Richtungswechsel der Angriffe.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "up-w11",
        weekNumber: 11,
        phaseId: "up-p3",
        tacticalFocus: "Aggressives Abfang-Verhalten der offensiven Dreierreihe",
        technicalFocus: "Direktabschlüsse aus halblinken & halbrechten Positionen",
        physicalLoad: "Medium",
        notes: "Schusstraining kombiniert mit Ballgewinn am gegnerischen Sechzehner.",
        exerciseIds: [],
        sessionIds: []
      },
      {
        id: "up-w12",
        weekNumber: 12,
        phaseId: "up-p3",
        tacticalFocus: "Taktischer Feinschliff: Übergang in die Spielzeit",
        technicalFocus: "Freistöße & Standardabläufe aus dem Halbfeld",
        physicalLoad: "Low",
        notes: "Abschluss der Umschaltperiodisierung. Hohe Fokussierung bei niedrigem Trainingsumfang.",
        exerciseIds: [],
        sessionIds: []
      }
    ]
  }
];

export function PeriodizationTab({
  onPlanSessionDirect,
  onEditSessionDirect,
  onUnsavedChangesChange,
  targetPlanId,
  targetWeekId,
  onClearTarget
}: {
  onPlanSessionDirect?: (prefill: {
    title: string;
    date: string;
    team: string;
    gamePhase?: string;
    learningGoal?: string;
    principle?: string;
    dayFunction?: string;
    methodology?: string;
    intensity?: "Low" | "Medium" | "High" | "Recovery" | string;
    cognitiveLoad?: string;
    videoInput?: string;
    coachTeam?: string;
    athletics?: string;
    goalkeeper?: string;
    playerCount?: string | number;
    pitch?: string;
    durationMinutes?: number | string;
    athleticNotes?: string;
    goalkeeperNotes?: string;
    notes: string;
    weeklyGoal?: string;
    periodizationLink: {
      planId: string;
      weekId: string;
      dayId: string;
      weekNumber: number;
      dayName: string;
      calendarWeek?: string;
      weeklyGoal?: string;
    };
  }) => void;
  onEditSessionDirect?: (sessionId: string) => void;
  onUnsavedChangesChange?: (dirty: boolean, saveFn?: () => Promise<void>) => void;
  targetPlanId?: string | null;
  targetWeekId?: string | null;
  onClearTarget?: () => void;
}) {
  const { user, profile, isSuperuser, isAdmin, isCheftrainer } = useAuth();

  // Periodization access permissions:
  // Superusers always see all plans.
  // Admins, Vereinsadmins, Cheftrainers and Trainers only see all plans if explicitly granted (canSeeAllPeriodizations === true).
  // Otherwise, they only see their assigned team and unlocked teams in visiblePeriodizationTeams.
  const canSeeAllPeriodizations = Boolean(
    isSuperuser || profile?.canSeeAllPeriodizations === true
  );

  const allowedPeriodizationTeams = useMemo(() => {
    const set = new Set<string>();
    if (profile?.team?.trim()) set.add(profile.team.trim());
    if (Array.isArray(profile?.assignedTeams)) {
      profile.assignedTeams.forEach(t => { if (t?.trim()) set.add(t.trim()); });
    }
    if (Array.isArray(profile?.visiblePeriodizationTeams)) {
      profile.visiblePeriodizationTeams.forEach(t => { if (t?.trim()) set.add(t.trim()); });
    }
    return Array.from(set);
  }, [profile?.team, profile?.assignedTeams, profile?.visiblePeriodizationTeams]);

  const isTeamAllowed = useCallback((input: any) => {
    if (canSeeAllPeriodizations) return true;
    if (!input) return false;
    const teamName = typeof input === "string" ? input : (input.name || input.team || "");
    if (!teamName || typeof teamName !== "string") return false;
    const norm = teamName.trim().toLowerCase();
    return allowedPeriodizationTeams.some(t => t.trim().toLowerCase() === norm);
  }, [canSeeAllPeriodizations, allowedPeriodizationTeams]);

  const isIframe = typeof window !== 'undefined' && window.self !== window.top;
  const [teams, setTeams] = useState<Team[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);

  // Collect principles dynamically from exercises & presets (matching Upload/Browse dropdowns)
  const exercisePrinciples = useMemo(() => {
    const fromExercises = exercises
      .flatMap(e => Array.isArray(e.principle) ? e.principle : (e.principle ? [e.principle] : []))
      .map(p => p?.trim())
      .filter(Boolean) as string[];
    const combined = Array.from(new Set([...PRINCIPLES_OPTIONS, ...fromExercises]));
    return combined.sort((a, b) => a.localeCompare(b, "de"));
  }, [exercises]);

  // Periodization State
  const [selectedTeam, setSelectedTeam] = useState<string>(() => {
    if (profile?.team && (canSeeAllPeriodizations || isTeamAllowed(profile.team))) {
      return profile.team;
    }
    if (!canSeeAllPeriodizations && allowedPeriodizationTeams.length > 0) {
      return allowedPeriodizationTeams[0];
    }
    return "all";
  });
  const selectedTeamRef = useRef(selectedTeam);
  const userHasManuallyChangedTeamRef = useRef(false);
  useEffect(() => {
    selectedTeamRef.current = selectedTeam;
  }, [selectedTeam]);

  const [plans, setPlans] = useState<PeriodizationPlan[]>([]);
  const [activePlan, setActivePlan] = useState<PeriodizationPlan | null>(null);
  
  // Local Save & Edit state (no lag, no real-time keystroke network noise)
  const [isDirty, setIsDirty] = useState(false);
  const isDirtyRef = useRef(false);
  useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);
  const [savingPlan, setSavingPlan] = useState(false);

  // Unsaved changes confirmation modal before navigating to session planning or session editing
  const [isUnsavedSessionModalOpen, setIsUnsavedSessionModalOpen] = useState(false);
  const [pendingSessionPrefill, setPendingSessionPrefill] = useState<any>(null);
  const [pendingEditSessionId, setPendingEditSessionId] = useState<string | null>(null);

  // CRUD & Modals
  const [isGoalAssistantOpen, setIsGoalAssistantOpen] = useState(false);
  const [goalAssistantTargetWeek, setGoalAssistantTargetWeek] = useState<MesoWeek | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newPlanTitle, setNewPlanTitle] = useState("");
  const [newPlanTeam, setNewPlanTeam] = useState("");
  const [newPlanStart, setNewPlanStart] = useState("2026-08-01");
  const [newPlanEnd, setNewPlanEnd] = useState("2026-10-24");
  const [newPlanWeeks, setNewPlanWeeks] = useState(12);
  const [newPlanDescription, setNewPlanDescription] = useState("");

  // Preset import modal
  const [isResetPresetsModalOpen, setIsResetPresetsModalOpen] = useState(false);
  const [isEmergencyRecoveryModalOpen, setIsEmergencyRecoveryModalOpen] = useState(false);

  // Quick edit single phase
  const [editingPhase, setEditingPhase] = useState<MacroPhase | null>(null);
  const [isPhaseModalOpen, setIsPhaseModalOpen] = useState(false);

  // Add Phase state
  const [isAddPhaseModalOpen, setIsAddPhaseModalOpen] = useState(false);
  const [newPhaseData, setNewPhaseData] = useState<{
    name: string;
    tacticalTheme: string;
    durationWeeks: number;
    color: string;
    goals: string;
  }>({
    name: "",
    tacticalTheme: "",
    durationWeeks: 4,
    color: "bg-purple-500",
    goals: ""
  });

  // Delete phase confirm modal state
  const [phaseToDelete, setPhaseToDelete] = useState<MacroPhase | null>(null);
  const [isDeletePhaseConfirmOpen, setIsDeletePhaseConfirmOpen] = useState(false);

  // NLZ Weekly Plan Cockpit Modal State
  const [cockpitWeekId, setCockpitWeekId] = useState<string | null>(null);

  // Standard Weekly Plan Template Settings Modal State
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [templateDays, setTemplateDays] = useState<WeeklyTrainingDay[]>([]);

  // Inline notice banner & reusable confirmation dialog state
  const [periodizationNotice, setPeriodizationNotice] = useState<{ type: "error" | "info" | "success"; text: string } | null>(null);
  const [confirmDialogConfig, setConfirmDialogConfig] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    variant?: "danger" | "warning" | "default";
    onConfirm: () => void;
  } | null>(null);

  const showPeriodizationNotice = (type: "error" | "info" | "success", text: string) => {
    setPeriodizationNotice({ type, text });
  };

  const handleOpenTemplateModal = () => {
    if (activePlan?.defaultWeeklyTemplate && activePlan.defaultWeeklyTemplate.length > 0) {
      setTemplateDays(JSON.parse(JSON.stringify(activePlan.defaultWeeklyTemplate)));
    } else {
      setTemplateDays(JSON.parse(JSON.stringify(DEFAULT_WEEKLY_TEMPLATE)));
    }
    setIsTemplateModalOpen(true);
  };

  const handleSaveTemplate = async (applyToAllWeeks = false) => {
    if (!activePlan) return;

    let updatedPlan: PeriodizationPlan = {
      ...activePlan,
      defaultWeeklyTemplate: templateDays
    };

    if (applyToAllWeeks) {
      const updatedWeeks = activePlan.weeks.map(week => ({
        ...week,
        trainingDays: createTemplateDays(templateDays, getWeekMondayIso(week, activePlan.startDate), week.trainingDays)
      }));
      updatedPlan.weeks = updatedWeeks;
    }

    setActivePlan(updatedPlan);
    setIsDirty(false);
    setIsTemplateModalOpen(false);

    try {
      setSavingPlan(true);
      await savePeriodizationPlan(updatedPlan);
    } catch (err: any) {
      console.error("Error saving template:", err);
      showPeriodizationNotice("error", "Fehler beim Speichern der Vorlage: " + (err.message || "Unbekannter Fehler"));
    } finally {
      setSavingPlan(false);
    }
  };

  const handleApplyTemplateToAllWeeks = () => {
    if (!activePlan) return;
    const currentTemplate = activePlan.defaultWeeklyTemplate || DEFAULT_WEEKLY_TEMPLATE;
    setConfirmDialogConfig({
      title: "Standard-Wochenschema anwenden?",
      message: "Möchtest du das Standard-Wochenschema auf ALLE Wochen dieses Plans anwenden? Alle Tage in allen Wochen werden aktualisiert.",
      confirmLabel: "Auf alle Wochen anwenden",
      variant: "warning",
      onConfirm: () => {
        setActivePlan(prev => {
          if (!prev) return prev;
          const updatedWeeks = prev.weeks.map(week => ({
            ...week,
            trainingDays: createTemplateDays(currentTemplate, getWeekMondayIso(week, prev.startDate), week.trainingDays)
          }));
          return {
            ...prev,
            weeks: updatedWeeks
          };
        });
        setIsDirty(true);
        setConfirmDialogConfig(null);
      }
    });
  };

  const handleAddWeek = () => {
    if (!activePlan) return;
    const newWeekNumber = activePlan.weeks.length + 1;
    const lastPhase = activePlan.phases[activePlan.phases.length - 1] || activePlan.phases[0];
    const currentTemplate = activePlan.defaultWeeklyTemplate || DEFAULT_WEEKLY_TEMPLATE;

    // Consecutively calculate next calendar week boundaries following the chronologically last week in the plan
    const nextBoundaries = calculateNextWeekBoundaries(activePlan);

    // Always instantiate training days strictly fresh from the standard template with exact consecutive dates
    const templateDays = createTemplateDays(currentTemplate).map((td, i) => {
      const calculatedDayDate = nextBoundaries.daysIso[i];
      return {
        ...td,
        date: calculatedDayDate || td.date,
        sessionIds: []
      };
    });

    const newWeek: MesoWeek = {
      id: `week-${nextBoundaries.isoYear}-KW${nextBoundaries.calendarWeek}-${(activePlan.team || "team").toLowerCase().replace(/[^a-z0-9]/g, "-")}-${Date.now()}`,
      weekNumber: newWeekNumber,
      phaseId: lastPhase?.id || "ph1",
      calendarWeek: nextBoundaries.calendarWeek,
      dateRange: nextBoundaries.dateRangeFormatted,
      learningGoal: `KW ${nextBoundaries.calendarWeek}`,
      gamePhase: "",
      principle: "",
      methodology: "",
      individualization: "",
      tacticalFocus: "Taktischen Schwerpunkt eintragen...",
      technicalFocus: "Technischen Schwerpunkt eintragen...",
      physicalLoad: "Medium",
      notes: "",
      exerciseIds: [],
      sessionIds: [],
      trainingDays: templateDays,
      weeklyGoalDetails: {
        goalDescription: `KW ${nextBoundaries.calendarWeek}`,
        principles: []
      }
    };

    const updatedPhases = activePlan.phases.map((p, idx) => {
      if (idx === activePlan.phases.length - 1) {
        return { ...p, endWeek: Math.max(p.endWeek, newWeekNumber) };
      }
      return p;
    });

    const updatedWeeks = [...activePlan.weeks, newWeek];
    const newEndDate = nextBoundaries.sundayIso || activePlan.endDate;

    setActivePlan({
      ...activePlan,
      phases: updatedPhases,
      weeks: updatedWeeks,
      endDate: newEndDate > (activePlan.endDate || "") ? newEndDate : activePlan.endDate
    });
    setCockpitWeekId(newWeek.id);
    setIsDirty(true);
  };

  const handleDuplicateWeek = (weekId: string) => {
    if (!activePlan) return;
    const weekToDup = activePlan.weeks.find(w => w.id === weekId);
    if (!weekToDup) return;

    const newWeekNumber = activePlan.weeks.length + 1;
    const nextBoundaries = calculateNextWeekBoundaries(activePlan);

    const newDays: WeeklyTrainingDay[] = (weekToDup.trainingDays || []).map((d, i) => ({
      ...d,
      id: `day-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      sessionIds: [],
      date: nextBoundaries.daysIso[i] || undefined
    }));

    const newWeek: MesoWeek = {
      ...weekToDup,
      id: `week-${nextBoundaries.isoYear}-KW${nextBoundaries.calendarWeek}-${(activePlan.team || "team").toLowerCase().replace(/[^a-z0-9]/g, "-")}-${Date.now()}`,
      weekNumber: newWeekNumber,
      calendarWeek: nextBoundaries.calendarWeek,
      dateRange: nextBoundaries.dateRangeFormatted,
      trainingDays: newDays
    };

    const updatedPhases = activePlan.phases.map((p, idx) => {
      if (idx === activePlan.phases.length - 1) {
        return { ...p, endWeek: Math.max(p.endWeek, newWeekNumber) };
      }
      return p;
    });

    const updatedWeeks = [...activePlan.weeks, newWeek];
    const newEndDate = nextBoundaries.sundayIso || activePlan.endDate;

    setActivePlan({
      ...activePlan,
      phases: updatedPhases,
      weeks: updatedWeeks,
      endDate: newEndDate > (activePlan.endDate || "") ? newEndDate : activePlan.endDate
    });
    setIsDirty(true);
  };

  const handleDeleteWeek = (weekId: string) => {
    if (!activePlan) return;
    if (activePlan.weeks.length <= 1) {
      showPeriodizationNotice("info", "Ein Periodisierungsplan muss mindestens eine Woche enthalten.");
      return;
    }
    setConfirmDialogConfig({
      title: "Woche entfernen?",
      message: "Möchtest du diese Woche wirklich entfernen? Alle Trainingstage dieser Woche werden gelöscht.",
      confirmLabel: "Woche entfernen",
      variant: "danger",
      onConfirm: () => {
        setActivePlan(prev => {
          if (!prev) return prev;
          const remainingWeeks = prev.weeks.filter(w => w.id !== weekId);
          const renumberedWeeks = remainingWeeks.map((w, idx) => ({
            ...w,
            weekNumber: idx + 1
          }));
          return {
            ...prev,
            weeks: renumberedWeeks
          };
        });
        setIsDirty(true);
        setConfirmDialogConfig(null);
      }
    });
  };

  const handleDirectPlanSession = (week: MesoWeek, day: WeeklyTrainingDay, calculatedOrManualDate: string) => {
    const phase = activePlan?.phases.find(p => p.id === week.phaseId);
    const phaseName = phase?.name || "Trainingsphase";

    const computedDate = calculatedOrManualDate || getCalculatedDateForDay(activePlan?.startDate || "", week.weekNumber, day.dayName) || new Date().toISOString().split("T")[0];
    const teamVal = activePlan?.team && activePlan.team !== "all" ? activePlan.team : "";

    const autoTitle = day.learningGoal || day.focus ? `${day.dayName}: ${day.learningGoal || day.focus}` : `Trainingseinheit (${day.dayName})`;

    const initialNotes = day.notes || "";

    handlePlanSessionWithUnsavedCheck({
      title: autoTitle,
      date: computedDate,
      team: teamVal,
      gamePhase: day.gamePhase || week.gamePhase || "",
      learningGoal: day.learningGoal || day.dailyGoal || day.focus || "",
      principle: day.principle || week.principle || "",
      dayFunction: day.dayFunction || "",
      methodology: day.methodology || week.methodology || "",
      intensity: day.intensity || "Medium",
      cognitiveLoad: day.cognitiveLoad || "Mittel",
      videoInput: day.videoInput || "",
      coachTeam: day.coachTeam || "",
      athletics: day.athletics || day.specialistInput || "",
      goalkeeper: day.goalkeeper || "",
      playerCount: day.playerCount || "",
      pitch: day.pitch || "",
      durationMinutes: day.durationMinutes || (day.type === "rest" ? 0 : 90),
      athleticNotes: day.athletics || day.specialistInput || "",
      goalkeeperNotes: day.goalkeeper || "",
      notes: initialNotes,
      weeklyGoal: (week as any).weeklyGoal?.goalDescription || week.learningGoal || week.tacticalFocus || "",
      periodizationLink: {
        planId: activePlan?.id || "",
        weekId: week.id,
        dayId: day.id,
        weekNumber: week.weekNumber,
        calendarWeek: week.calendarWeek ? String(week.calendarWeek) : undefined,
        dayName: day.dayName,
        weeklyGoal: (week as any).weeklyGoal?.goalDescription || week.learningGoal || week.tacticalFocus || ""
      }
    });
  };


  // Share Plan Link States
  const [sharing, setSharing] = useState(false);
  const [sharedLink, setSharedLink] = useState<string | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleSharePlan = async () => {
    if (!activePlan) return;
    setSharing(true);
    try {
      // Save the plan to the public read-only shared_plans collection
      const sharedId = await sharePeriodizationPlanAsync(activePlan, user?.uid || 'anonymous');
      const link = `${window.location.origin}/?sharedPeriodizationId=${sharedId}`;
      setSharedLink(link);
      setIsShareModalOpen(true);
    } catch (err: any) {
      console.error("Error sharing plan:", err);
      showPeriodizationNotice("error", "Fehler beim Erstellen des Teilungs-Links: " + (err.message || "Unbekannter Fehler"));
    } finally {
      setSharing(false);
    }
  };

  // Exercise Link Modal
  const [linkingWeekId, setLinkingWeekId] = useState<string | null>(null);
  const [searchExerciseTerm, setSearchExerciseTerm] = useState("");
  const [isExerciseLinkOpen, setIsExerciseLinkOpen] = useState(false);

  // Session Link Modal
  const [linkingSessionWeekId, setLinkingSessionWeekId] = useState<string | null>(null);
  const [linkingSessionDay, setLinkingSessionDay] = useState<{ weekId: string; dayId: string } | null>(null);
  const [searchSessionTerm, setSearchSessionTerm] = useState("");
  const [isSessionLinkOpen, setIsSessionLinkOpen] = useState(false);
  
  const [viewingSession, setViewingSession] = useState<TrainingSession | null>(null);

  const [dayOverviewMode, setDayOverviewMode] = useState<"cockpit" | "table" | "table-edit">("cockpit");
  const tableEditMode = dayOverviewMode === "table-edit";
  const setTableEditMode = (edit: boolean | ((prev: boolean) => boolean)) => {
    if (typeof edit === "function") {
      setDayOverviewMode(prev => (prev === "table-edit" ? "table" : "table-edit"));
    } else {
      setDayOverviewMode(edit ? "table-edit" : "table");
    }
  };

  // Quick edit day dialog modal state
  const [editingDayData, setEditingDayData] = useState<{
    weekId: string;
    weekNumber: number;
    day: WeeklyTrainingDay;
    weekTacticalFocus: string;
    weekTechnicalFocus: string;
  } | null>(null);
  const [isEditDayModalOpen, setIsEditDayModalOpen] = useState(false);

  // Add Day to week modal state
  const [targetWeekForNewDay, setTargetWeekForNewDay] = useState<string>("");
  const [isAddDayModalOpen, setIsAddDayModalOpen] = useState(false);
  const [newDayForm, setNewDayForm] = useState<WeeklyTrainingDay>({
    id: "",
    dayName: "Dienstag",
    type: "training",
    dayFunction: "Entwickeln (Schwerpunkt)",
    focus: "",
    learningGoal: "",
    gamePhase: "",
    principle: "",
    methodology: "",
    individualization: "",
    intensity: "Medium",
    cognitiveLoad: "Mittel",
    videoInput: "",
    specialistInput: "",
    durationMinutes: 90,
    notes: ""
  });

  const handleUpdateDay = (weekId: string, dayId: string, updates: Partial<WeeklyTrainingDay>) => {
    if (!activePlan) return;
    const targetWeek = activePlan.weeks.find(w => w.id === weekId);
    const targetDay = targetWeek?.trainingDays?.find(d => d.id === dayId);

    const updatedWeeks = activePlan.weeks.map(w => {
      if (w.id !== weekId) return w;
      const updatedDays = (w.trainingDays || []).map(d => {
        if (d.id !== dayId) return d;
        return { ...d, ...updates };
      });
      return { ...w, trainingDays: updatedDays };
    });
    const updatedPlan = { ...activePlan, weeks: updatedWeeks };
    setActivePlan(updatedPlan);
    setIsDirty(true);

    if (targetWeek && targetDay) {
      const mergedDay = { ...targetDay, ...updates };
      const daySessions = (sessions || []).filter(s => {
        if (mergedDay.sessionIds?.includes(s.id)) return true;
        if (s.periodizationLink?.dayId === dayId) return true;
        if (s.periodizationLink?.weekId === weekId && s.periodizationLink?.dayName === targetDay.dayName) return true;
        return false;
      });
      mergedDay.sessionIds = Array.from(new Set([...(mergedDay.sessionIds || []), ...daySessions.map(s => s.id)]));
      syncPeriodizationDayToSessions(mergedDay, targetWeek, activePlan.team, {
        previousDayName: targetDay.dayName,
        targetDate: mergedDay.date,
        planId: activePlan.id
      }).catch(e => console.error("Error syncing day updates to sessions:", e));

      if (updates.date) {
        for (const s of daySessions) {
          updateSession(s.id, { date: updates.date }).catch(e => console.error("Error updating session date:", e));
        }
      }
    }
  };

  const handleDeleteDay = (weekId: string, dayId: string) => {
    if (!activePlan) return;
    const GERMAN_WEEKDAYS = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
    const updatedWeeks = activePlan.weeks.map(w => {
      if (w.id !== weekId) return w;
      const current = w.trainingDays || [];
      const colDayNames = current.map(d => d.dayName);
      const filtered = current.filter(d => d.id !== dayId);
      const remapped = filtered.map((d, i) => ({
        ...d,
        dayName: colDayNames[i] || GERMAN_WEEKDAYS[i % 7] || d.dayName
      }));
      return { ...w, trainingDays: remapped };
    });
    setActivePlan({ ...activePlan, weeks: updatedWeeks });
    setIsDirty(true);
  };

  const handleSaveEditingDay = () => {
    if (!editingDayData) return;
    handleUpdateDay(editingDayData.weekId, editingDayData.day.id, editingDayData.day);
    setIsEditDayModalOpen(false);
    setEditingDayData(null);
  };

  const handleCreateNewDaySubmit = () => {
    if (!activePlan || !targetWeekForNewDay) return;
    const newDay: WeeklyTrainingDay = {
      ...newDayForm,
      id: `day-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    };
    const updatedWeeks = activePlan.weeks.map(w => {
      if (w.id !== targetWeekForNewDay) return w;
      return {
        ...w,
        trainingDays: [...(w.trainingDays || []), newDay]
      };
    });
    setActivePlan({ ...activePlan, weeks: updatedWeeks });
    setIsDirty(true);
    setIsAddDayModalOpen(false);
    setNewDayForm({
      id: "",
      dayName: "Dienstag",
      type: "training",
      dayFunction: "Entwickeln (Schwerpunkt)",
      focus: "",
      learningGoal: "",
      gamePhase: "",
      principle: "",
      methodology: "",
      individualization: "",
      intensity: "Medium",
      cognitiveLoad: "Mittel",
      videoInput: "",
      specialistInput: "",
      durationMinutes: 90,
      notes: ""
    });
  };

  // Subscriptions to existing data
  useEffect(() => {
    const unsubTeams = subscribeToTeams(setTeams);
    const unsubEx = subscribeToExercises(setExercises);
    const unsubSessions = subscribeToSessions(setSessions);
    
    const unsubPlans = subscribeToPeriodizationPlans((loadedPlans) => {
      setPlans(loadedPlans);
      setActivePlan((currentActive) => {
        if (isDirtyRef.current) {
          return currentActive; // Don't overwrite if we have unsaved local edits
        }

        const permittedPlans = canSeeAllPeriodizations
          ? loadedPlans
          : loadedPlans.filter(p => isTeamAllowed(p.team));

        const currTeam = selectedTeamRef.current;
        if (currTeam !== "all") {
          const matchingForTeam = permittedPlans.filter(
            p => p.team?.toLowerCase().trim() === currTeam.toLowerCase().trim()
          );
          if (matchingForTeam.length > 0) {
            if (currentActive && matchingForTeam.some(p => p.id === currentActive.id)) {
              return matchingForTeam.find(p => p.id === currentActive.id) || matchingForTeam[0];
            }
            return matchingForTeam[0];
          }
          return null; // Selected team has no plans
        }

        // currTeam === "all"
        if (permittedPlans.length === 0) {
          return null;
        }

        if (currentActive && permittedPlans.some(p => p.id === currentActive.id)) {
          const matching = permittedPlans.find(p => p.id === currentActive.id);
          if (matching) return matching;
        }

        // Prioritize plan for user's team if available and permitted
        if (profile?.team && isTeamAllowed(profile.team)) {
          const myTeamPlan = permittedPlans.find(
            p => p.team?.toLowerCase().trim() === profile.team?.toLowerCase().trim()
          );
          if (myTeamPlan) return myTeamPlan;
        }

        return permittedPlans[0] || null;
      });
    });

    return () => {
      unsubTeams();
      unsubEx();
      unsubSessions();
      unsubPlans();
    };
  }, [profile?.team, canSeeAllPeriodizations, isTeamAllowed]);

  // Reactively auto-select user's team and their team's plan on initial profile load (if not manually changed)
  useEffect(() => {
    if (userHasManuallyChangedTeamRef.current) return;

    if (profile?.team && isTeamAllowed(profile.team)) {
      setSelectedTeam(profile.team);
      selectedTeamRef.current = profile.team;
      if (!isDirtyRef.current) {
        const teamPlan = plans.find(
          p => p.team?.toLowerCase().trim() === profile.team?.toLowerCase().trim()
        );
        if (teamPlan) {
          setActivePlan(teamPlan);
          const currentWeekId = findCurrentOrClosestWeekId(teamPlan);
          if (currentWeekId) {
            setCockpitWeekId(currentWeekId);
          }
        }
      }
    } else if (!canSeeAllPeriodizations && allowedPeriodizationTeams.length === 1) {
      const singleTeam = allowedPeriodizationTeams[0];
      setSelectedTeam(singleTeam);
      selectedTeamRef.current = singleTeam;
      if (!isDirtyRef.current) {
        const teamPlan = plans.find(
          p => p.team?.toLowerCase().trim() === singleTeam.toLowerCase().trim()
        );
        if (teamPlan) {
          setActivePlan(teamPlan);
          const currentWeekId = findCurrentOrClosestWeekId(teamPlan);
          if (currentWeekId) {
            setCockpitWeekId(currentWeekId);
          }
        }
      }
    }
  }, [profile?.team, plans, canSeeAllPeriodizations, allowedPeriodizationTeams, isTeamAllowed]);

  // Guard: Ensure selectedTeam is not pointing to an unauthorized team
  useEffect(() => {
    if (!canSeeAllPeriodizations && selectedTeam !== "all" && !isTeamAllowed(selectedTeam)) {
      const fallback = (profile?.team && isTeamAllowed(profile.team))
        ? profile.team
        : (allowedPeriodizationTeams[0] || "all");
      setSelectedTeam(fallback);
      selectedTeamRef.current = fallback;
    }
  }, [canSeeAllPeriodizations, selectedTeam, isTeamAllowed, profile?.team, allowedPeriodizationTeams]);

  // Seeding effect removed as requested to keep periodization plans empty by default

  // Auto-select current week when activePlan is loaded or changed
  useEffect(() => {
    if (activePlan && activePlan.weeks && activePlan.weeks.length > 0) {
      const currentWeekExists = activePlan.weeks.some(w => w.id === cockpitWeekId);
      if (!cockpitWeekId || !currentWeekExists) {
        const currentWeekId = findCurrentOrClosestWeekId(activePlan);
        if (currentWeekId) {
          setCockpitWeekId(currentWeekId);
        }
      }
    }
  }, [activePlan?.id, activePlan?.startDate]);

  // Navigate directly to target plan and target week (e.g. from "Zurück zur Wochendramaturgie" in session planning)
  useEffect(() => {
    if (!targetPlanId && !targetWeekId) return;

    if (targetPlanId && plans.length > 0) {
      const matched = plans.find(p => p.id === targetPlanId);
      if (matched && isTeamAllowed(matched.team)) {
        setActivePlan(matched);
        setSelectedTeam(matched.team || "all");
        if (targetWeekId) {
          setCockpitWeekId(targetWeekId);
        } else {
          const currentWeekId = findCurrentOrClosestWeekId(matched);
          if (currentWeekId) setCockpitWeekId(currentWeekId);
        }
        setDayOverviewMode("cockpit");
      }
    } else if (targetWeekId && activePlan) {
      setCockpitWeekId(targetWeekId);
      setDayOverviewMode("cockpit");
    }

    if (onClearTarget) {
      onClearTarget();
    }
  }, [targetPlanId, targetWeekId, plans, activePlan]);

  // Set active plan
  const applySelectPlan = (plan: PeriodizationPlan) => {
    setActivePlan(plan);
    setIsDirty(false);
    const currentWeekId = findCurrentOrClosestWeekId(plan);
    if (currentWeekId) {
      setCockpitWeekId(currentWeekId);
    }
  };

  const handleSelectPlan = (plan: PeriodizationPlan) => {
    if (isDirty) {
      setConfirmDialogConfig({
        title: "Ungespeicherte Änderungen verwerfen?",
        message: "Du hast ungespeicherte Änderungen. Möchtest du diese wirklich verwerfen und den Plan wechseln?",
        confirmLabel: "Verwerfen & wechseln",
        variant: "warning",
        onConfirm: () => {
          applySelectPlan(plan);
          setConfirmDialogConfig(null);
        }
      });
      return;
    }
    applySelectPlan(plan);
  };

  // Create customized plan
  const handleCreatePlanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlanTitle || !newPlanTeam) return;

    // Build weeks
    const generatedWeeks: MesoWeek[] = [];
    const weeksCount = Number(newPlanWeeks) || 12;

    // Distribute weeks equally into 3 basic phases
    const phase1End = Math.floor(weeksCount * 0.33);
    const phase2End = Math.floor(weeksCount * 0.66);

    const phases: MacroPhase[] = [
      {
        id: `ph1-${Date.now()}`,
        name: "Vorbereitungsphase I (Grundlagen)",
        tacticalTheme: "Kompaktheit & Grundprinzipien",
        startWeek: 1,
        endWeek: phase1End,
        goals: "Einführung in die wichtigsten Taktikschwerpunkte",
        color: "bg-blue-50 text-blue-700 border-blue-200 ring-blue-500/30 text-blue-600 bg-blue-50/50 hover:bg-blue-50"
      },
      {
        id: `ph2-${Date.now()}`,
        name: "Vorbereitungsphase II (Spezifisch)",
        tacticalTheme: "Zonenverhalten & Spielaufbauschemata",
        startWeek: phase1End + 1,
        endWeek: phase2End,
        goals: "Automatisches Ablaufen der Spielmuster unter Wettkampfdruck",
        color: "bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/30 text-emerald-600 bg-emerald-50/50 hover:bg-emerald-50"
      },
      {
        id: `ph3-${Date.now()}`,
        name: "Wettkampfsaison (Feinschliff)",
        tacticalTheme: "Spielfluss & Restabsicherung",
        startWeek: phase2End + 1,
        endWeek: weeksCount,
        goals: "Qualitative Überlegenheit im Wettkampf sichern",
        color: "bg-purple-50 text-purple-700 border-purple-200 ring-purple-500/30 text-purple-600 bg-purple-50/50 hover:bg-purple-50"
      }
    ];

    for (let i = 1; i <= weeksCount; i++) {
      let phaseId = phases[0].id;
      if (i > phase1End && i <= phase2End) phaseId = phases[1].id;
      else if (i > phase2End) phaseId = phases[2].id;

      const weekKW = getISOWeekNumber(getCalculatedDateForDay(newPlanStart, i, "Montag"));
      const weekDays = createTemplateDays(DEFAULT_WEEKLY_TEMPLATE).map(td => ({
        ...td,
        date: newPlanStart ? getCalculatedDateForDay(newPlanStart, i, td.dayName) : td.date
      }));
      generatedWeeks.push({
        id: `week-${Date.now()}-${i}`,
        weekNumber: i,
        phaseId: phaseId,
        calendarWeek: weekKW ? String(weekKW) : String(i),
        learningGoal: weekKW ? `KW ${weekKW}` : `Woche ${i}`,
        tacticalFocus: i === 1 ? "Aufwärmtaktik: 2 gegen 2" : "Hier taktische Ziele eintragen...",
        technicalFocus: "Technisches Element eintragen...",
        physicalLoad: i % 3 === 0 ? "High" : "Medium",
        notes: "",
        exerciseIds: [],
        sessionIds: [],
        trainingDays: weekDays
      });
    }

    const newPlan: PeriodizationPlan = {
      id: `plan-${Date.now()}`,
      title: newPlanTitle,
      team: newPlanTeam,
      startDate: newPlanStart,
      endDate: newPlanEnd,
      description: newPlanDescription,
      phases,
      weeks: generatedWeeks,
      defaultWeeklyTemplate: DEFAULT_WEEKLY_TEMPLATE,
      createdAt: Date.now(),
      createdBy: user?.uid
    };

    try {
      await savePeriodizationPlan(newPlan);
      setActivePlan(newPlan);
      setIsDirty(false);
      setIsCreateModalOpen(false);

      // Reset fields
      setNewPlanTitle("");
      setNewPlanTeam("");
      setNewPlanDescription("");
    } catch (err) {
      console.error("Error creating plan:", err);
    }
  };

  // 1-Click Starter for Team-Centric Periodization: Starts with current calendar week (1 Week)
  const handleStartTeamPeriodization = async (teamName: string) => {
    if (!teamName || teamName === "all") return;
    if (!isTeamAllowed(teamName)) return;

    const todayIso = getTodayIsoDate();
    const currentKW = getISOWeekNumber(todayIso);
    // Find current Monday using safe UTC math
    const todayParts = parseDateParts(todayIso)!;
    const nowUtc = new Date(Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day, 12, 0, 0));
    const dayOfWeek = nowUtc.getUTCDay();
    const daysToSubtract = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const monUtc = new Date(nowUtc.getTime());
    monUtc.setUTCDate(monUtc.getUTCDate() - daysToSubtract);
    const startDate = `${monUtc.getUTCFullYear()}-${String(monUtc.getUTCMonth() + 1).padStart(2, "0")}-${String(monUtc.getUTCDate()).padStart(2, "0")}`;
    const sunUtc = new Date(monUtc.getTime());
    sunUtc.setUTCDate(sunUtc.getUTCDate() + 6);
    const endDate = `${sunUtc.getUTCFullYear()}-${String(sunUtc.getUTCMonth() + 1).padStart(2, "0")}-${String(sunUtc.getUTCDate()).padStart(2, "0")}`;

    const initialPhase: MacroPhase = {
      id: `ph1-${Date.now()}`,
      name: "Saisonverlauf",
      tacticalTheme: "Hauptschwerpunkt",
      startWeek: 1,
      endWeek: 1,
      goals: "Fortlaufende Saison- und Wochenplanung",
      color: "bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/30 text-emerald-600 bg-emerald-50/50 hover:bg-emerald-50"
    };

    const initialWeekDays = createTemplateDays(DEFAULT_WEEKLY_TEMPLATE).map(td => ({
      ...td,
      date: getCalculatedDateForDay(startDate, 1, td.dayName)
    }));

    const initialWeek: MesoWeek = {
      id: `week-${Date.now()}-1`,
      weekNumber: 1,
      phaseId: initialPhase.id,
      calendarWeek: currentKW ? String(currentKW) : "1",
      learningGoal: currentKW ? `KW ${currentKW}` : "KW 1",
      tacticalFocus: "Taktischen Schwerpunkt für diese Woche eintragen...",
      technicalFocus: "Technischen Schwerpunkt eintragen...",
      physicalLoad: "Medium",
      notes: "",
      exerciseIds: [],
      sessionIds: [],
      trainingDays: initialWeekDays
    };

    const newPlan: PeriodizationPlan = {
      id: getCanonicalPlanIdForTeam(teamName),
      title: `Periodisierung ${teamName}`,
      team: teamName,
      startDate,
      endDate,
      description: `Woche-für-Woche Periodisierung für die Mannschaft ${teamName}.`,
      phases: [initialPhase],
      weeks: [initialWeek],
      defaultWeeklyTemplate: DEFAULT_WEEKLY_TEMPLATE,
      createdAt: Date.now(),
      createdBy: user?.uid
    };

    try {
      await savePeriodizationPlan(newPlan);
      setActivePlan(newPlan);
      setCockpitWeekId(initialWeek.id);
      setIsDirty(false);
    } catch (err) {
      console.error("Error starting team periodization:", err);
    }
  };

  const [isSyncingFromSessions, setIsSyncingFromSessions] = useState(false);
  const [autoRecoveryStatus, setAutoRecoveryStatus] = useState<string | null>(null);

  // CRITICAL: Background auto-sync is completely deactivated as requested to avoid overwriting coach's manual dramaturgy days.
  // A manual emergency button is provided exclusively for superusers.
  const handleSyncFromSessions = async () => {
    if (!isSuperuser) return;
    try {
      setIsSyncingFromSessions(true);
      const result = await autoRestoreAllTeamPeriodizationPlans(sessions, plans);
      if (result.restoredTeamCount > 0 || result.updatedPlanCount > 0) {
        setAutoRecoveryStatus(`Wiederherstellung abgeschlossen: ${result.totalWeeksSynchronized} Kalenderwochen synchronisiert.`);
        setTimeout(() => setAutoRecoveryStatus(null), 5000);
      } else {
        setAutoRecoveryStatus("Alle Periodisierungspläne sind bereits aktuell.");
        setTimeout(() => setAutoRecoveryStatus(null), 4000);
      }
    } catch (err: any) {
      console.error("Fehler beim Notfall-Synchronisieren aus Einheiten:", err);
    } finally {
      setIsSyncingFromSessions(false);
    }
  };

  const handleCreateDefaultPlanForTeam = handleStartTeamPeriodization;

  // Load original presets as additional templates (without deleting any existing plans)
  const handleResetPresets = () => {
    setIsResetPresetsModalOpen(true);
  };

  const confirmResetPresets = async () => {
    try {
      // Save the brand new presets clean without deleting any existing plans
      for (const preset of PLAN_PRESETS) {
        const freshId = `preset-${preset.id.replace('preset-', '')}-${Date.now()}`;
        await savePeriodizationPlan({
          ...preset,
          id: freshId,
          createdBy: user?.uid || 'superuser',
          createdAt: Date.now()
        });
      }
      setIsDirty(false);
      setIsResetPresetsModalOpen(false);
    } catch (e) {
      console.error("Error loading periodization presets:", e);
    }
  };

  // Update a single week fields (Local only, marks as dirty; auto-saves if trainingDays changed)
  const handleUpdateWeek = (weekId: string, updates: Partial<MesoWeek>, options?: { silent?: boolean }) => {
    if (!activePlan) return;

    const targetWeek = activePlan.weeks.find(w => w.id === weekId);
    const updatedWeeks = activePlan.weeks.map(w => {
      if (w.id === weekId) {
        return { ...w, ...updates };
      }
      return w;
    });

    const updatedPlan = { ...activePlan, weeks: updatedWeeks };
    setActivePlan(updatedPlan);

    // Automatische Ergänzungen beim Anzeigen (z. B. Standard-Tage für leere
    // Wochen) nur lokal übernehmen – nicht speichern, nicht als geändert markieren.
    if (options?.silent) return;

    setIsDirty(true);

    if (updates.trainingDays && targetWeek) {
      savePeriodizationPlan(updatedPlan).catch(err => {
        console.error("Error auto-saving plan after trainingDays update:", err);
      });

      // Synchronize training days to sessions in real time!
      for (const d of updates.trainingDays) {
        syncPeriodizationDayToSessions(d, { ...targetWeek, ...updates }, activePlan.team, {
          targetDate: d.date,
          planId: activePlan.id
        }).catch(e => console.error("Error syncing day from week update to sessions:", e));
      }
    }
  };

  // Open Add Phase Modal
  const handleOpenAddPhaseModal = () => {
    const lastPhase = activePlan?.phases[activePlan.phases.length - 1];
    const nextPhaseNum = (activePlan?.phases.length || 0) + 1;
    setNewPhaseData({
      name: `Phase ${nextPhaseNum} (z. B. Playoffs / Rückrunde)`,
      tacticalTheme: "Taktischer Schwerpunkt",
      durationWeeks: 4,
      color: "bg-purple-500",
      goals: ""
    });
    setIsAddPhaseModalOpen(true);
  };

  // Submit Add Phase
  const handleAddPhaseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan) return;

    const lastPhase = activePlan.phases[activePlan.phases.length - 1];
    const startWeek = lastPhase ? lastPhase.endWeek + 1 : 1;
    const duration = Math.max(1, Number(newPhaseData.durationWeeks) || 4);
    const endWeek = startWeek + duration - 1;

    const newPhase: MacroPhase = {
      id: `phase-${Date.now()}`,
      name: newPhaseData.name.trim() || "Neue Phase",
      tacticalTheme: newPhaseData.tacticalTheme.trim() || "Taktischer Schwerpunkt",
      startWeek,
      endWeek,
      color: newPhaseData.color || "bg-purple-500",
      goals: newPhaseData.goals.trim() || ""
    };

    const updatedPhases = [...activePlan.phases, newPhase];
    const currentTemplate = activePlan.defaultWeeklyTemplate || DEFAULT_WEEKLY_TEMPLATE;
    const updatedWeeks = [...activePlan.weeks];

    // Create any new weeks needed
    for (let w = updatedWeeks.length + 1; w <= endWeek; w++) {
      const tempPlan: PeriodizationPlan = { ...activePlan, weeks: updatedWeeks };
      const nextBoundaries = calculateNextWeekBoundaries(tempPlan);
      const templateDays = createTemplateDays(currentTemplate).map((td, i) => ({
        ...td,
        date: nextBoundaries.daysIso[i] || td.date,
        sessionIds: []
      }));
      updatedWeeks.push({
        id: `week-${nextBoundaries.isoYear}-KW${nextBoundaries.calendarWeek}-${(activePlan.team || "team").toLowerCase().replace(/[^a-z0-9]/g, "-")}-${Date.now()}-${w}`,
        weekNumber: w,
        phaseId: newPhase.id,
        calendarWeek: nextBoundaries.calendarWeek,
        dateRange: nextBoundaries.dateRangeFormatted,
        learningGoal: `KW ${nextBoundaries.calendarWeek}`,
        tacticalFocus: `${newPhase.tacticalTheme} (Fokus W${w})`,
        technicalFocus: "Technischen Schwerpunkt eintragen...",
        physicalLoad: "Medium",
        notes: "",
        exerciseIds: [],
        sessionIds: [],
        trainingDays: templateDays,
        weeklyGoalDetails: {
          goalDescription: `KW ${nextBoundaries.calendarWeek}`,
          principles: []
        }
      });
    }

    const finalWeeks = updatedWeeks.map(w => {
      const matchedPhase = updatedPhases.find(ph => w.weekNumber >= ph.startWeek && w.weekNumber <= ph.endWeek);
      return {
        ...w,
        phaseId: matchedPhase ? matchedPhase.id : w.phaseId
      };
    });

    const lastDaySunday = finalWeeks[finalWeeks.length - 1]?.trainingDays?.slice().reverse().find(d => Boolean(d.date))?.date;
    const calculatedEndDate = lastDaySunday || getCalculatedDateForDay(activePlan.startDate, finalWeeks.length, "Sonntag") || activePlan.endDate;

    setActivePlan({
      ...activePlan,
      phases: updatedPhases,
      weeks: finalWeeks,
      endDate: calculatedEndDate
    });
    setIsDirty(true);
    setIsAddPhaseModalOpen(false);
  };

  // Confirm Delete Phase
  const handleConfirmDeletePhase = () => {
    if (!activePlan || !phaseToDelete) return;

    if (activePlan.phases.length <= 1) {
      showPeriodizationNotice("info", "Ein Periodisierungsplan muss mindestens eine Makrozyklus-Phase enthalten.");
      setIsDeletePhaseConfirmOpen(false);
      setPhaseToDelete(null);
      return;
    }

    const remainingPhases = activePlan.phases.filter(p => p.id !== phaseToDelete.id);

    // Re-calculate contiguous start/end weeks for remaining phases
    let currentStart = 1;
    const normalizedPhases = remainingPhases.map(phase => {
      const duration = Math.max(1, phase.endWeek - phase.startWeek + 1);
      const newStart = currentStart;
      const newEnd = currentStart + duration - 1;
      currentStart = newEnd + 1;
      return {
        ...phase,
        startWeek: newStart,
        endWeek: newEnd
      };
    });

    const newTotalWeeks = normalizedPhases[normalizedPhases.length - 1].endWeek;

    // Adjust weeks to match newTotalWeeks
    let updatedWeeks = activePlan.weeks.slice(0, newTotalWeeks);
    updatedWeeks = updatedWeeks.map((w, idx) => {
      const wNum = idx + 1;
      const matchedPhase = normalizedPhases.find(ph => wNum >= ph.startWeek && wNum <= ph.endWeek);
      return {
        ...w,
        weekNumber: wNum,
        phaseId: matchedPhase ? matchedPhase.id : normalizedPhases[0].id
      };
    });

    const newEndDate = getCalculatedDateForDay(activePlan.startDate, updatedWeeks.length, "Sonntag") || activePlan.endDate;

    setActivePlan({
      ...activePlan,
      phases: normalizedPhases,
      weeks: updatedWeeks,
      endDate: newEndDate
    });

    setIsDirty(true);
    setIsDeletePhaseConfirmOpen(false);
    if (editingPhase?.id === phaseToDelete.id) {
      setIsPhaseModalOpen(false);
      setEditingPhase(null);
    }
    setPhaseToDelete(null);
  };

  // Move / Reorder Phase
  const handleMovePhase = (phaseId: string, direction: 'up' | 'down') => {
    if (!activePlan) return;
    const index = activePlan.phases.findIndex(p => p.id === phaseId);
    if (index === -1) return;

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= activePlan.phases.length) return;

    const reorderedPhases = [...activePlan.phases];
    const [movedPhase] = reorderedPhases.splice(index, 1);
    reorderedPhases.splice(targetIndex, 0, movedPhase);

    let currentStart = 1;
    const normalizedPhases = reorderedPhases.map(phase => {
      const duration = Math.max(1, phase.endWeek - phase.startWeek + 1);
      const newStart = currentStart;
      const newEnd = currentStart + duration - 1;
      currentStart = newEnd + 1;
      return {
        ...phase,
        startWeek: newStart,
        endWeek: newEnd
      };
    });

    const updatedWeeks = activePlan.weeks.map(w => {
      const matchedPhase = normalizedPhases.find(ph => w.weekNumber >= ph.startWeek && w.weekNumber <= ph.endWeek);
      return {
        ...w,
        phaseId: matchedPhase ? matchedPhase.id : w.phaseId
      };
    });

    setActivePlan({
      ...activePlan,
      phases: normalizedPhases,
      weeks: updatedWeeks
    });
    setIsDirty(true);
  };

  // Save modified phase locally (marks as dirty)
  const handleSavePhaseEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePlan || !editingPhase) return;

    const updatedPhases = activePlan.phases.map(p => 
      p.id === editingPhase.id ? editingPhase : p
    );

    // Sort phases by startWeek
    updatedPhases.sort((a, b) => a.startWeek - b.startWeek);

    // Determine total weeks needed
    const maxEndWeek = Math.max(...updatedPhases.map(p => p.endWeek), activePlan.weeks.length);
    const currentTemplate = activePlan.defaultWeeklyTemplate || DEFAULT_WEEKLY_TEMPLATE;
    const updatedWeeks = [...activePlan.weeks];

    for (let w = updatedWeeks.length + 1; w <= maxEndWeek; w++) {
      const matchedPhase = updatedPhases.find(ph => w >= ph.startWeek && w <= ph.endWeek);
      const prevWeek = updatedWeeks[updatedWeeks.length - 1];
      const newMonday = prevWeek
        ? addDaysIso(getWeekMondayIso(prevWeek, activePlan.startDate), 7)
        : getWeekMondayIso({ weekNumber: w } as any, activePlan.startDate);
      updatedWeeks.push({
        calendarWeek: newMonday ? getISOWeekNumber(newMonday) : undefined,
        id: `week-${Date.now()}-${w}`,
        weekNumber: w,
        phaseId: matchedPhase ? matchedPhase.id : (updatedPhases[0]?.id || "ph1"),
        tacticalFocus: "Taktischen Schwerpunkt eintragen...",
        technicalFocus: "Technischen Schwerpunkt eintragen...",
        physicalLoad: "Medium",
        notes: "",
        exerciseIds: [],
        sessionIds: [],
        trainingDays: createTemplateDays(currentTemplate, newMonday || undefined)
      });
    }

    const finalWeeks = updatedWeeks.map(w => {
      const matchedPhase = updatedPhases.find(ph => w.weekNumber >= ph.startWeek && w.weekNumber <= ph.endWeek);
      return {
        ...w,
        phaseId: matchedPhase ? matchedPhase.id : w.phaseId
      };
    });

    const newEndDate = getCalculatedDateForDay(activePlan.startDate, finalWeeks.length, "Sonntag") || activePlan.endDate;

    setActivePlan({
      ...activePlan,
      phases: updatedPhases,
      weeks: finalWeeks,
      endDate: newEndDate
    });
    setIsDirty(true);
    setIsPhaseModalOpen(false);
    setEditingPhase(null);
  };

  // Save active plan changes to the database
  const handleSaveActivePlan = async () => {
    if (!activePlan) return;
    setSavingPlan(true);
    try {
      await savePeriodizationPlan(activePlan);
      setIsDirty(false);
    } catch (err: any) {
      console.error("Error saving plan:", err);
      showPeriodizationNotice("error", "Fehler beim Speichern des Plans: " + (err.message || "Unbekannter Fehler"));
    } finally {
      setSavingPlan(false);
    }
  };

  // Discard local edits and reload last saved database version of current active plan
  const handleDiscardChanges = () => {
    if (!activePlan) return;
    const dbVersion = plans.find(p => p.id === activePlan.id);
    if (dbVersion) {
      setActivePlan(dbVersion);
    }
    setIsDirty(false);
  };

  // Inform parent container (e.g. App.tsx) about unsaved changes and provide save callback
  useEffect(() => {
    if (onUnsavedChangesChange) {
      onUnsavedChangesChange(isDirty, handleSaveActivePlan);
    }
    return () => {
      if (onUnsavedChangesChange) {
        onUnsavedChangesChange(false);
      }
    };
  }, [isDirty, activePlan, onUnsavedChangesChange]);

  // Window beforeunload listener: warn coach if leaving or reloading the page while edits are unsaved
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = "Du hast ungespeicherte Änderungen in deiner Periodisierung.";
        return e.returnValue;
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isDirty]);

  // Intercept direct session planning if there are unsaved changes
  const handlePlanSessionWithUnsavedCheck = (prefillData: any) => {
    if (isDirty) {
      setPendingSessionPrefill(prefillData);
      setPendingEditSessionId(null);
      setIsUnsavedSessionModalOpen(true);
    } else {
      onPlanSessionDirect?.(prefillData);
    }
  };

  // Intercept direct session editing if there are unsaved changes
  const handleEditSessionWithUnsavedCheck = (sessionId: string) => {
    if (isDirty) {
      setPendingEditSessionId(sessionId);
      setPendingSessionPrefill(null);
      setIsUnsavedSessionModalOpen(true);
    } else {
      onEditSessionDirect?.(sessionId);
    }
  };

  // User confirms saving before transitioning to session planning / editing
  const handleSaveAndProceedToSession = async () => {
    if (!activePlan) return;
    setSavingPlan(true);
    try {
      await savePeriodizationPlan(activePlan);
      setIsDirty(false);
      setIsUnsavedSessionModalOpen(false);
      if (pendingSessionPrefill && onPlanSessionDirect) {
        onPlanSessionDirect(pendingSessionPrefill);
      } else if (pendingEditSessionId && onEditSessionDirect) {
        onEditSessionDirect(pendingEditSessionId);
      }
      setPendingSessionPrefill(null);
      setPendingEditSessionId(null);
    } catch (err: any) {
      console.error("Error saving plan:", err);
      showPeriodizationNotice("error", "Fehler beim Speichern des Plans: " + (err.message || "Unbekannter Fehler"));
    } finally {
      setSavingPlan(false);
    }
  };

  // User explicitly wants to proceed to session planning / editing without saving
  const handleDiscardAndProceedToSession = () => {
    setIsUnsavedSessionModalOpen(false);
    if (pendingSessionPrefill && onPlanSessionDirect) {
      onPlanSessionDirect(pendingSessionPrefill);
    } else if (pendingEditSessionId && onEditSessionDirect) {
      onEditSessionDirect(pendingEditSessionId);
    }
    setPendingSessionPrefill(null);
    setPendingEditSessionId(null);
  };

  // User cancels and stays on the current periodization plan
  const handleCancelProceedToSession = () => {
    setIsUnsavedSessionModalOpen(false);
    setPendingSessionPrefill(null);
    setPendingEditSessionId(null);
  };

  // Plans accessible for current user based on team permissions
  const visiblePlansForUser = useMemo(() => {
    const list = canSeeAllPeriodizations
      ? [...plans]
      : plans.filter(p => isTeamAllowed(p.team));

    // Sort so user's team plans appear first!
    return list.sort((a, b) => {
      if (profile?.team) {
        const aIsMyTeam = a.team?.trim().toLowerCase() === profile.team.trim().toLowerCase() ? 1 : 0;
        const bIsMyTeam = b.team?.trim().toLowerCase() === profile.team.trim().toLowerCase() ? 1 : 0;
        if (aIsMyTeam !== bIsMyTeam) {
          return bIsMyTeam - aIsMyTeam;
        }
      }
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }, [plans, profile?.team, canSeeAllPeriodizations, isTeamAllowed]);

  const filteredPlans = visiblePlansForUser.filter(p => {
    if (selectedTeam === "all") return true;
    return (p.team || '').trim().toLowerCase() === selectedTeam.trim().toLowerCase();
  });

  // Unique Teams from the team registrations + existing visible plans, filtered by user permissions
  const planTeams = useMemo(() => {
    const canonicalMap = new Map<string, string>();
    const candidates: string[] = [];

    if (canSeeAllPeriodizations) {
      if (profile?.team) candidates.push(profile.team);
      teams.forEach(t => { if (t.name) candidates.push(t.name); });
      visiblePlansForUser.forEach(p => { if (p.team) candidates.push(p.team); });
    } else {
      allowedPeriodizationTeams.forEach(t => candidates.push(t));
      teams.forEach(t => {
        if (t.name && isTeamAllowed(t.name)) candidates.push(t.name);
      });
      visiblePlansForUser.forEach(p => {
        if (p.team && isTeamAllowed(p.team)) candidates.push(p.team);
      });
    }

    candidates.forEach(name => {
      const clean = (name || '').trim();
      if (clean && !canonicalMap.has(clean.toLowerCase())) {
        canonicalMap.set(clean.toLowerCase(), clean);
      }
    });

    const raw = Array.from(canonicalMap.values());
    return raw.sort((a, b) => {
      if (profile?.team) {
        if (a === profile.team) return -1;
        if (b === profile.team) return 1;
      }
      return a.localeCompare(b, "de");
    });
  }, [teams, visiblePlansForUser, profile?.team, canSeeAllPeriodizations, allowedPeriodizationTeams, isTeamAllowed]);

  const handleTeamSelectChange = (newTeam: string) => {
    userHasManuallyChangedTeamRef.current = true;

    if (newTeam !== "all" && !isTeamAllowed(newTeam)) {
      console.warn(`User does not have access to team periodization: ${newTeam}`);
      return;
    }

    setSelectedTeam(newTeam);
    selectedTeamRef.current = newTeam;

    if (newTeam === "all") {
      if (visiblePlansForUser.length > 0) {
        if (!activePlan || !visiblePlansForUser.some(p => p.id === activePlan.id)) {
          // If user has a team, prioritize their team plan
          const myTeamPlan = profile?.team
            ? visiblePlansForUser.find(p => p.team?.toLowerCase().trim() === profile.team?.toLowerCase().trim())
            : null;
          handleSelectPlan(myTeamPlan || visiblePlansForUser[0]);
        }
      } else {
        setActivePlan(null);
      }
    } else {
      const canonicalId = getCanonicalPlanIdForTeam(newTeam);
      const matching = visiblePlansForUser.filter(p => 
        p.id === canonicalId || p.team?.toLowerCase().trim() === newTeam.toLowerCase().trim()
      );
      if (matching.length > 0) {
        handleSelectPlan(matching[0]);
      } else {
        setActivePlan(null);
      }
    }
  };

  // Calculate stats for current active plan to render Bento Analytics
  const getPlanAnalytics = () => {
    if (!activePlan) return { low: 0, med: 0, high: 0, themes: {} as Record<string, number> };
    
    let low = 0, med = 0, high = 0;
    const themes: Record<string, number> = {};

    activePlan.weeks.forEach(w => {
      // Physisches Rating
      if (w.physicalLoad === "Low") low++;
      else if (w.physicalLoad === "Medium") med++;
      else if (w.physicalLoad === "High") high++;

      // Kategorisierung nach Text
      const text = (w.tacticalFocus || "").toLowerCase();
      let themeGroup = "Andere";
      if (text.includes("aufbau") || text.includes("spielaufbau") || text.includes("positionsspiel") || text.includes("ballbesitz")) {
        themeGroup = "Spielaufbau & Ballbesitz";
      } else if (text.includes("pressing") || text.includes("jagen") || text.includes("anlaufen")) {
        themeGroup = "Pressing & Gegenpressing";
      } else if (text.includes("umschalten") || text.includes("konter") || text.includes("transition")) {
        themeGroup = "Umschaltspiel";
      } else if (text.includes("verteidigen") || text.includes("kompakt") || text.includes("kette") || text.includes("verschieben")) {
        themeGroup = "Defensivverhalten";
      } else if (text.includes("flanke") || text.includes("abschluss") || text.includes("sturm") || text.includes("schusse")) {
        themeGroup = "Torabschluss & Flügelspiel";
      }
      
      themes[themeGroup] = (themes[themeGroup] || 0) + 1;
    });

    return { low, med, high, themes };
  };

  const analytics = getPlanAnalytics();
  const [isExportingPlanPdf, setIsExportingPlanPdf] = useState(false);

  // PDF & Druck: über den Druckdialog des Browsers („Als PDF speichern“)
  const handleExportPlanPdf = async () => {
    try {
      setIsExportingPlanPdf(true);
      const teamClean = (activePlan?.team || "Mannschaft").replace(/[^a-zA-Z0-9_-]/g, "_");
      const titleClean = (activePlan?.title || "Periodisierungsplan").replace(/[^a-zA-Z0-9_-]/g, "_");
      await printAsPdf(`${titleClean}_${teamClean}`);
    } finally {
      setIsExportingPlanPdf(false);
    }
  };

  // Print support with robust iframe and sandbox handling
  const handlePrint = () => {
    try {
      window.focus();
      window.print();
    } catch (e) {
      console.error("Print failed:", e);
      showPeriodizationNotice(
        "info",
        "Druckvorgang konnte nicht direkt im Vorschaufenster gestartet werden. Bitte öffne die App über 'In neuem Tab öffnen' oben rechts, um perfekt zu drucken oder als PDF zu speichern."
      );
    }
  };

  return (
    <div id="periodization-plan-container" className="space-y-8 animate-in fade-in duration-300 print:bg-white print:p-0">
      
      {/* Print-Only Title block */}
      <div className="hidden print:block text-center border-b pb-4 mb-6">
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Periodisierungsplan: {activePlan?.title}</h1>
        <p className="text-sm font-semibold text-slate-500 mt-1">Mannschaft: {activePlan?.team} | Zeitraum: {activePlan?.startDate} bis {activePlan?.endDate}</p>
        <p className="text-xs text-slate-400 mt-2 max-w-xl mx-auto">{activePlan?.description}</p>
      </div>

      {/* Top Controls Box (Sticky non-print header) */}
      <div className="print:hidden bg-white/95 backdrop-blur-md relative md:sticky md:top-0 z-40 px-4 py-3 sm:px-5 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 w-full md:w-auto">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-100 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight leading-tight">Wochenplanung</h1>
          </div>
          {/* Team selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Mannschaft:</span>
            <select
              value={selectedTeam}
              onChange={(e) => handleTeamSelectChange(e.target.value)}
              className="bg-white border border-slate-200 text-xs font-semibold rounded-lg px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-900 transition-all cursor-pointer min-w-[170px] h-8"
            >
              <option value="all">
                {canSeeAllPeriodizations 
                  ? "Alle Mannschaften" 
                  : allowedPeriodizationTeams.length > 0 
                    ? `Freigeschaltete Teams (${allowedPeriodizationTeams.length})` 
                    : "Keine Teams freigeschaltet"}
              </option>
              {planTeams.map((teamName) => {
                const isMyTeam = profile?.team && teamName.trim().toLowerCase() === profile.team.trim().toLowerCase();
                return (
                  <option key={teamName} value={teamName}>
                    {teamName}{isMyTeam ? " ★ (Mein Team)" : ""}
                  </option>
                );
              })}
            </select>
          </div>

          {activePlan && (
            <span className="text-xs text-slate-500 font-medium">
              · <strong className="font-semibold text-slate-800 tabular-nums">{activePlan.weeks.length}</strong> {activePlan.weeks.length === 1 ? "Trainingswoche" : "Trainingswochen"}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
          {/* Restore standard presets button */}
          <Button
            onClick={handleResetPresets}
            variant="outline"
            size="sm"
            className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium rounded-lg gap-1.5 cursor-pointer h-8 px-3 text-xs shadow-2xs"
            title="Standard-Periodisierungspläne (Muster-Vorlagen) laden"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            Musterpläne
          </Button>

          {isSuperuser && (
            <Button
              onClick={() => setIsEmergencyRecoveryModalOpen(true)}
              variant="outline"
              size="sm"
              className="border-rose-200 bg-rose-50/50 hover:bg-rose-100 text-rose-800 font-medium rounded-lg gap-1.5 cursor-pointer h-8 px-3 text-xs shadow-2xs"
              title="Notfall-Funktion für Superuser: Periodisierungspläne manuell aus Einheiten rekonstruieren"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-rose-600 ${isSyncingFromSessions ? 'animate-spin' : ''}`} />
              Notfall-Sync
            </Button>
          )}

          {activePlan ? (
            <Button
              onClick={handleAddWeek}
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg gap-1.5 shadow-xs cursor-pointer h-8 px-3 text-xs"
              title="Neue Woche zur Periodisierung hinzufügen"
            >
              <Plus className="w-3.5 h-3.5" />
              Woche hinzufügen
            </Button>
          ) : selectedTeam !== "all" ? (
            <Button
              onClick={() => handleStartTeamPeriodization(selectedTeam)}
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg gap-1.5 shadow-xs cursor-pointer h-8 px-3 text-xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Periodisierung für {selectedTeam} starten
            </Button>
          ) : null}
        </div>
      </div>

      {periodizationNotice && (
        <div
          className={`print:hidden rounded-xl p-3 flex items-center justify-between gap-3 text-xs font-medium shadow-2xs border animate-in fade-in slide-in-from-top-2 duration-200 ${
            periodizationNotice.type === "error"
              ? "bg-rose-50/90 border-rose-200 text-rose-900"
              : periodizationNotice.type === "success"
              ? "bg-emerald-50/90 border-emerald-200 text-emerald-900"
              : "bg-amber-50/90 border-amber-200 text-amber-900"
          }`}
        >
          <div className="flex items-center gap-2">
            {periodizationNotice.type === "error" ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : periodizationNotice.type === "success" ? (
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <Info className="w-4 h-4 text-amber-600 shrink-0" />
            )}
            <span>{periodizationNotice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setPeriodizationNotice(null)}
            className="p-1 rounded-lg hover:bg-white/60 text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
            aria-label="Meldung schließen"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {autoRecoveryStatus && (
        <div className="print:hidden bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 flex items-center justify-between gap-3 text-xs text-emerald-900 font-medium shadow-2xs animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Wochendramaturgie & Periodisierung synchronisiert: {autoRecoveryStatus}</span>
          </div>
          <button 
            type="button" 
            onClick={() => setAutoRecoveryStatus(null)}
            className="text-emerald-700 hover:text-emerald-950 p-1 rounded-lg cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {activePlan ? (
        <div className="space-y-6">
          
          {/* Active Plan Metadata Card (Description & Actions) */}
          <div className="bg-white rounded-xl border border-slate-200/70 p-4 sm:p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-2xs print:hidden">
            <div className="space-y-1.5 max-w-xl">
              <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                <span className="font-semibold text-emerald-800">{activePlan.team}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{(() => {
                  // Zeitraum aus den tatsächlichen Wochen (Mo der ersten bis So der letzten Woche)
                  const ws = activePlan.weeks || [];
                  const first = ws.length ? getWeekMondayIso(ws[0], activePlan.startDate) : "";
                  const last = ws.length ? getWeekMondayIso(ws[ws.length - 1], activePlan.startDate) : "";
                  const from = first || activePlan.startDate;
                  const to = last ? addDaysIso(last, 6) : activePlan.endDate;
                  return `${formatDateGerman(from)} – ${formatDateGerman(to)}`;
                })()}</span>
                <span aria-hidden="true">·</span>
                <span>{activePlan.weeks.length} Wochen</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight leading-tight">{activePlan.title}</h2>
              {activePlan.description && (
                <p className="text-xs text-slate-500 font-normal leading-relaxed">{activePlan.description}</p>
              )}
            </div>
            
            <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-stretch md:self-auto border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
              <Button
                onClick={handleOpenTemplateModal}
                variant="outline"
                className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium rounded-lg gap-1.5 cursor-pointer text-xs h-8 px-3 shadow-2xs transition-all"
                title="Universelle Wochenstruktur & Standard-Ablauf anpassen"
              >
                <Clock className="w-3.5 h-3.5 text-slate-500" />
                Standard-Wochenplan
              </Button>

              <Button
                onClick={handleSharePlan}
                disabled={sharing}
                variant="outline"
                className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium rounded-lg gap-1.5 cursor-pointer text-xs h-8 px-3 shadow-2xs"
              >
                <Share2 className="w-3.5 h-3.5 text-slate-500" />
                {sharing ? "Generiere Link..." : "Teilen"}
              </Button>
            </div>
          </div>

          {/* KALENDER-TABELLE (Primary Calendar Table View) */}
          <div className="space-y-4">
              
              {/* Header & Mode Controls Bar */}
              <div className="print:hidden bg-white p-3.5 sm:p-4 rounded-xl border border-slate-200/70 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <TableIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 text-sm tracking-tight flex items-center gap-2">
                      Periodisierungs-Kalendertabelle
                      {isDirty && (
                        <span className="bg-amber-50 text-amber-800 border border-amber-200 text-[11px] px-2 py-0.5 rounded-lg font-medium">
                          Ungespeicherte Änderungen
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-500 font-normal">
                      Saisonüberblick & Detailsteuerung der Wochen
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  {/* Modus Umschalter: Cockpit vs Tabelle vs Direkt editieren */}
                  <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/70">
                    <button
                      type="button"
                      onClick={() => setDayOverviewMode("cockpit")}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        dayOverviewMode === "cockpit"
                          ? "bg-white text-slate-900 shadow-2xs font-semibold"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                      title="NLZ Wochenplan Cockpit (Zentrale Bearbeitung & Einheiten-Planung)"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Wochen-Cockpit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDayOverviewMode("table")}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        dayOverviewMode === "table"
                          ? "bg-white text-slate-900 shadow-2xs font-semibold"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                      title="Kompakte Tabellen-Leseansicht"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Tabelle (Lesen)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDayOverviewMode("table-edit")}
                      className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        dayOverviewMode === "table-edit"
                          ? "bg-white text-slate-900 shadow-2xs font-semibold"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                      title="Tabelle mit Inline-Eingabefeldern direkt bearbeiten"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Direkt-Editieren</span>
                    </button>
                  </div>

                  {/* PDF Export & Drucken */}
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isExportingPlanPdf}
                    onClick={handleExportPlanPdf}
                    className="bg-white hover:bg-slate-50 text-slate-700 border-slate-200 font-medium text-xs h-8 px-3 rounded-lg shadow-2xs gap-1.5 cursor-pointer"
                    title="Drucken oder als PDF speichern (im Druckfenster „Als PDF speichern“ wählen)"
                  >
                    {isExportingPlanPdf ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
                        <span className="text-emerald-700">Druckfenster offen…</span>
                      </>
                    ) : (
                      <>
                        <Printer className="w-3.5 h-3.5 text-slate-500" />
                        <span>Druck / PDF</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* 1. Modus: NLZ Wochenplan Cockpit (Zentrales Arbeits-Cockpit) */}
              {dayOverviewMode === "cockpit" ? (
                (() => {
                  const currentCalendarWeekId = findCurrentOrClosestWeekId(activePlan);
                  const effectiveWeekId = cockpitWeekId || currentCalendarWeekId || activePlan.weeks[0]?.id;
                  const selectedWeekIndex = activePlan.weeks.findIndex(w => w.id === effectiveWeekId);
                  const selectedWeek = selectedWeekIndex >= 0 ? activePlan.weeks[selectedWeekIndex] : activePlan.weeks[0];
                  if (!selectedWeek) {
                    return (
                      <div className="bg-white rounded-xl border border-slate-200/70 p-8 text-center shadow-2xs">
                        <p className="text-slate-500 text-sm mb-3">Keine Woche ausgewählt oder vorhanden.</p>
                        <Button type="button" onClick={handleAddWeek} className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-xs h-8 px-3">
                          <Plus className="w-3.5 h-3.5 mr-1.5" /> Erste Woche anlegen
                        </Button>
                      </div>
                    );
                  }

                  return (
                    <div className="bg-white rounded-xl border border-slate-200/70 p-2 sm:p-4 shadow-2xs">
                      <NLZWeeklyPlanCockpit
                        week={selectedWeek}
                        planTitle={activePlan.title}
                        planTeam={activePlan.team}
                        planStartDate={activePlan.startDate}
                        planPhases={activePlan.phases}
                        allExercises={exercises}
                        allSessions={sessions}
                          allWeeks={activePlan.weeks}
                          defaultWeeklyTemplate={activePlan.defaultWeeklyTemplate}
                          customWeeklyTemplates={activePlan.customWeeklyTemplates}
                          onSaveAsDefaultTemplate={async (template) => {
                            const updated = { ...activePlan, defaultWeeklyTemplate: template };
                            setActivePlan(updated);
                            setIsDirty(false);
                            try {
                              await savePeriodizationPlan(updated);
                            } catch (err) {
                              console.error("Error saving default template:", err);
                            }
                          }}
                          onApplyToWeeks={async (targetWeekIds, template) => {
                            const updatedWeeks = activePlan.weeks.map((w) => {
                              if (targetWeekIds.includes(w.id)) {
                                return {
                                  ...w,
                                  trainingDays: createTemplateDays(template, getWeekMondayIso(w, activePlan.startDate), w.trainingDays)
                                };
                              }
                              return w;
                            });
                            const updated = { ...activePlan, weeks: updatedWeeks };
                            setActivePlan(updated);
                            setIsDirty(false);
                            try {
                              await savePeriodizationPlan(updated);
                            } catch (err) {
                              console.error("Error applying template to weeks:", err);
                            }
                          }}
                          onSaveNamedTemplate={async (name, description, days) => {
                            const newTmpl: CustomWeeklyTemplate = {
                              id: `tmpl-${Date.now()}`,
                              name,
                              description: description || undefined,
                              days,
                              createdAt: Date.now()
                            };
                            const existing = activePlan.customWeeklyTemplates || [];
                            const updated = {
                              ...activePlan,
                              customWeeklyTemplates: [newTmpl, ...existing.filter((t) => t.name !== name)]
                            };
                            setActivePlan(updated);
                            setIsDirty(false);
                            try {
                              await savePeriodizationPlan(updated);
                            } catch (err) {
                              console.error("Error saving named template:", err);
                            }
                          }}
                          onDeleteNamedTemplate={async (templateId) => {
                            const existing = activePlan.customWeeklyTemplates || [];
                            const updated = {
                              ...activePlan,
                              customWeeklyTemplates: existing.filter((t) => t.id !== templateId)
                            };
                            setActivePlan(updated);
                            setIsDirty(false);
                            try {
                              await savePeriodizationPlan(updated);
                            } catch (err) {
                              console.error("Error deleting named template:", err);
                            }
                          }}
                          onSelectWeek={(wId) => setCockpitWeekId(wId)}
                          planId={activePlan.id}
                          onUpdateWeek={(wId, updates, options) => handleUpdateWeek(wId, updates, options)}
                          onPlanSessionDirect={handlePlanSessionWithUnsavedCheck}
                          onEditSessionDirect={handleEditSessionWithUnsavedCheck}
                          onViewSession={(s) => setViewingSession(s)}
                        />
                      </div>
                    );
                  })()
              ) : (
                /* Tabellenansicht (Lesen oder Direkt-Editieren) */
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  {/* Autocomplete Datalists for football periodization */}
                  <datalist id="game-phases-list">
                    {GAME_PHASES_OPTIONS.map(opt => (
                      <option key={opt} value={opt} />
                    ))}
                  </datalist>
                  <datalist id="principles-list">
                    {exercisePrinciples.map(opt => (
                      <option key={opt} value={opt} />
                    ))}
                  </datalist>
                  <datalist id="day-functions-list">
                    <option value="MD-4 (Ext. Ausdauer/Kraft)" />
                    <option value="MD-3 (Intensive Spielform/Schnelligkeit)" />
                    <option value="MD-2 (Taktik/Gruppentaktik)" />
                    <option value="MD-1 (Aktivierung/Standards)" />
                    <option value="MD (Matchday / Pflichtspiel)" />
                    <option value="MD+1 (Regeneration/Kompensation)" />
                    <option value="MD+2 (Regeneration/Frei)" />
                    <option value="Frei / Regeneration" />
                    <option value="Sondertraining / Athletik" />
                    <option value="Turnier / Testspiel" />
                  </datalist>

                {/* Edit Mode Notice Banner */}
                {tableEditMode && (
                  <div className="bg-emerald-50/90 border-b border-emerald-200/80 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950 print:hidden">
                    <div className="flex items-center gap-2 font-semibold">
                      <Pencil className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>
                        <strong>Direkt-Bearbeitungsmodus aktiv:</strong> Alle Zeilen, Wochen-Vorgaben und Tage können direkt in der Tabelle editiert werden.
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px]">
                      <span className="text-emerald-800 hidden md:inline">↔️ Bei Bedarf horizontal scrollen</span>
                      <button
                        type="button"
                        onClick={() => setTableEditMode(false)}
                        className="bg-white hover:bg-emerald-100 text-emerald-900 font-bold border border-emerald-300 px-2.5 py-1 rounded-lg shadow-2xs cursor-pointer transition-colors"
                      >
                        Fertig (Leseansicht)
                      </button>
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className={`${tableEditMode ? 'min-w-[2500px]' : 'min-w-[2250px]'} w-full text-left border-collapse`}>
                    <thead>
                      <tr className="bg-slate-100/90 text-slate-700 text-xs font-semibold select-none border-b border-slate-200">
                        <th className="py-3.5 px-3.5 w-[160px] min-w-[160px] rounded-tl-2xl">Tag & Datum</th>
                        <th className="py-3.5 px-3 w-[125px] min-w-[125px]">Typ</th>
                        <th className="py-3.5 px-3 min-w-[190px] w-[200px]">Funktion des Tages</th>
                        <th className="py-3.5 px-3.5 min-w-[270px] w-[290px]">🎯 Tagesziel (zum Wochenziel)</th>
                        <th className="py-3.5 px-3 min-w-[180px] w-[190px]">🔄 Spielphase</th>
                        <th className="py-3.5 px-3 min-w-[200px] w-[210px]">📐 Taktisches Prinzip</th>
                        <th className="py-3.5 px-3 min-w-[180px] w-[190px]">🧪 Methodik</th>
                        <th className="py-3.5 px-3 min-w-[180px] w-[190px]">👤 Individualisierung</th>
                        <th className="py-3.5 px-3 w-[125px] min-w-[125px]">⚡ Physische Belastung</th>
                        <th className="py-3.5 px-3 w-[130px] min-w-[130px]">🧠 Kognitive Belastung</th>
                        <th className="py-3.5 px-3 min-w-[150px] w-[160px]">📹 Video / Input</th>
                        <th className="py-3.5 px-3 min-w-[165px] w-[175px]">🧑‍🏫 Spezialtrainer</th>
                        <th className="py-3.5 px-3 w-[105px] min-w-[105px]">⏱️ Dauer</th>
                        <th className="py-3.5 px-3.5 min-w-[240px] w-[260px]">📋 Notizen & Inhalte</th>
                        <th className="py-3.5 px-3 w-[135px] min-w-[135px]">⚽ Einheiten</th>
                        <th className="py-3.5 px-3.5 w-[95px] min-w-[95px] text-right rounded-tr-2xl print:hidden">Aktionen</th>
                      </tr>
                    </thead>
                    <tbody className="text-xs">
                      {activePlan.weeks.map((week) => {
                        const matchedPhase = activePlan.phases.find(p => week.weekNumber >= p.startWeek && week.weekNumber <= p.endWeek);
                        const days = week.trainingDays || [];
                        const trainingCount = days.filter(d => d.type === "training" || !d.type).length;
                        const matchCount = days.filter(d => d.type === "match").length;

                        // Compute effective calendar week (KW) for this week based on actual day dates or calendarWeek
                        const weekKw = getEffectiveWeekKw(week, activePlan.startDate);

                        const filteredDays = days;

                        return (
                          <React.Fragment key={`week-group-${week.id}`}>
                            {/* Visual Week Header Bar */}
                            <tr className="bg-slate-100/95 border-t-2 border-slate-300 text-slate-800 select-none">
                              <td colSpan={16} className="py-3 px-4">
                                <div className="flex flex-col gap-2.5">
                                  {/* Top row of Week Header */}
                                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                                    {/* Left Badges */}
                                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                                      <span className="bg-emerald-700 text-white font-mono font-black text-xs px-2.5 py-1 rounded-xl shadow-xs flex items-center gap-1.5">
                                        <Calendar className="w-3.5 h-3.5" />
                                        KW {weekKw}
                                      </span>
                                      {matchedPhase && (
                                        <Badge variant="outline" className={`${matchedPhase.color || 'bg-purple-50 text-purple-700 border-purple-200'} font-bold text-xs px-2.5 py-0.5 rounded-lg`}>
                                          {matchedPhase.name}
                                        </Badge>
                                      )}
                                      <span className="text-[11px] font-semibold text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-lg">
                                        {days.length} {days.length === 1 ? 'Tag' : 'Tage'} • {trainingCount}x Training • {matchCount}x Spiel
                                      </span>
                                    </div>

                                    {/* Right: Quick Actions for the Week */}
                                    <div className="flex items-center gap-1.5 shrink-0 print:hidden">
                                      <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => {
                                          setCockpitWeekId(week.id);
                                          setDayOverviewMode("cockpit");
                                        }}
                                        className="h-7 bg-purple-600 hover:bg-purple-700 text-[11px] text-white font-extrabold px-2.5 rounded-lg gap-1 cursor-pointer shadow-2xs"
                                        title="NLZ Emsland Trainingswochenplan Cockpit öffnen"
                                      >
                                        <BookOpen className="w-3 h-3" /> NLZ Cockpit
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                          setTargetWeekForNewDay(week.id);
                                          setIsAddDayModalOpen(true);
                                        }}
                                        className="h-7 bg-white hover:bg-emerald-50 text-[11px] text-emerald-800 border-slate-200 font-bold px-2.5 rounded-lg gap-1 cursor-pointer shadow-2xs"
                                        title="Neuen Trainingstag zu dieser Woche hinzufügen"
                                      >
                                        <Plus className="w-3.5 h-3.5 text-emerald-600" /> Tag
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => handleDuplicateWeek(week.id)}
                                        className="h-7 bg-white hover:bg-slate-100 text-[11px] text-slate-700 border-slate-200 font-bold px-2 rounded-lg gap-1 cursor-pointer shadow-2xs"
                                        title="Diese Woche inklusive Tagen duplizieren"
                                      >
                                        <Copy className="w-3 h-3 text-slate-500" /> Duplizieren
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleDeleteWeek(week.id)}
                                        className="h-7 text-[11px] text-slate-400 hover:text-rose-600 hover:bg-rose-50 p-1.5 rounded-lg cursor-pointer"
                                        title="Ganze Woche löschen"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </Button>
                                    </div>
                                  </div>

                                  {/* Wochenplanung: Zeilen für Lernziel, Spielphase, Prinzip, Methodik, Individualisierung */}
                                  {tableEditMode ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-2 border-t border-slate-200">
                                      {/* 1. Wochen-Lernziel */}
                                      <div className="bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-2xs focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500">
                                        <div className="flex items-center justify-between gap-1 mb-1">
                                          <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                                            🎯 Wochen-Lernziel
                                          </span>
                                          {isSuperuser && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setGoalAssistantTargetWeek(week);
                                                setIsGoalAssistantOpen(true);
                                              }}
                                              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-950 bg-linear-to-r from-amber-100 to-amber-200 hover:from-amber-200 hover:to-amber-300 border border-amber-300 rounded-lg shadow-2xs cursor-pointer transition-colors"
                                              title="KI-Formulierungshilfe für dieses Wochenziel (Superuser)"
                                            >
                                              <Sparkles className="w-2.5 h-2.5 text-amber-600 animate-pulse" />
                                              <span>KI-Ziel</span>
                                            </button>
                                          )}
                                        </div>
                                        <AutoResizeInput
                                          value={week.learningGoal || ""}
                                          onChange={(e) => handleUpdateWeek(week.id, { learningGoal: e.target.value })}
                                          placeholder="z. B. Die Spieler bespielen die Tiefe, indem sie hinter die letzte Linie starten, wenn der Ballführende offen spielen kann..."
                                          className="w-full text-xs font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 min-h-[28px] leading-snug"
                                          title={week.learningGoal || "Schablone: Die Spieler [Handlung], indem sie [Verhalten] in [Spielsituation] umsetzen."}
                                        />
                                      </div>

                                      {/* 2. Spielphase */}
                                      <div className="bg-white px-2.5 py-1.5 rounded-xl border border-slate-200 shadow-2xs focus-within:border-emerald-500">
                                        <span className="text-xs font-semibold text-slate-500 flex items-center gap-1 mb-1">
                                          🔄 Spielphase
                                        </span>
                                        <GamePhaseSelect
                                          variant="compact"
                                          value={week.gamePhase || ""}
                                          onChange={(val) => handleUpdateWeek(week.id, { gamePhase: val })}
                                          placeholder="Spielphase wählen..."
                                        />
                                      </div>

                                      {/* 3. Taktisches Prinzip */}
                                      <div className="bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-2xs">
                                        <span className="text-xs font-semibold text-slate-500 flex items-center gap-1 mb-1">
                                          📐 Taktisches Prinzip
                                        </span>
                                        <PrincipleSelect
                                          value={week.principle || ""}
                                          onChange={(val) => handleUpdateWeek(week.id, { principle: val })}
                                          placeholder="Prinzip definieren..."
                                          variant="compact"
                                          multiple={true}
                                        />
                                      </div>

                                      {/* 4. Methodik */}
                                      <div className="bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-2xs focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500">
                                        <span className="text-xs font-semibold text-slate-500 flex items-center gap-1 mb-1">
                                          🧪 Methodik
                                        </span>
                                        <AutoResizeInput
                                          value={week.methodology || ""}
                                          onChange={(e) => handleUpdateWeek(week.id, { methodology: e.target.value })}
                                          placeholder="z. B. Spielform, Positionsspiel..."
                                          className="w-full text-xs font-bold text-purple-900 placeholder:font-normal placeholder:text-slate-400 min-h-[28px] leading-snug"
                                          title={week.methodology || ""}
                                        />
                                      </div>

                                      {/* 5. Individualisierung */}
                                      <div className="bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-2xs focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500">
                                        <span className="text-xs font-semibold text-slate-500 flex items-center gap-1 mb-1">
                                          👤 Individualisierung
                                        </span>
                                        <AutoResizeInput
                                          value={week.individualization || ""}
                                          onChange={(e) => handleUpdateWeek(week.id, { individualization: e.target.value })}
                                          placeholder="z. B. Fokus Flügelspieler, Reha..."
                                          className="w-full text-xs font-bold text-teal-900 placeholder:font-normal placeholder:text-slate-400 min-h-[28px] leading-snug"
                                          title={week.individualization || ""}
                                        />
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-2 border-t border-slate-200/80">
                                      <div className="bg-white/90 px-3 py-2 rounded-xl border border-slate-200 shadow-2xs">
                                        <span className="text-xs font-semibold text-slate-400 block mb-0.5">🎯 Wochen-Lernziel</span>
                                        <span className="text-xs font-bold text-slate-900 block break-words whitespace-normal leading-snug" title={week.learningGoal || week.tacticalFocus}>
                                          {week.learningGoal || week.tacticalFocus || <span className="text-slate-400 font-normal italic">Nicht definiert</span>}
                                        </span>
                                      </div>
                                      <div className="bg-white/90 px-3 py-2 rounded-xl border border-slate-200 shadow-2xs">
                                        <span className="text-xs font-semibold text-slate-400 block mb-0.5">🔄 Spielphase</span>
                                        <span className="text-xs font-bold text-slate-800 block break-words whitespace-normal leading-snug" title={week.gamePhase}>
                                          {week.gamePhase || <span className="text-slate-400 font-normal italic">Nicht definiert</span>}
                                        </span>
                                      </div>
                                      <div className="bg-white/90 px-3 py-2 rounded-xl border border-slate-200 shadow-2xs">
                                        <span className="text-xs font-semibold text-slate-400 block mb-0.5">📐 Taktisches Prinzip</span>
                                        <span className="text-xs font-bold text-blue-900 block break-words whitespace-normal leading-snug" title={week.principle}>
                                          {week.principle || <span className="text-slate-400 font-normal italic">Nicht definiert</span>}
                                        </span>
                                      </div>
                                      <div className="bg-white/90 px-3 py-2 rounded-xl border border-slate-200 shadow-2xs">
                                        <span className="text-xs font-semibold text-slate-400 block mb-0.5">🧪 Methodik</span>
                                        <span className="text-xs font-bold text-purple-900 block break-words whitespace-normal leading-snug" title={week.methodology}>
                                          {week.methodology || <span className="text-slate-400 font-normal italic">Nicht definiert</span>}
                                        </span>
                                      </div>
                                      <div className="bg-white/90 px-3 py-2 rounded-xl border border-slate-200 shadow-2xs">
                                        <span className="text-xs font-semibold text-slate-400 block mb-0.5">👤 Individualisierung</span>
                                        <span className="text-xs font-bold text-teal-900 block break-words whitespace-normal leading-snug" title={week.individualization}>
                                          {week.individualization || <span className="text-slate-400 font-normal italic">Nicht definiert</span>}
                                        </span>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>

                            {/* If no days in this week, show helpful note */}
                            {filteredDays.length === 0 && (
                              <tr className="border-b border-slate-100 bg-slate-50/50">
                                <td colSpan={16} className="py-4 px-4 text-center text-xs text-slate-400 italic">
                                  Keine Trainingstage in dieser Woche hinterlegt. Klicke auf "Tag" um einen Tag anzulegen.
                                </td>
                              </tr>
                            )}

                            {/* Render Days for this week */}
                            {filteredDays.map((day) => {
                              const rawDate = day.date || getCalculatedDateForDay(activePlan.startDate, week.weekNumber, day.dayName);
                              const formattedDate = formatDateGerman(rawDate);
                              const mdOffset = getMatchDayOffset(day, days, activePlan.startDate, week.weekNumber);

                              // Matched sessions by date, periodization link, & manual team links
                              const allSessions = sessions.filter(s =>
                                isSessionMatchingDay(s, day, week, {
                                  id: activePlan?.id,
                                  startDate: activePlan?.startDate,
                                  team: activePlan?.team
                                })
                              );

                              // Badge styling for day type
                              let typeBadge = (
                                <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200 text-[11px] font-bold py-0.5 px-2">
                                  ⚽ Training
                                </Badge>
                              );
                              if (day.type === "match") {
                                typeBadge = (
                                  <Badge className="bg-rose-50 text-rose-800 border-rose-200 text-[11px] font-bold py-0.5 px-2">
                                    🏆 Spieltag
                                  </Badge>
                                );
                              } else if (day.type === "rest") {
                                typeBadge = (
                                  <Badge className="bg-slate-100 text-slate-600 border-slate-200 text-[11px] font-bold py-0.5 px-2">
                                    🧘 Spielfrei
                                  </Badge>
                                );
                              } else if (day.type === "other") {
                                typeBadge = (
                                  <Badge className="bg-amber-50 text-amber-800 border-amber-200 text-[11px] font-bold py-0.5 px-2">
                                    📌 Sonstiges
                                  </Badge>
                                );
                              }

                              // Intensity badge
                              let intensityPill = (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                  Medium
                                </span>
                              );
                              if (day.intensity === "Low") {
                                intensityPill = (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    Low
                                  </span>
                                );
                              } else if (day.intensity === "High") {
                                intensityPill = (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg bg-rose-50 text-rose-800 border border-rose-200">
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                    High
                                  </span>
                                );
                              } else if (day.intensity === "Recovery") {
                                intensityPill = (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg bg-blue-50 text-blue-800 border border-blue-200">
                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                    Recovery
                                  </span>
                                );
                              }

                              // Row border / background styling based on day type
                              const rowAccentClass = day.type === 'match'
                                ? 'border-b border-slate-100 bg-rose-50/25 hover:bg-rose-50/45 border-l-4 border-l-rose-500'
                                : day.type === 'rest'
                                ? 'border-b border-slate-100 bg-slate-50/40 hover:bg-slate-100/60 border-l-4 border-l-slate-300 text-slate-500'
                                : 'border-b border-slate-100 hover:bg-slate-50/90 border-l-4 border-l-emerald-500/40';

                              return (
                                <tr
                                  key={`${week.id}-${day.id}`}
                                  className={`${rowAccentClass} transition-colors group`}
                                >
                                  {/* Spalte 1: Tag & Datum */}
                                  <td className="py-2.5 px-3.5 whitespace-nowrap">
                                    {tableEditMode ? (
                                      <div className="space-y-1.5 min-w-[150px]">
                                        <select
                                          value={day.dayName}
                                          onChange={(e) => handleUpdateDay(week.id, day.id, { dayName: e.target.value })}
                                          className="h-8.5 w-full text-xs font-black text-slate-900 bg-white border border-slate-200 focus:border-emerald-500 rounded-xl px-2.5 shadow-2xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                        >
                                          {WEEKDAY_NAMES.map(wName => (
                                            <option key={wName} value={wName}>{wName}</option>
                                          ))}
                                        </select>
                                        <div className="flex items-center gap-1">
                                          <input
                                            type="date"
                                            value={day.date || rawDate || ""}
                                            onChange={(e) => handleUpdateDay(week.id, day.id, { date: e.target.value })}
                                            className="h-8.5 w-full text-xs font-mono font-bold text-slate-800 bg-white border border-slate-200 focus:border-emerald-500 rounded-xl px-2 shadow-2xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                          />
                                          {day.date && (
                                            <button
                                              type="button"
                                              onClick={() => handleUpdateDay(week.id, day.id, { date: undefined })}
                                              className="text-slate-400 hover:text-rose-500 text-[11px] font-bold underline cursor-pointer shrink-0 px-1"
                                              title="Auf automatische Wochentags-Berechnung zurücksetzen"
                                            >
                                              Auto
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    ) : (
                                      <div>
                                        <div className="flex items-center gap-1.5">
                                          <span className="font-extrabold text-slate-900 text-xs">{day.dayName}</span>
                                          {mdOffset && (
                                            <span className={`text-[11px] font-black font-mono px-1.5 py-0.2 rounded-lg ${
                                              mdOffset === 'MD' ? 'bg-rose-600 text-white shadow-2xs' :
                                              mdOffset.startsWith('MD-') ? 'bg-amber-100 text-amber-900 border border-amber-300' :
                                              'bg-blue-100 text-blue-900 border border-blue-300'
                                            }`}>
                                              {mdOffset}
                                            </span>
                                          )}
                                        </div>
                                        <div className="flex items-center gap-1 text-[11px] font-mono text-slate-500 font-medium mt-0.5">
                                          <Calendar className="w-3 h-3 text-emerald-600 shrink-0" />
                                          <span>{formattedDate || rawDate || "-"}</span>
                                        </div>
                                      </div>
                                    )}
                                  </td>

                                  {/* Spalte 2: Typ */}
                                  <td className="py-2.5 px-3">
                                    {tableEditMode ? (
                                      <div className="min-w-[115px]">
                                        <select
                                          value={day.type || "training"}
                                          onChange={(e) => handleUpdateDay(week.id, day.id, { type: e.target.value as any })}
                                          className={`h-8.5 w-full text-xs font-bold rounded-xl px-2.5 border shadow-2xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
                                            day.type === 'match' ? 'bg-rose-50 text-rose-800 border-rose-200' :
                                            day.type === 'rest' ? 'bg-slate-100 text-slate-700 border-slate-200' :
                                            day.type === 'other' ? 'bg-amber-50 text-amber-800 border-amber-200' :
                                            'bg-emerald-50 text-emerald-800 border-emerald-200'
                                          }`}
                                        >
                                          <option value="training">⚽ Training</option>
                                          <option value="match">🏆 Spieltag</option>
                                          <option value="rest">🧘 Spielfrei</option>
                                          <option value="other">📌 Sonstiges</option>
                                        </select>
                                      </div>
                                    ) : (
                                      <div>{typeBadge}</div>
                                    )}
                                  </td>

                                  {/* Spalte 3: Funktion des Tages (NLZ) */}
                                  <td className="py-2.5 px-3">
                                    {tableEditMode ? (
                                      <div className="min-w-[185px]">
                                        <AutoResizeInput
                                          value={day.dayFunction || day.mdType || ""}
                                          onChange={(e) => handleUpdateDay(week.id, day.id, { dayFunction: e.target.value, mdType: e.target.value })}
                                          placeholder="z. B. MD-3 (Intensiv)..."
                                          className="min-h-[36px] text-xs font-semibold text-slate-900 bg-white border border-slate-200 focus:border-purple-500 rounded-xl px-3 py-2 shadow-2xs w-full focus:outline-none focus:ring-1 focus:ring-purple-500 placeholder:text-slate-400 leading-snug"
                                          title={day.dayFunction || day.mdType || ""}
                                        />
                                      </div>
                                    ) : (
                                      <span className="text-[11px] font-bold text-purple-900 bg-purple-50 px-2.5 py-1 rounded-lg border border-purple-200/80 inline-block leading-tight" title={day.dayFunction || day.mdType}>
                                        {day.dayFunction || day.mdType || <span className="text-slate-400 font-normal italic">–</span>}
                                      </span>
                                    )}
                                  </td>

                                  {/* Spalte 4: Tagesziel (zum Wochenziel) */}
                                  <td className="py-2.5 px-3.5">
                                    {tableEditMode ? (
                                      <div className="min-w-[270px]">
                                        <AutoResizeInput
                                          value={day.learningGoal || day.focus || ""}
                                          onChange={(e) => handleUpdateDay(week.id, day.id, { learningGoal: e.target.value, focus: e.target.value })}
                                          placeholder={week.learningGoal || "z. B. Die Spieler schaffen Anspielmöglichkeiten, indem sie sich aus dem Deckungsschatten lösen..."}
                                          className="min-h-[36px] text-xs font-semibold bg-white border-slate-200 focus:border-emerald-500 rounded-xl px-3 py-2 shadow-2xs w-full text-slate-900 placeholder:text-slate-400 leading-snug"
                                          title={day.learningGoal || day.focus || "Schablone: Die Spieler [Handlung], indem sie [Verhalten] in [Spielsituation] umsetzen."}
                                        />
                                      </div>
                                    ) : (
                                      <span className="font-bold text-slate-900 block leading-snug break-words whitespace-normal" title={day.learningGoal || day.focus}>
                                        {day.learningGoal || day.focus || <span className="text-slate-400 italic font-normal">Kein Tagesziel</span>}
                                      </span>
                                    )}
                                  </td>

                                  {/* Spalte 5: Spielphase */}
                                  <td className="py-2.5 px-3">
                                    {tableEditMode ? (
                                      <div className="min-w-[185px]">
                                        <GamePhaseSelect
                                          variant="table-inline"
                                          value={day.gamePhase || ""}
                                          onChange={(val) => handleUpdateDay(week.id, day.id, { gamePhase: val })}
                                          placeholder={week.gamePhase || "Spielphase..."}
                                        />
                                      </div>
                                    ) : (() => {
                                      const displayVal = day.gamePhase || week.gamePhase;
                                      if (!displayVal) return <span className="text-slate-400 font-normal italic text-[11px]">–</span>;
                                      const items = getPhaseItems(displayVal);
                                      return (
                                        <div className="flex flex-col gap-1.5 max-w-[220px]" title={displayVal}>
                                          {items.map((item, idx) => (
                                            <div key={idx} className="flex flex-col gap-1">
                                              <span className={`inline-flex items-center gap-1 font-bold rounded-lg px-2 py-0.5 border text-[11px] shrink-0 w-fit ${
                                                item.config?.color.badge || "bg-slate-100 text-slate-800 border-slate-200"
                                              }`}>
                                                <span>{item.config?.icon || "🔄"}</span>
                                                <span>{item.phase}</span>
                                              </span>
                                              {item.subPhases.length > 0 && (
                                                <div className="flex flex-wrap gap-0.5">
                                                  {item.subPhases.map((s, si) => (
                                                    <span key={si} className="text-[11px] font-medium text-slate-700 bg-white border border-slate-200 px-1.5 py-0.5 rounded-lg leading-tight">
                                                      {s}
                                                    </span>
                                                  ))}
                                                </div>
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      );
                                    })()}
                                  </td>

                                  {/* Spalte 6: Taktisches Prinzip */}
                                  <td className="py-2.5 px-3">
                                    {tableEditMode ? (
                                      <div className="min-w-[200px]">
                                        <PrincipleSelect
                                          value={day.principle || ""}
                                          onChange={(val) => handleUpdateDay(week.id, day.id, { principle: val })}
                                          placeholder={week.principle || "Prinzip wählen..."}
                                          variant="compact"
                                          multiple={true}
                                        />
                                      </div>
                                    ) : (
                                      <div className="flex flex-wrap gap-1" title={day.principle || week.principle}>
                                        {(day.principle || week.principle) ? (
                                          (day.principle || week.principle)!.split(",").map((p, pIdx) => (
                                            <span key={pIdx} className="text-[11px] font-semibold text-blue-900 bg-blue-50/80 px-2 py-0.5 rounded-lg border border-blue-200/70 inline-block leading-tight">
                                              {p.trim()}
                                            </span>
                                          ))
                                        ) : (
                                          <span className="text-slate-400 font-normal italic">–</span>
                                        )}
                                      </div>
                                    )}
                                  </td>

                                  {/* Spalte 7: Methodik */}
                                  <td className="py-2.5 px-3">
                                    {tableEditMode ? (
                                      <div className="min-w-[175px]">
                                        <AutoResizeInput
                                          value={day.methodology || ""}
                                          onChange={(e) => handleUpdateDay(week.id, day.id, { methodology: e.target.value })}
                                          placeholder={week.methodology || "z. B. Spielform, Positionsspiel..."}
                                          className="min-h-[36px] text-xs font-medium text-slate-900 bg-white border border-slate-200 focus:border-emerald-500 rounded-xl px-3 py-2 shadow-2xs w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 placeholder:text-slate-400 leading-snug"
                                          title={day.methodology || week.methodology || ""}
                                        />
                                      </div>
                                    ) : (
                                      <span className="text-[11px] font-semibold text-purple-900 bg-purple-50/80 px-2.5 py-1 rounded-lg border border-purple-200/70 inline-block leading-tight" title={day.methodology || week.methodology}>
                                        {day.methodology || week.methodology || <span className="text-slate-400 font-normal italic">–</span>}
                                      </span>
                                    )}
                                  </td>

                                  {/* Spalte 8: Individualisierung */}
                                  <td className="py-2.5 px-3">
                                    {tableEditMode ? (
                                      <div className="min-w-[175px]">
                                        <AutoResizeInput
                                          value={day.individualization || ""}
                                          onChange={(e) => handleUpdateDay(week.id, day.id, { individualization: e.target.value })}
                                          placeholder={week.individualization || "Fokusspieler / Position..."}
                                          className="min-h-[36px] text-xs font-medium text-slate-900 bg-white border border-slate-200 focus:border-emerald-500 rounded-xl px-3 py-2 shadow-2xs w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 placeholder:text-slate-400 leading-snug"
                                          title={day.individualization || week.individualization || ""}
                                        />
                                      </div>
                                    ) : (
                                      <span className="text-[11px] font-semibold text-teal-900 bg-teal-50/80 px-2.5 py-1 rounded-lg border border-teal-200/70 inline-block leading-tight" title={day.individualization || week.individualization}>
                                        {day.individualization || week.individualization || <span className="text-slate-400 font-normal italic">–</span>}
                                      </span>
                                    )}
                                  </td>

                                  {/* Spalte 9: Physische Belastung */}
                                  <td className="py-2.5 px-3 whitespace-nowrap">
                                    {tableEditMode ? (
                                      <div className="min-w-[115px]">
                                        <select
                                          value={day.intensity || "Medium"}
                                          onChange={(e) => handleUpdateDay(week.id, day.id, { intensity: e.target.value as any })}
                                          className={`h-8.5 w-full text-xs font-bold rounded-xl px-2.5 border shadow-2xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
                                            day.intensity === 'Low' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' :
                                            day.intensity === 'High' ? 'bg-rose-50 text-rose-800 border-rose-200' :
                                            day.intensity === 'Recovery' ? 'bg-blue-50 text-blue-800 border-blue-200' :
                                            'bg-amber-50 text-amber-800 border-amber-200'
                                          }`}
                                        >
                                          <option value="Low">🟢 Low</option>
                                          <option value="Medium">🟡 Medium</option>
                                          <option value="High">🔴 High</option>
                                          <option value="Recovery">🔵 Recovery</option>
                                        </select>
                                      </div>
                                    ) : (
                                      intensityPill
                                    )}
                                  </td>

                                  {/* Spalte 10: Kognitive Belastung */}
                                  <td className="py-2.5 px-3 whitespace-nowrap">
                                    {tableEditMode ? (
                                      <div className="min-w-[120px]">
                                        <select
                                          value={day.cognitiveLoad || "Mittel"}
                                          onChange={(e) => handleUpdateDay(week.id, day.id, { cognitiveLoad: e.target.value })}
                                          className="h-8.5 w-full text-xs font-bold rounded-xl px-2.5 border border-blue-200 bg-blue-50/70 text-blue-900 shadow-2xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-blue-500"
                                        >
                                          <option value="Niedrig">🟢 Niedrig</option>
                                          <option value="Mittel">🟡 Mittel</option>
                                          <option value="Hoch">🔴 Hoch</option>
                                          <option value="Sehr hoch">🟣 Sehr hoch</option>
                                        </select>
                                      </div>
                                    ) : (
                                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border inline-block ${
                                        day.cognitiveLoad === 'Hoch' || day.cognitiveLoad === 'Sehr hoch'
                                          ? 'bg-purple-50 text-purple-800 border-purple-200'
                                          : day.cognitiveLoad === 'Niedrig'
                                          ? 'bg-slate-100 text-slate-700 border-slate-200'
                                          : 'bg-blue-50 text-blue-800 border-blue-200'
                                      }`}>
                                        🧠 {day.cognitiveLoad || "Mittel"}
                                      </span>
                                    )}
                                  </td>

                                  {/* Spalte 11: Video / Input */}
                                  <td className="py-2.5 px-3">
                                    {tableEditMode ? (
                                      <div className="min-w-[145px]">
                                        <AutoResizeInput
                                          value={day.videoInput || ""}
                                          onChange={(e) => handleUpdateDay(week.id, day.id, { videoInput: e.target.value })}
                                          placeholder="z. B. 15 Min Video..."
                                          className="min-h-[36px] text-xs font-medium text-slate-900 bg-white border border-slate-200 focus:border-amber-500 rounded-xl px-3 py-2 shadow-2xs w-full focus:outline-none focus:ring-1 focus:ring-amber-500 placeholder:text-slate-400 leading-snug"
                                          title={day.videoInput || ""}
                                        />
                                      </div>
                                    ) : (
                                      <span className="text-[11px] font-medium text-slate-800 block break-words whitespace-normal leading-snug" title={day.videoInput}>
                                        {day.videoInput ? `📹 ${day.videoInput}` : <span className="text-slate-400 italic font-normal">–</span>}
                                      </span>
                                    )}
                                  </td>

                                  {/* Spalte 12: Spezialtrainer */}
                                  <td className="py-2.5 px-3">
                                    {tableEditMode ? (
                                      <div className="min-w-[160px]">
                                        <AutoResizeInput
                                          value={day.specialistCoach || ""}
                                          onChange={(e) => handleUpdateDay(week.id, day.id, { specialistCoach: e.target.value })}
                                          placeholder="z. B. Athletik, TW..."
                                          className="min-h-[36px] text-xs font-medium text-slate-900 bg-white border border-slate-200 focus:border-emerald-500 rounded-xl px-3 py-2 shadow-2xs w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 placeholder:text-slate-400 leading-snug"
                                          title={day.specialistCoach || ""}
                                        />
                                      </div>
                                    ) : (
                                      <span className="text-[11px] font-semibold text-emerald-900 bg-emerald-50/80 px-2 py-0.5 rounded-lg border border-emerald-200/80 inline-block leading-tight" title={day.specialistCoach}>
                                        {day.specialistCoach ? `🧑‍🏫 ${day.specialistCoach}` : <span className="text-slate-400 font-normal italic">–</span>}
                                      </span>
                                    )}
                                  </td>

                                  {/* Spalte 13: Dauer */}
                                  <td className="py-2.5 px-3 whitespace-nowrap">
                                    {tableEditMode ? (
                                      <div className="min-w-[95px]">
                                        <input
                                          type="number"
                                          value={day.durationMinutes || ""}
                                          onChange={(e) => handleUpdateDay(week.id, day.id, { durationMinutes: e.target.value ? parseInt(e.target.value, 10) : undefined })}
                                          placeholder="90 Min"
                                          className="h-9 text-xs font-bold text-slate-900 bg-white border border-slate-200 focus:border-emerald-500 rounded-xl px-2.5 shadow-2xs w-full focus:outline-none focus:ring-1 focus:ring-emerald-500 placeholder:text-slate-400"
                                        />
                                      </div>
                                    ) : (
                                      <span className="text-xs font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200 inline-block">
                                        ⏱️ {day.durationMinutes ? `${day.durationMinutes} min` : "90 min"}
                                      </span>
                                    )}
                                  </td>

                                  {/* Spalte 14: Grobe Inhalte & Notizen */}
                                  <td className="py-2.5 px-3.5 text-slate-600">
                                    {tableEditMode ? (
                                      <div className="min-w-[240px]">
                                        <AutoResizeInput
                                          value={day.notes || ""}
                                          onChange={(e) => handleUpdateDay(week.id, day.id, { notes: e.target.value })}
                                          placeholder="Übungen, Spielformen, Notizen..."
                                          className="min-h-[36px] text-xs bg-white border-slate-200 focus:border-emerald-500 rounded-xl px-3 py-2 shadow-2xs w-full font-normal text-slate-900 placeholder:text-slate-400 leading-snug"
                                          title={day.notes || ""}
                                        />
                                      </div>
                                    ) : (
                                      <p className="text-[11px] leading-relaxed break-words whitespace-normal" title={day.notes || week.notes}>
                                        {day.notes || week.notes || <span className="text-slate-400 italic font-normal">-</span>}
                                      </p>
                                    )}
                                  </td>

                                  {/* Spalte 10: Verknüpfte Einheiten */}
                                  <td className="py-2.5 px-3">
                                    {allSessions.length > 0 ? (
                                      <div className="space-y-1">
                                        {allSessions.map(s => (
                                          <div key={s.id} className="flex items-center gap-1">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const enriched: TrainingSession = {
                                                  ...s,
                                                  dayFunction: s.dayFunction || day.dayFunction,
                                                  learningGoal: s.learningGoal || day.learningGoal || (day as any).dailyGoal || (day as any).focus || week.learningGoal || week.tacticalFocus,
                                                  gamePhase: s.gamePhase || day.gamePhase || week.gamePhase,
                                                  principle: s.principle || day.principle || week.principle || (Array.isArray(week.weeklyGoalDetails?.principles) ? week.weeklyGoalDetails.principles.join(", ") : undefined),
                                                  methodology: s.methodology || day.methodology || week.methodology,
                                                  intensity: s.intensity || day.intensity,
                                                  cognitiveLoad: s.cognitiveLoad || day.cognitiveLoad,
                                                  videoInput: s.videoInput || day.videoInput,
                                                  coachTeam: s.coachTeam || day.coachTeam,
                                                  athletics: s.athletics || day.athletics || (day as any).specialistInput,
                                                  goalkeeper: s.goalkeeper || day.goalkeeper,
                                                  playerCount: s.playerCount || day.playerCount,
                                                  pitch: s.pitch || day.pitch,
                                                  durationMinutes: s.durationMinutes || day.durationMinutes || 90,
                                                  periodizationLink: s.periodizationLink || {
                                                    planId: activePlan?.id || "",
                                                    weekId: week.id,
                                                    dayId: day.id,
                                                    weekNumber: week.weekNumber,
                                                    calendarWeek: week.calendarWeek ? String(week.calendarWeek) : undefined,
                                                    dayName: day.dayName
                                                  }
                                                };
                                                setViewingSession(enriched);
                                              }}
                                              className="text-left font-bold text-[11px] text-purple-700 hover:text-purple-900 bg-purple-50 hover:bg-purple-100 border border-purple-200 px-2 py-0.5 rounded-lg truncate max-w-[110px] transition-colors cursor-pointer"
                                              title={`Klicken für Vorschau: ${s.team ? `${s.team} Training` : (s.title || "Einheit")}`}
                                            >
                                              ⚽ {s.team ? `${s.team} Training` : (s.title || "Einheit")}
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() => handleEditSessionWithUnsavedCheck(s.id)}
                                              className="p-1 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                                              title="Einheit direkt im Editor bearbeiten & speichern"
                                            >
                                              <Pencil className="w-2.5 h-2.5" />
                                            </button>
                                          </div>
                                        ))}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setLinkingSessionWeekId(week.id);
                                            setLinkingSessionDay({ weekId: week.id, dayId: day.id });
                                            setIsSessionLinkOpen(true);
                                          }}
                                          className="text-[11px] text-slate-400 hover:text-purple-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer print:hidden font-medium"
                                          title="Weitere Einheit verknüpfen"
                                        >
                                          <Link2 className="w-2.5 h-2.5 text-purple-500" /> + Verknüpfen
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="flex flex-col gap-0.5">
                                        <button
                                          type="button"
                                          onClick={() => handleDirectPlanSession(week, day, rawDate)}
                                          className="text-[11px] text-slate-400 hover:text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer print:hidden font-semibold"
                                          title="Neue Einheit für diesen Tag erstellen"
                                        >
                                          <Plus className="w-3 h-3 text-emerald-600" /> Planen
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setLinkingSessionWeekId(week.id);
                                            setLinkingSessionDay({ weekId: week.id, dayId: day.id });
                                            setIsSessionLinkOpen(true);
                                          }}
                                          className="text-[11px] text-slate-400 hover:text-purple-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer print:hidden font-medium"
                                          title="Bestehende Einheit aus Datenbank verknüpfen"
                                        >
                                          <Link2 className="w-2.5 h-2.5 text-purple-500" /> Verknüpfen
                                        </button>
                                      </div>
                                    )}
                                  </td>

                                  {/* Spalte 11: Aktionen */}
                                  <td className="py-2.5 px-3 text-right whitespace-nowrap print:hidden">
                                    <div className="flex items-center justify-end gap-1">
                                      <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => handleDirectPlanSession(week, day, rawDate)}
                                        className="h-7 w-7 p-0 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg cursor-pointer"
                                        title="Einheit für diesen Tag im Einheiten-Planer öffnen"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                          setEditingDayData({
                                            weekId: week.id,
                                            weekNumber: week.weekNumber,
                                            day: JSON.parse(JSON.stringify(day)),
                                            weekTacticalFocus: week.tacticalFocus || "",
                                            weekTechnicalFocus: week.technicalFocus || ""
                                          });
                                          setIsEditDayModalOpen(true);
                                        }}
                                        className="h-7 w-7 p-0 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg cursor-pointer"
                                        title="Tag im Detail-Dialog bearbeiten"
                                      >
                                        <Pencil className="w-3.5 h-3.5" />
                                      </Button>
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleDeleteDay(week.id, day.id)}
                                        className="h-7 w-7 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                                        title="Tag entfernen"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </Button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                  {/* Empty State when no days exist or filtered out */}
                  {activePlan.weeks.every(w => !w.trainingDays || w.trainingDays.length === 0) && (
                    <div className="p-8 text-center bg-slate-50 border-t border-slate-100">
                      <p className="text-xs text-slate-500 mb-3">
                        Noch keine Trainingstage im Plan hinterlegt.
                      </p>
                      <Button
                        type="button"
                        onClick={handleApplyTemplateToAllWeeks}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs h-9 px-4 rounded-xl cursor-pointer"
                      >
                        Standard-Wochenschema auf alle Wochen anwenden
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Bottom Quick Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-100 print:hidden">
                <div className="text-xs text-slate-500 font-medium flex items-center gap-2">
                  <span>Tipp: Änderungen werden bei Klick auf <strong className="text-slate-800">Änderungen speichern</strong> in der Datenbank gesichert.</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    onClick={handleSaveActivePlan}
                    disabled={savingPlan}
                    className={`font-black text-xs h-9 px-4 rounded-xl shadow-xs gap-1.5 cursor-pointer ${
                      isDirty ? "bg-emerald-600 hover:bg-emerald-700 text-white animate-pulse" : "bg-slate-800 hover:bg-slate-900 text-white"
                    }`}
                  >
                    {savingPlan ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    {savingPlan ? "Speichert..." : isDirty ? "Änderungen speichern *" : "Plan gespeichert"}
                  </Button>
                  <Button
                    type="button"
                    onClick={handleExportPlanPdf}
                    disabled={isExportingPlanPdf}
                    className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-bold text-xs h-9 px-4 rounded-xl shadow-2xs gap-1.5 cursor-pointer"
                    title="Drucken oder als PDF speichern (im Druckfenster „Als PDF speichern“ wählen)"
                  >
                    {isExportingPlanPdf ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" />
                    ) : (
                      <Printer className="w-3.5 h-3.5 text-slate-600" />
                    )}
                    {isExportingPlanPdf ? "Druckfenster offen…" : "Drucken / PDF"}
                  </Button>
                </div>
              </div>

            </div>

        </div>
      ) : (
        <Card className="p-10 text-center border-dashed border-slate-200 bg-white/80 rounded-2xl">
          <div className="flex flex-col items-center justify-center max-w-md mx-auto space-y-4">
            <div className="bg-emerald-50 p-4 rounded-2xl text-emerald-600">
              <Calendar className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <h3 className="font-extrabold text-slate-900 text-base">
                {!canSeeAllPeriodizations && planTeams.length === 0
                  ? "Keine Mannschaften freigeschaltet"
                  : selectedTeam !== "all"
                  ? `Periodisierung für ${selectedTeam}`
                  : "Keine Mannschaft ausgewählt"}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                {!canSeeAllPeriodizations && planTeams.length === 0
                  ? "Aktuell sind für dein Benutzerkonto noch keine Mannschaften für die Periodisierungsansicht freigeschaltet. Bitte wende dich an einen Vereinsadministrator oder die sportliche Leitung, um Freigaben zu erhalten."
                  : selectedTeam !== "all"
                  ? `Für die Mannschaft "${selectedTeam}" ist aktuell noch keine Periodisierung aktiv. Starte jetzt direkt ab der aktuellen Kalenderwoche (KW ${getISOWeekNumber(new Date().toISOString().split("T")[0])}) und füge bei Bedarf flexibel weitere Wochen hinzu!`
                  : "Wähle oben eine Mannschaft aus, um die Periodisierung anzusehen oder für das jeweilige Team ab der aktuellen Kalenderwoche zu starten."}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {selectedTeam !== "all" && isTeamAllowed(selectedTeam) ? (
                <Button
                  onClick={() => handleStartTeamPeriodization(selectedTeam)}
                  className="bg-emerald-600 hover:bg-emerald-700 font-black rounded-xl h-10 px-5 text-xs shadow-md cursor-pointer text-white gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  Periodisierung für {selectedTeam} ab aktueller KW starten
                </Button>
              ) : (
                planTeams.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {planTeams.map(t => (
                      <Button
                        key={t}
                        variant="outline"
                        onClick={() => {
                          handleTeamSelectChange(t);
                          const matching = plans.find(p => p.team === t);
                          if (!matching) {
                            handleStartTeamPeriodization(t);
                          }
                        }}
                        className="font-bold rounded-xl h-9 px-3 text-xs border-slate-200 cursor-pointer text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200"
                      >
                        {t} {plans.some(p => p.team === t) ? "öffnen" : "starten"}
                      </Button>
                    ))}
                  </div>
                )
              )}
            </div>

            {plans.length === 0 && (canSeeAllPeriodizations || isAdmin || isSuperuser) && (
              <div className="pt-2 flex justify-center">
                <Button
                  onClick={handleResetPresets}
                  variant="outline"
                  size="sm"
                  className="border-amber-200 bg-amber-50/60 hover:bg-amber-100 text-amber-800 font-bold rounded-xl gap-1.5 cursor-pointer h-9 px-3.5 text-xs shadow-2xs"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  Standard-Periodisierungspläne (Muster) laden
                </Button>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* PRESETS IMPORT DIALOG MODAL */}
      <Dialog open={isResetPresetsModalOpen} onOpenChange={setIsResetPresetsModalOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-600 shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                  Musterpläne als Vorlagen laden?
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5">
                  Bestehende Pläne bleiben vollständig erhalten
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6 text-left">
            <p className="text-xs text-slate-600 leading-relaxed">
              Möchtest du die Muster-Vorlagen (Umschalt- & Positionsspiel-Pläne) als Vorlagen laden? Deine bestehenden Pläne bleiben dabei vollständig erhalten.
            </p>
          </div>
          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 gap-2">
            <Button
              onClick={() => setIsResetPresetsModalOpen(false)}
              variant="outline"
              className="border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold rounded-xl h-9 px-4 text-xs cursor-pointer"
            >
              Abbrechen
            </Button>
            <Button
              onClick={confirmResetPresets}
              className="bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-xl h-9 px-4 text-xs transition-colors cursor-pointer"
            >
              Musterpläne laden
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* EMERGENCY RECOVERY CONFIRMATION MODAL (SUPERUSER ONLY) */}
      <Dialog open={isEmergencyRecoveryModalOpen} onOpenChange={setIsEmergencyRecoveryModalOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200/80 flex items-center justify-center text-rose-600 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                  Notfall-Wiederherstellung
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5">
                  Superuser-Abgleich aus gespeicherten Einheiten
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4 text-left">
            <p className="text-xs text-slate-600 leading-relaxed">
              Möchtest du manuell alle Periodisierungspläne und Wochendramaturgie-Tabellen anhand der in Firestore gespeicherten Trainingseinheiten konsolidieren und abgleichen?
            </p>
            <div className="bg-amber-50/80 border border-amber-200/80 rounded-xl p-3 text-[11px] text-amber-900 leading-relaxed">
              <strong className="font-semibold">Hinweis:</strong> Das automatische Überschreiben im Hintergrund ist dauerhaft deaktiviert. Dieser manuelle Abgleich dient zur einmaligen Reparatur.
            </div>
          </div>
          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 gap-2">
            <Button
              onClick={() => setIsEmergencyRecoveryModalOpen(false)}
              variant="outline"
              className="border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold rounded-xl h-9 px-4 text-xs cursor-pointer"
            >
              Abbrechen
            </Button>
            <Button
              disabled={isSyncingFromSessions}
              onClick={async () => {
                setIsEmergencyRecoveryModalOpen(false);
                await handleSyncFromSessions();
              }}
              className="bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl h-9 px-4 text-xs transition-colors cursor-pointer"
            >
              {isSyncingFromSessions ? "Wiederherstellung läuft..." : "Wiederherstellung starten"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* SHARE PLAN DIALOG MODAL */}
      <Dialog open={isShareModalOpen} onOpenChange={setIsShareModalOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600 shrink-0">
                <Share2 className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                  Periodisierungsplan teilen
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5 truncate max-w-[280px]">
                  {activePlan?.title || "Link & Offline-Export"}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4 text-left">
            <p className="text-xs text-slate-600 leading-relaxed">
              Jeder, der diesen Link besitzt, kann deinen interaktiven Periodisierungsplan <strong className="text-slate-900 font-semibold">{activePlan?.title}</strong> ohne Registrierung oder Anmeldung ansehen und drucken.
            </p>

            <div className="bg-slate-50 border border-slate-200/80 p-3 rounded-xl flex items-center justify-between gap-2 overflow-hidden">
              <span className="text-xs font-mono text-slate-600 truncate select-all flex-1 pr-2 leading-relaxed">
                {sharedLink}
              </span>
              <Button
                onClick={() => {
                  if (sharedLink) {
                    navigator.clipboard.writeText(sharedLink);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 2500);
                  }
                }}
                className={`text-xs font-semibold h-8 px-3.5 rounded-lg shrink-0 transition-all cursor-pointer ${
                  copiedLink 
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white" 
                    : "bg-slate-900 hover:bg-slate-800 text-white"
                }`}
              >
                {copiedLink ? (
                  <span className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5" />
                    Kopiert!
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <Copy className="w-3.5 h-3.5" />
                    Kopieren
                  </span>
                )}
              </Button>
            </div>

            <div className="p-4 bg-slate-50/70 rounded-xl border border-slate-200/80 flex flex-col gap-2">
              <div className="text-xs font-semibold text-slate-900">Alternative: Standalone HTML Archiv</div>
              <p className="text-[11px] text-slate-500 leading-normal">
                Herunterladen als eigenständige HTML-Webseite. Perfekt zum Teilen per E-Mail/WhatsApp oder zur Offline-Archivierung auf deinem Rechner oder Tablet.
              </p>
              <Button
                onClick={() => {
                  if (!activePlan) return;
                  const refExIds = Array.from(new Set(activePlan.weeks?.flatMap((w: any) => w.exerciseIds || []) || [])) as string[];
                  const refSessionIds = Array.from(new Set(activePlan.weeks?.flatMap((w: any) => w.sessionIds || []) || [])) as string[];

                  const planExs = exercises.filter(ex => refExIds.includes(ex.id || ''));
                  const planSess = sessions.filter(s => refSessionIds.includes(s.id || ''));

                  const html = generatePeriodizationHtml(activePlan, planExs, planSess);
                  downloadStandaloneHtml(`${activePlan.title.replace(/\s+/g, "_")}.html`, html);
                }}
                variant="outline"
                className="border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-xs h-9 rounded-xl flex items-center justify-center gap-1.5 mt-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" /> Standalone HTML herunterladen
              </Button>
            </div>
          </div>
          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100">
            <Button
              onClick={() => setIsShareModalOpen(false)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl h-9 px-4 text-xs cursor-pointer"
            >
              Fertig
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* STANDARD WEEKLY TEMPLATE SETTINGS DIALOG MODAL */}
      <Dialog open={isTemplateModalOpen} onOpenChange={setIsTemplateModalOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600 shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                  Standard-Wochenstruktur-Template
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5">
                  Universelle Wochenvorlage mit Tageszielen, Spielphasen, Prinzipien und Methodiken
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4 text-left flex-1 overflow-hidden flex flex-col">
            <p className="text-xs text-slate-500 leading-relaxed shrink-0">
              Beim Anlegen neuer Wochen wird dieses Schema automatisch angewendet.
            </p>

            <ScrollArea className="flex-1 max-h-[500px] pr-2">
              <div className="space-y-3.5 pb-2">
                {templateDays.map((day, idx) => (
                  <div key={day.id || idx} className="p-4 bg-slate-50/80 border border-slate-200 rounded-2xl space-y-3 relative shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                      <div className="flex flex-wrap items-center gap-2 flex-1">
                        <span className="text-xs font-black text-slate-400 font-mono w-5">#{idx + 1}</span>
                        <select
                          value={day.dayName}
                          onChange={(e) => {
                            const copy = [...templateDays];
                            copy[idx] = { ...copy[idx], dayName: e.target.value };
                            setTemplateDays(copy);
                          }}
                          className="bg-white border border-slate-200 text-xs font-bold rounded-xl px-2.5 py-1.5 shadow-2xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                        >
                          {WEEKDAY_NAMES.map(w => (
                            <option key={w} value={w}>{w}</option>
                          ))}
                        </select>

                        <select
                          value={day.type || "training"}
                          onChange={(e) => {
                            const copy = [...templateDays];
                            copy[idx] = { ...copy[idx], type: e.target.value as any };
                            setTemplateDays(copy);
                          }}
                          className="bg-white border border-slate-200 text-xs font-bold rounded-xl px-2.5 py-1.5 shadow-2xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                        >
                          <option value="training">⚽ Training</option>
                          <option value="match">🏆 Wettkampf (Matchday)</option>
                          <option value="rest">🧘 Ruhetag / Regeneration</option>
                          <option value="other">📋 Sonstiges</option>
                        </select>

                        <select
                          value={day.intensity || "Medium"}
                          onChange={(e) => {
                            const copy = [...templateDays];
                            copy[idx] = { ...copy[idx], intensity: e.target.value as any };
                            setTemplateDays(copy);
                          }}
                          className="bg-white border border-slate-200 text-xs font-bold rounded-xl px-2.5 py-1.5 shadow-2xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                        >
                          <option value="Low">Low Belastung</option>
                          <option value="Medium">Medium Belastung</option>
                          <option value="High">High Belastung</option>
                        </select>

                        <input
                          type="text"
                          value={day.dayFunction || ""}
                          onChange={(e) => {
                            const copy = [...templateDays];
                            copy[idx] = { ...copy[idx], dayFunction: e.target.value };
                            setTemplateDays(copy);
                          }}
                          placeholder="Funktion (z.B. Individualisieren / Entwickeln)..."
                          className="bg-white border border-slate-200 text-xs font-medium rounded-xl px-2.5 py-1.5 shadow-2xs text-slate-800 w-44 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          setTemplateDays(templateDays.filter((_, i) => i !== idx));
                        }}
                        className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 p-1.5 h-8 w-8 rounded-xl shrink-0 cursor-pointer"
                        title="Tag entfernen"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>

                    {/* 1. Lernziel & Fokus */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-emerald-800 block">🎯 1. Tages-Lernziel / Hauptfokus</label>
                        <Input
                          value={day.learningGoal || day.focus || ""}
                          onChange={(e) => {
                            const copy = [...templateDays];
                            copy[idx] = { ...copy[idx], learningGoal: e.target.value, focus: e.target.value };
                            setTemplateDays(copy);
                          }}
                          placeholder="z.B. Schnelles Gegenpressing & Restabsicherung"
                          className="h-8 text-xs bg-white rounded-xl font-bold text-slate-900"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-blue-800 block">🔄 2. Spielphase</label>
                        <GamePhaseSelect
                          variant="compact"
                          value={day.gamePhase || ""}
                          onChange={(val) => {
                            const copy = [...templateDays];
                            copy[idx] = { ...copy[idx], gamePhase: val };
                            setTemplateDays(copy);
                          }}
                          placeholder="z.B. Umschalten nach Ballverlust..."
                        />
                      </div>
                    </div>

                    {/* 2. Prinzip & Methodik */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-600 block">📐 3. Taktisches Prinzip</label>
                        <PrincipleSelect
                          value={day.principle || ""}
                          onChange={(val) => {
                            const copy = [...templateDays];
                            copy[idx] = { ...copy[idx], principle: val };
                            setTemplateDays(copy);
                          }}
                          placeholder="z.B. Rest, Linie Brechen, Gierig..."
                          variant="compact"
                          multiple={true}
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-purple-800 block">🧪 4. Methodik / Spielform</label>
                        <Input
                          value={day.methodology || ""}
                          onChange={(e) => {
                            const copy = [...templateDays];
                            copy[idx] = { ...copy[idx], methodology: e.target.value };
                            setTemplateDays(copy);
                          }}
                          placeholder="z.B. Spielform (Positionsspiel / Rondo)"
                          className="h-8 text-xs bg-white rounded-xl"
                        />
                      </div>
                    </div>

                    {/* 3. Individualisierung & Notizen */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-teal-800 block">👤 5. Individualisierung (Position / Spieler)</label>
                        <Input
                          value={day.individualization || ""}
                          onChange={(e) => {
                            const copy = [...templateDays];
                            copy[idx] = { ...copy[idx], individualization: e.target.value };
                            setTemplateDays(copy);
                          }}
                          placeholder="z.B. Sonderaufgabe 6er / Flügelspieler..."
                          className="h-8 text-xs bg-white rounded-xl"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-slate-500 block">📋 Grobe Inhalte / Coaching Notes</label>
                        <Input
                          value={day.notes || ""}
                          onChange={(e) => {
                            const copy = [...templateDays];
                            copy[idx] = { ...copy[idx], notes: e.target.value };
                            setTemplateDays(copy);
                          }}
                          placeholder="z.B. Rondo 4v4+3, Torschuss nach Umschaltmoment..."
                          className="h-8 text-xs bg-white rounded-xl"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 shrink-0">
              <Button
                type="button"
                onClick={() => {
                  const newTmplDay: WeeklyTrainingDay = {
                    id: `tmpl-${Date.now()}`,
                    dayName: "Mittwoch",
                    type: "training",
                    focus: "Neuer Schwerpunkt",
                    learningGoal: "Lernziel für diesen Tag...",
                    gamePhase: "",
                    principle: "",
                    methodology: "",
                    individualization: "",
                    intensity: "Medium",
                    notes: ""
                  };
                  setTemplateDays([...templateDays, newTmplDay]);
                }}
                variant="outline"
                className="border-dashed border-emerald-300 bg-emerald-50/50 hover:bg-emerald-100/60 text-emerald-800 font-semibold text-xs h-9 rounded-xl gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Neuen Tag zum Schema hinzufügen
              </Button>

              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setTemplateDays(JSON.parse(JSON.stringify(DEFAULT_WEEKLY_TEMPLATE)));
                }}
                className="text-xs text-slate-500 hover:text-amber-600 font-medium h-8 cursor-pointer"
              >
                Auf Standard-Preset zurücksetzen
              </Button>
            </div>
          </div>

          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 gap-2 flex flex-col sm:flex-row justify-end bg-slate-50/70 border-t border-slate-100 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsTemplateModalOpen(false)}
              className="border-slate-200 text-slate-700 font-semibold rounded-xl h-9 px-4 text-xs cursor-pointer"
            >
              Abbrechen
            </Button>
            <Button
              type="button"
              onClick={() => handleSaveTemplate(false)}
              disabled={savingPlan}
              variant="outline"
              className="border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-semibold rounded-xl h-9 px-4 text-xs cursor-pointer"
            >
              {savingPlan ? "Speichert..." : "Vorlage speichern"}
            </Button>
            <Button
              type="button"
              onClick={() => handleSaveTemplate(true)}
              disabled={savingPlan}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl h-9 px-4 text-xs cursor-pointer"
            >
              {savingPlan ? "Speichert..." : "Vorlage speichern & auf alle Wochen anwenden"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>



      {/* EDIT PHASE MODAL */}
      <Dialog open={isPhaseModalOpen} onOpenChange={setIsPhaseModalOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600 shrink-0">
                <Sliders className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                  Taktische Phase anpassen
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5">
                  Zeitraum, Thema und Farbgebung bearbeiten
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          {editingPhase && (
            <form onSubmit={handleSavePhaseEdit}>
              <div className="p-6 space-y-4 text-left">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Phasen-Bezeichnung</label>
                  <Input
                    required
                    value={editingPhase.name}
                    onChange={e => setEditingPhase({ ...editingPhase, name: e.target.value })}
                    placeholder="z.B. Vorbereitungsphase I (Grundlagen)"
                    className="h-9 text-xs rounded-xl font-medium"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Taktisches Phasenthema (Dominant)</label>
                  <Input
                    required
                    value={editingPhase.tacticalTheme}
                    onChange={e => setEditingPhase({ ...editingPhase, tacticalTheme: e.target.value })}
                    placeholder="z.B. Flaches Aufbauspiel & Feldzonen"
                    className="h-9 text-xs rounded-xl font-medium"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 block">Startwoche</label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={activePlan?.weeks.length || 52}
                      value={editingPhase.startWeek}
                      onChange={e => setEditingPhase({ ...editingPhase, startWeek: Number(e.target.value) })}
                      className="w-full bg-white border border-slate-200 text-xs font-medium tabular-nums rounded-xl px-2.5 h-9 text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700 block">Endwoche</label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={activePlan?.weeks.length || 52}
                      value={editingPhase.endWeek}
                      onChange={e => setEditingPhase({ ...editingPhase, endWeek: Number(e.target.value) })}
                      className="w-full bg-white border border-slate-200 text-xs font-medium tabular-nums rounded-xl px-2.5 h-9 text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Farbschema der Phase</label>
                  <select
                    value={editingPhase.color}
                    onChange={e => setEditingPhase({ ...editingPhase, color: e.target.value })}
                    className="w-full bg-white border border-slate-200 text-xs font-medium rounded-xl px-2.5 h-9 text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all cursor-pointer"
                  >
                    <option value="bg-emerald-500">🟢 Smaragd-Grün (Basis / Vorbereitung I)</option>
                    <option value="bg-blue-500">🔵 Blau (Aufbau / Spielformen)</option>
                    <option value="bg-purple-500">🟣 Lila (Taktik & Playoffs)</option>
                    <option value="bg-amber-500">🟡 Bernstein (Tapering & Frische)</option>
                    <option value="bg-orange-500">🟠 Orange (Wettkampfphase)</option>
                    <option value="bg-rose-500">🔴 Rot (Höchstbelastung)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Detailziele dieser Taktik-Phase</label>
                  <Textarea
                    value={editingPhase.goals}
                    onChange={e => setEditingPhase({ ...editingPhase, goals: e.target.value })}
                    placeholder="Welche konkreten sportlichen Vorgaben müssen am Ende dieser Phase erreicht worden sein?"
                    className="min-h-[80px] text-xs rounded-xl"
                  />
                </div>
              </div>

              <DialogFooter className="mx-0 mb-0 px-6 py-3.5 gap-2 flex flex-col sm:flex-row sm:justify-between items-center bg-slate-50/70 border-t border-slate-100">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setPhaseToDelete(editingPhase);
                    setIsDeletePhaseConfirmOpen(true);
                  }}
                  className="h-9 rounded-xl font-semibold cursor-pointer text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 gap-1.5 w-full sm:w-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Phase löschen
                </Button>
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setIsPhaseModalOpen(false);
                      setEditingPhase(null);
                    }}
                    className="h-9 rounded-xl font-semibold cursor-pointer text-xs border-slate-200 text-slate-700"
                  >
                    Abbrechen
                  </Button>
                  <Button
                    type="submit"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl h-9 px-4 text-xs cursor-pointer"
                  >
                    Speichern
                  </Button>
                </div>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* ADD PHASE MODAL */}
      <Dialog open={isAddPhaseModalOpen} onOpenChange={setIsAddPhaseModalOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600 shrink-0">
                <Plus className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                  Neue Makrozyklus-Phase hinzufügen
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5">
                  Dauer, Thema und Detailziele festlegen
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <form onSubmit={handleAddPhaseSubmit}>
            <div className="p-6 space-y-4 text-left">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 block">Phasen-Bezeichnung</label>
                <Input
                  required
                  value={newPhaseData.name}
                  onChange={e => setNewPhaseData({ ...newPhaseData, name: e.target.value })}
                  placeholder="z.B. Vorbereitung Phase 2, Playoffs, Winterpause"
                  className="h-9 text-xs rounded-xl font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 block">Taktisches Phasenthema (Dominant)</label>
                <Input
                  required
                  value={newPhaseData.tacticalTheme}
                  onChange={e => setNewPhaseData({ ...newPhaseData, tacticalTheme: e.target.value })}
                  placeholder="z.B. Gegenpressing, Umschaltspiel, Feldzonen"
                  className="h-9 text-xs rounded-xl font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Dauer (in Wochen)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={20}
                    value={newPhaseData.durationWeeks}
                    onChange={e => setNewPhaseData({ ...newPhaseData, durationWeeks: Number(e.target.value) })}
                    className="w-full bg-white border border-slate-200 text-xs font-medium tabular-nums rounded-xl px-2.5 h-9 text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 block">Farbschema</label>
                  <select
                    value={newPhaseData.color}
                    onChange={e => setNewPhaseData({ ...newPhaseData, color: e.target.value })}
                    className="w-full bg-white border border-slate-200 text-xs font-medium rounded-xl px-2.5 h-9 text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all cursor-pointer"
                  >
                    <option value="bg-purple-500">🟣 Lila (Playoffs / Spezial)</option>
                    <option value="bg-emerald-500">🟢 Grün (Grundlagen / Basis)</option>
                    <option value="bg-blue-500">🔵 Blau (Aufbau / Taktik)</option>
                    <option value="bg-amber-500">🟡 Bernstein (Tapering)</option>
                    <option value="bg-orange-500">🟠 Orange (Wettkampf)</option>
                    <option value="bg-rose-500">🔴 Rot (Höchstbelastung)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 block">Detailziele dieser Phase</label>
                <Textarea
                  value={newPhaseData.goals}
                  onChange={e => setNewPhaseData({ ...newPhaseData, goals: e.target.value })}
                  placeholder="Konkrete Vorgaben oder Anmerkungen für diese Trainingsphase..."
                  className="min-h-[80px] text-xs rounded-xl"
                />
              </div>
            </div>

            <DialogFooter className="mx-0 mb-0 px-6 py-3.5 gap-2 bg-slate-50/70 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddPhaseModalOpen(false)}
                className="h-9 rounded-xl font-semibold cursor-pointer text-xs border-slate-200 text-slate-700"
              >
                Abbrechen
              </Button>
              <Button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl h-9 px-4 text-xs cursor-pointer"
              >
                Phase hinzufügen
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DELETE PHASE CONFIRMATION MODAL */}
      <Dialog open={isDeletePhaseConfirmOpen} onOpenChange={setIsDeletePhaseConfirmOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200/80 flex items-center justify-center text-rose-600 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                  Makrozyklus-Phase löschen?
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {phaseToDelete?.name ? `${phaseToDelete.name} · Woche ${phaseToDelete.startWeek}–${phaseToDelete.endWeek}` : "Bestätigung erforderlich"}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4 text-left">
            <p className="text-xs text-slate-600 leading-relaxed tabular-nums">
              Möchtest du die Phase <strong className="text-slate-900 font-semibold">"{phaseToDelete?.name}"</strong> (Woche {phaseToDelete?.startWeek}–{phaseToDelete?.endWeek}) wirklich löschen?
            </p>
            <div className="bg-amber-50/80 border border-amber-200/80 p-3 rounded-xl text-[11px] text-amber-900 leading-normal space-y-1">
              <p className="font-semibold">Automatisches Anpassen</p>
              <p>Die verbleibenden Phasen und Gesamtwochen werden nahtlos zusammengerückt und neu nummeriert. Das Enddatum des Plans wird automatisch neu berechnet.</p>
            </div>
          </div>
          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 gap-2 bg-slate-50/70 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsDeletePhaseConfirmOpen(false);
                setPhaseToDelete(null);
              }}
              className="h-9 rounded-xl font-semibold cursor-pointer text-xs border-slate-200 text-slate-700"
            >
              Abbrechen
            </Button>
            <Button
              type="button"
              onClick={handleConfirmDeletePhase}
              className="bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl h-9 px-4 text-xs cursor-pointer"
            >
              Phase endgültig löschen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* EXERCISE LINK DIALOG (REAL LIVE DATA SELECT) */}
      <Dialog open={isExerciseLinkOpen} onOpenChange={setIsExerciseLinkOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600 shrink-0">
                <Sliders className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                  Übung aus Sammlung verknüpfen
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5">
                  Ausgewählte Übungen werden direkt zugeordnet
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4 text-left">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-slate-400" />
              <Input
                value={searchExerciseTerm}
                onChange={e => setSearchExerciseTerm(e.target.value)}
                placeholder="Suche nach Name, Typ oder Taktik-Fokus..."
                className="pl-9 h-9 text-xs rounded-xl"
              />
            </div>

            <ScrollArea className="h-64 rounded-xl border border-slate-200/80 p-1.5 bg-slate-50/50">
              <div className="space-y-1">
                {exercisesFiltered().map((ex) => {
                  const alreadyLinked = isExerciseAlreadyLinked(ex.id);
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => handleToggleExerciseLink(ex.id)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs text-left font-medium transition-all cursor-pointer ${
                        alreadyLinked 
                          ? "bg-emerald-50 border border-emerald-200/80 text-emerald-900" 
                          : "hover:bg-white text-slate-700"
                      }`}
                    >
                      <div className="min-w-0 pr-3 space-y-0.5">
                        <span className="font-semibold truncate block text-slate-900">{ex.name}</span>
                        <div className="flex gap-1.5 items-center text-[11px] text-slate-500">
                          <span className="text-emerald-700 font-medium shrink-0">{ex.type}</span>
                          <span>·</span>
                          <span className="truncate">{Array.isArray(ex.goal) ? ex.goal.slice(0, 2).join(", ") : ex.goal}</span>
                        </div>
                      </div>
                      {alreadyLinked ? (
                        <Check className="h-4.5 w-4.5 text-emerald-600 shrink-0 bg-emerald-100 p-0.5 rounded-full" />
                      ) : (
                        <Plus className="h-4 w-4 text-slate-400 shrink-0 hover:text-emerald-600" />
                      )}
                    </button>
                  );
                })}
                {exercisesFiltered().length === 0 && (
                  <div className="px-3 py-10 text-center text-xs text-slate-400 italic">
                    Keine Übungen in deiner Sammlung gefunden.
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100">
            <Button
              type="button"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold h-9 px-4 rounded-xl text-xs cursor-pointer"
              onClick={() => {
                setIsExerciseLinkOpen(false);
                setLinkingWeekId(null);
                setSearchExerciseTerm("");
              }}
            >
              Fertig
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* SESSION LINK DIALOG (REAL LIVE SESSIONS SELECT) */}
      <Dialog open={isSessionLinkOpen} onOpenChange={setIsSessionLinkOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600 shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                  Trainingseinheit verknüpfen
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5">
                  {activePlan?.team && activePlan.team !== "all"
                    ? `Mannschaftsfilter: ${activePlan.team}`
                    : "Wähle eine Trainingseinheit zum Verknüpfen aus."}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4 text-left">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-slate-400" />
              <Input
                value={searchSessionTerm}
                onChange={e => setSearchSessionTerm(e.target.value)}
                placeholder={activePlan?.team && activePlan.team !== "all" ? `Suche Einheiten von ${activePlan.team}...` : "Nach Einheiten-Titel, Datum oder Team suchen..."}
                className="pl-9 h-9 text-xs rounded-xl"
              />
            </div>

            <ScrollArea className="h-64 rounded-xl border border-slate-200/80 p-1.5 bg-slate-50/50">
              <div className="space-y-1">
                {sessionsFiltered().map((sess) => {
                  const alreadyLinked = isSessionAlreadyLinked(sess.id);
                  return (
                    <button
                      key={sess.id}
                      type="button"
                      onClick={() => handleToggleSessionLink(sess.id)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs text-left font-medium transition-all cursor-pointer ${
                        alreadyLinked 
                          ? "bg-emerald-50 border border-emerald-200/80 text-emerald-900" 
                          : "hover:bg-white text-slate-700"
                      }`}
                    >
                      <div className="min-w-0 pr-3 space-y-0.5">
                        <span className="font-semibold truncate block text-slate-900">{sess.team ? `${sess.team} Training` : (sess.title || "Einheit")}</span>
                        <div className="flex gap-1.5 items-center text-[11px] text-slate-500 tabular-nums">
                          <span className="text-emerald-700 font-medium shrink-0">{sess.team || "Ohne Mannschaft"}</span>
                          <span>·</span>
                          <span>{sess.date}</span>
                        </div>
                      </div>
                      {alreadyLinked ? (
                        <Check className="h-4.5 w-4.5 text-emerald-600 shrink-0 bg-emerald-100 p-0.5 rounded-full" />
                      ) : (
                        <Plus className="h-4 w-4 text-slate-400 shrink-0 hover:text-emerald-600" />
                      )}
                    </button>
                  );
                })}
                {sessionsFiltered().length === 0 && (
                  <div className="px-3 py-10 text-center text-xs text-slate-400 italic">
                    {activePlan?.team && activePlan.team !== "all" 
                      ? `Keine passenden Trainingseinheiten für Mannschaft "${activePlan.team}" gefunden.`
                      : "Keine Trainingseinheiten gefunden."}
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100">
            <Button
              type="button"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold h-9 px-4 rounded-xl text-xs cursor-pointer"
              onClick={() => {
                setIsSessionLinkOpen(false);
                setLinkingSessionWeekId(null);
                setLinkingSessionDay(null);
                setSearchSessionTerm("");
              }}
            >
              Fertig
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* EDIT DAY MODAL DIALOG */}
      <Dialog open={isEditDayModalOpen} onOpenChange={setIsEditDayModalOpen}>
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden bg-white rounded-2xl border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600 shrink-0">
                <Pencil className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                  Trainingstag bearbeiten
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5">
                  Lernziel, Spielphase, Prinzip, Methodik, Datum und Belastung
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {editingDayData && (
            <div className="p-6 space-y-4 max-h-[68vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Wochentag</label>
                  <select
                    value={editingDayData.day.dayName}
                    onChange={(e) => setEditingDayData({
                      ...editingDayData,
                      day: { ...editingDayData.day, dayName: e.target.value }
                    })}
                    className="w-full bg-white border border-slate-200 text-xs font-medium rounded-xl px-3 h-9 text-slate-800 focus:ring-1 focus:ring-emerald-500"
                  >
                    {WEEKDAY_NAMES.map(w => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Datum (optional)</label>
                  <Input
                    type="date"
                    value={editingDayData.day.date || ""}
                    onChange={(e) => setEditingDayData({
                      ...editingDayData,
                      day: { ...editingDayData.day, date: e.target.value }
                    })}
                    className="h-9 text-xs rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Tagestyp</label>
                  <select
                    value={editingDayData.day.type}
                    onChange={(e) => setEditingDayData({
                      ...editingDayData,
                      day: { ...editingDayData.day, type: e.target.value as any }
                    })}
                    className="w-full bg-white border border-slate-200 text-xs font-medium rounded-xl px-3 h-9 text-slate-800 focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value="training">⚽ Training</option>
                    <option value="match">🏆 Spieltag</option>
                    <option value="rest">🧘 Spielfrei</option>
                    <option value="other">📌 Sonstiges</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Belastungsstufe</label>
                  <select
                    value={editingDayData.day.intensity}
                    onChange={(e) => setEditingDayData({
                      ...editingDayData,
                      day: { ...editingDayData.day, intensity: e.target.value as any }
                    })}
                    className="w-full bg-white border border-slate-200 text-xs font-medium rounded-xl px-3 h-9 text-slate-800 focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value="Low">🟢 Low Belastung</option>
                    <option value="Medium">🟡 Medium Belastung</option>
                    <option value="High">🔴 High Belastung</option>
                    <option value="Recovery">🔵 Recovery</option>
                  </select>
                </div>
              </div>

              {/* 1. Lernziel */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">🎯 Lernziel (Tagesziel)</label>
                  <span className="text-[11px] text-slate-400">Schablone: [Handlung], indem [Verhalten]...</span>
                </div>
                <Input
                  value={editingDayData.day.learningGoal || editingDayData.day.focus || ""}
                  onChange={(e) => setEditingDayData({
                    ...editingDayData,
                    day: { ...editingDayData.day, learningGoal: e.target.value, focus: e.target.value }
                  })}
                  placeholder="z. B. Die Spieler erzeugen sofortigen Balldruck, indem sie den Ballführenden direkt anlaufen, wenn sie den Ball verlieren..."
                  className="h-9 text-xs rounded-xl"
                />
                <p className="text-[11px] text-slate-500">
                  Schablone: Die Spieler <strong className="font-semibold text-slate-700">[Handlung]</strong>, indem sie <strong className="font-semibold text-slate-700">[Verhalten]</strong> in <strong className="font-semibold text-slate-700">[Spielsituation]</strong> umsetzen.
                </p>
              </div>

              {/* 2. Spielphase & 3. Prinzip */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">🔄 Spielphase</label>
                  <GamePhaseSelect
                    variant="compact"
                    value={editingDayData.day.gamePhase || ""}
                    onChange={(val) => setEditingDayData({
                      ...editingDayData,
                      day: { ...editingDayData.day, gamePhase: val }
                    })}
                    placeholder="Spielphase wählen..."
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">📐 Taktisches Prinzip</label>
                  <PrincipleSelect
                    value={editingDayData.day.principle || ""}
                    onChange={(val) => setEditingDayData({
                      ...editingDayData,
                      day: { ...editingDayData.day, principle: val }
                    })}
                    placeholder="Prinzip wählen..."
                    variant="compact"
                    multiple={true}
                  />
                </div>
              </div>

              {/* 4. Methodik */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">🧪 Methodik</label>
                <Input
                  value={editingDayData.day.methodology || ""}
                  onChange={(e) => setEditingDayData({
                    ...editingDayData,
                    day: { ...editingDayData.day, methodology: e.target.value }
                  })}
                  placeholder="z. B. Spielform, Positionsspiel, Rondo..."
                  className="h-9 text-xs rounded-xl"
                />
              </div>

              {/* 5. Individualisierung */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">👤 Individualisierung</label>
                <Input
                  value={editingDayData.day.individualization || ""}
                  onChange={(e) => setEditingDayData({
                    ...editingDayData,
                    day: { ...editingDayData.day, individualization: e.target.value }
                  })}
                  placeholder="z. B. Sonderaufgaben für Flügelspieler, Reha, etc..."
                  className="h-9 text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Grobe Inhalte & Coaching Notes</label>
                <Textarea
                  value={editingDayData.day.notes || ""}
                  onChange={(e) => setEditingDayData({
                    ...editingDayData,
                    day: { ...editingDayData.day, notes: e.target.value }
                  })}
                  placeholder="z.B. 4vs4 Spielformen, Torschuss unter Gegnerdruck..."
                  className="text-xs rounded-xl min-h-[60px]"
                />
              </div>
            </div>
          )}

          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditDayModalOpen(false)}
              className="text-xs font-semibold rounded-xl h-9 px-4 border-slate-200 text-slate-700 cursor-pointer"
            >
              Abbrechen
            </Button>
            <Button
              type="button"
              onClick={handleSaveEditingDay}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl h-9 px-4 cursor-pointer"
            >
              Änderungen speichern
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ADD DAY MODAL DIALOG */}
      <Dialog open={isAddDayModalOpen} onOpenChange={setIsAddDayModalOpen}>
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden bg-white rounded-2xl border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-600 shrink-0">
                <Plus className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                  Neuen Trainingstag hinzufügen
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5">
                  Zielwoche und Tagesparameter auswählen
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {activePlan && (
            <div className="p-6 space-y-4 max-h-[68vh] overflow-y-auto">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Ziel-Woche</label>
                <select
                  value={targetWeekForNewDay}
                  onChange={(e) => setTargetWeekForNewDay(e.target.value)}
                  className="w-full bg-white border border-slate-200 text-xs font-medium rounded-xl px-3 h-9 text-slate-800 focus:ring-1 focus:ring-emerald-500"
                >
                  {activePlan.weeks.map(w => {
                    const kw = getEffectiveWeekKw(w, activePlan.startDate);
                    return (
                      <option key={w.id} value={w.id}>
                        KW {kw}: {w.learningGoal || w.tacticalFocus || "Kein Fokus"}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Wochentag</label>
                  <select
                    value={newDayForm.dayName}
                    onChange={(e) => setNewDayForm({ ...newDayForm, dayName: e.target.value })}
                    className="w-full bg-white border border-slate-200 text-xs font-medium rounded-xl px-3 h-9 text-slate-800 focus:ring-1 focus:ring-emerald-500"
                  >
                    {WEEKDAY_NAMES.map(w => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Tagestyp</label>
                  <select
                    value={newDayForm.type}
                    onChange={(e) => setNewDayForm({ ...newDayForm, type: e.target.value as any })}
                    className="w-full bg-white border border-slate-200 text-xs font-medium rounded-xl px-3 h-9 text-slate-800 focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value="training">⚽ Training</option>
                    <option value="match">🏆 Spieltag</option>
                    <option value="rest">🧘 Spielfrei</option>
                    <option value="other">📌 Sonstiges</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Datum (optional)</label>
                  <Input
                    type="date"
                    value={newDayForm.date || ""}
                    onChange={(e) => setNewDayForm({ ...newDayForm, date: e.target.value })}
                    className="h-9 text-xs rounded-xl"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">Belastungsstufe</label>
                  <select
                    value={newDayForm.intensity}
                    onChange={(e) => setNewDayForm({ ...newDayForm, intensity: e.target.value as any })}
                    className="w-full bg-white border border-slate-200 text-xs font-medium rounded-xl px-3 h-9 text-slate-800 focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value="Low">🟢 Low Belastung</option>
                    <option value="Medium">🟡 Medium Belastung</option>
                    <option value="High">🔴 High Belastung</option>
                    <option value="Recovery">🔵 Recovery</option>
                  </select>
                </div>
              </div>

              {/* 1. Lernziel */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">🎯 Lernziel (Tagesziel)</label>
                  <span className="text-[11px] text-slate-400">Schablone: [Handlung], indem [Verhalten]...</span>
                </div>
                <Input
                  value={newDayForm.learningGoal || newDayForm.focus}
                  onChange={(e) => setNewDayForm({ ...newDayForm, learningGoal: e.target.value, focus: e.target.value })}
                  placeholder="z. B. Die Spieler schaffen Anspielmöglichkeiten, indem sie sich aus dem Deckungsschatten lösen, wenn der Ballführende unter Druck gerät..."
                  className="h-9 text-xs rounded-xl"
                />
                <p className="text-[11px] text-slate-500">
                  Schablone: Die Spieler <strong className="font-semibold text-slate-700">[Handlung]</strong>, indem sie <strong className="font-semibold text-slate-700">[Verhalten]</strong> in <strong className="font-semibold text-slate-700">[Spielsituation]</strong> umsetzen.
                </p>
              </div>

              {/* 2. Spielphase & 3. Prinzip */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">🔄 Spielphase</label>
                  <GamePhaseSelect
                    variant="compact"
                    value={newDayForm.gamePhase || ""}
                    onChange={(val) => setNewDayForm({ ...newDayForm, gamePhase: val })}
                    placeholder="Spielphase wählen..."
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700">📐 Taktisches Prinzip</label>
                  <PrincipleSelect
                    value={newDayForm.principle || ""}
                    onChange={(val) => setNewDayForm({ ...newDayForm, principle: val })}
                    placeholder="Prinzip definieren..."
                    variant="compact"
                    multiple={true}
                  />
                </div>
              </div>

              {/* 4. Methodik */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">🧪 Methodik</label>
                <Input
                  value={newDayForm.methodology || ""}
                  onChange={(e) => setNewDayForm({ ...newDayForm, methodology: e.target.value })}
                  placeholder="z. B. Spielform, Positionsspiel, Rondo..."
                  className="h-9 text-xs rounded-xl"
                />
              </div>

              {/* 5. Individualisierung */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">👤 Individualisierung</label>
                <Input
                  value={newDayForm.individualization || ""}
                  onChange={(e) => setNewDayForm({ ...newDayForm, individualization: e.target.value })}
                  placeholder="z. B. Sonderaufgaben für Flügelspieler, Reha, etc..."
                  className="h-9 text-xs rounded-xl"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Notizen / Coaching Notes</label>
                <Input
                  value={newDayForm.notes}
                  onChange={(e) => setNewDayForm({ ...newDayForm, notes: e.target.value })}
                  placeholder="z.B. 4v4 + 3 Neutrale, Video vor Training..."
                  className="h-9 text-xs rounded-xl"
                />
              </div>
            </div>
          )}

          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddDayModalOpen(false)}
              className="text-xs font-semibold rounded-xl h-9 px-4 border-slate-200 text-slate-700 cursor-pointer"
            >
              Abbrechen
            </Button>
            <Button
              type="button"
              onClick={handleCreateNewDaySubmit}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-xl h-9 px-4 cursor-pointer"
            >
              Tag anlegen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* SESSION DETAIL HIGHLIGHT DIALOG */}
      <SessionDetailModal
        session={viewingSession}
        isOpen={!!viewingSession}
        onClose={() => setViewingSession(null)}
        onEditSession={(session) => {
          handleEditSessionWithUnsavedCheck(session.id);
          setViewingSession(null);
        }}
        exercises={exercises}
        plans={plans}
      />

      {/* Floating Save Button */}
      <AnimatePresence>
        {isDirty && activePlan && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white rounded-2xl p-4 shadow-2xl shadow-emerald-950/20 border border-slate-800 flex items-center justify-between gap-6 max-w-lg w-[calc(100%-2rem)] print:hidden"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center text-white shrink-0">
                <RefreshCw className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold tracking-tight">Ungespeicherte Änderungen</p>
                <p className="text-[11px] text-slate-400 truncate">"{activePlan.title}" hat ungespeicherte Änderungen</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={handleDiscardChanges}
                className="text-slate-300 hover:text-white hover:bg-slate-800 font-semibold rounded-xl text-xs h-9 px-3 cursor-pointer"
              >
                Verwerfen
              </Button>
              <Button
                size="sm"
                onClick={handleSaveActivePlan}
                disabled={savingPlan}
                className="bg-emerald-600 hover:bg-emerald-500 font-semibold text-white rounded-xl text-xs h-9 px-4 flex items-center gap-1.5 cursor-pointer"
              >
                {savingPlan ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Speichern...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Speichern
                  </>
                )}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* UNSAVED CHANGES BEFORE SESSION PLANNING/EDITING MODAL */}
      <Dialog open={isUnsavedSessionModalOpen} onOpenChange={(open) => { if (!open) handleCancelProceedToSession(); }}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/80 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold text-slate-900 tracking-tight">
                  Ungespeicherte Änderungen
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-500 mt-0.5">
                  Änderungen in der Periodisierung vor dem Wechsel sichern
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-4 text-left">
            <p className="text-xs text-slate-600 leading-relaxed">
              Du hast Änderungen an deiner Periodisierungstabelle bzw. Wochendramaturgie vorgenommen (z.&nbsp;B. Wochenziele, Tagesziele oder Trainingsschwerpunkte), die noch nicht gespeichert wurden.
            </p>

            {pendingSessionPrefill && (
              <div className="bg-slate-50/70 border border-slate-200/80 rounded-xl p-3.5 text-left">
                <div className="text-[11px] font-semibold text-slate-500 mb-1">
                  Geplante Trainingseinheit
                </div>
                <div className="text-xs font-semibold text-slate-900 line-clamp-1">
                  {pendingSessionPrefill.title || "Trainingseinheit"}
                </div>
                <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5 tabular-nums">
                  <span>{pendingSessionPrefill.date || "Datum offen"}</span>
                  {pendingSessionPrefill.team && (
                    <>
                      <span>·</span>
                      <span>{pendingSessionPrefill.team}</span>
                    </>
                  )}
                </div>
              </div>
            )}

            <p className="text-xs text-slate-600">
              Möchtest du den Periodisierungsplan vor dem Wechsel in die Trainingsplanung speichern?
            </p>
          </div>

          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 flex-col sm:flex-col gap-2">
            <Button
              type="button"
              onClick={handleSaveAndProceedToSession}
              disabled={savingPlan}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl h-9 px-4 text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              {savingPlan ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Speichere Periodisierung...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Änderungen speichern & zur Trainingsplanung
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={savingPlan}
              onClick={handleDiscardAndProceedToSession}
              className="w-full border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-xl h-9 px-4 text-xs cursor-pointer"
            >
              Ohne Speichern zur Trainingsplanung
            </Button>

            <Button
              type="button"
              variant="ghost"
              disabled={savingPlan}
              onClick={handleCancelProceedToSession}
              className="w-full text-slate-500 hover:text-slate-800 hover:bg-slate-100 font-medium rounded-xl h-8 px-4 text-xs cursor-pointer"
            >
              Abbrechen & im Plan bleiben
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Superuser KI-Formulierungshilfe Modal */}
      {isSuperuser && (
        <GoalFormulationAssistantModal
          isOpen={isGoalAssistantOpen}
          onClose={() => {
            setIsGoalAssistantOpen(false);
            setGoalAssistantTargetWeek(null);
          }}
          type="weekly"
          initialGoal={goalAssistantTargetWeek?.learningGoal || goalAssistantTargetWeek?.tacticalFocus || ""}
          gamePhase={goalAssistantTargetWeek?.gamePhase || ""}
          principle={goalAssistantTargetWeek?.principle || ""}
          ageGroup={activePlan?.team ? `${activePlan.team} NLZ` : "U15–U17 (Leistungsbereich / NLZ)"}
          onApplyGoal={(formattedGoal) => {
            if (goalAssistantTargetWeek) {
              handleUpdateWeek(goalAssistantTargetWeek.id, {
                learningGoal: formattedGoal,
                tacticalFocus: formattedGoal
              });
            }
          }}
        />
      )}

      <ConfirmDialog
        isOpen={!!confirmDialogConfig}
        onClose={() => setConfirmDialogConfig(null)}
        onConfirm={() => {
          confirmDialogConfig?.onConfirm();
        }}
        title={confirmDialogConfig?.title || ""}
        message={confirmDialogConfig?.message || ""}
        confirmLabel={confirmDialogConfig?.confirmLabel || "Bestätigen"}
        variant={confirmDialogConfig?.variant || "default"}
      />

    </div>
  );

  // Helper selectors
  function teamRegistrations() {
    const map = new Map<string, string>();
    teams.forEach(t => {
      const clean = (t.name || '').trim();
      if (clean && !map.has(clean.toLowerCase())) map.set(clean.toLowerCase(), clean);
    });
    return Array.from(map.values());
  }

  function exercisesFiltered() {
    return exercises.filter(ex => {
      if (!searchExerciseTerm) return true;
      const t = searchExerciseTerm.toLowerCase();
      return (
        ex.name.toLowerCase().includes(t) ||
        ex.type.toLowerCase().includes(t) ||
        (Array.isArray(ex.goal) ? ex.goal.join(" ").toLowerCase().includes(t) : ex.goal.toLowerCase().includes(t))
      );
    });
  }

  function sessionsFiltered() {
    return sessions.filter(s => {
      // Restrict linking to sessions that match the active periodization plan's team
      if (activePlan?.team && activePlan.team.trim() !== "" && activePlan.team.toLowerCase() !== "all") {
        const planTeamNorm = activePlan.team.trim().toLowerCase();
        const sessTeamNorm = (s.team || "").trim().toLowerCase();
        if (sessTeamNorm !== planTeamNorm) {
          return false;
        }
      }
      if (!searchSessionTerm) return true;
      const t = searchSessionTerm.toLowerCase();
      return (
        s.title.toLowerCase().includes(t) ||
        (s.team || "").toLowerCase().includes(t) ||
        s.date.toLowerCase().includes(t)
      );
    });
  }

  function isExerciseAlreadyLinked(exId: string) {
    if (!activePlan || !linkingWeekId) return false;
    const week = activePlan.weeks.find(w => w.id === linkingWeekId);
    return !!week?.exerciseIds?.includes(exId);
  }

  function isSessionAlreadyLinked(sId: string) {
    if (!activePlan || !linkingSessionDay) return false;
    const { weekId, dayId } = linkingSessionDay;
    const week = activePlan.weeks.find(w => w.id === weekId);
    if (!week) return false;
    const day = week.trainingDays?.find(d => d.id === dayId);
    return !!day?.sessionIds?.includes(sId);
  }

  function handleToggleExerciseLink(exId: string) {
    if (!activePlan || !linkingWeekId) return;
    const week = activePlan.weeks.find(w => w.id === linkingWeekId);
    if (!week) return;

    let updatedIds = week.exerciseIds || [];
    if (updatedIds.includes(exId)) {
      updatedIds = updatedIds.filter(id => id !== exId);
    } else {
      updatedIds = [...updatedIds, exId];
    }

    handleUpdateWeek(linkingWeekId, { exerciseIds: updatedIds });
  }

  function handleToggleSessionLink(sId: string) {
    if (!activePlan || !linkingSessionDay) return;
    const { weekId, dayId } = linkingSessionDay;

    const weekIndex = activePlan.weeks.findIndex(w => w.id === weekId);
    if (weekIndex === -1) return;

    const week = activePlan.weeks[weekIndex];
    const dayIndex = week.trainingDays?.findIndex(d => d.id === dayId);
    if (dayIndex === undefined || dayIndex === -1) return;

    const currentDays = [...(week.trainingDays || [])];
    const currentDay = { ...currentDays[dayIndex] };

    let updatedSessionIds = currentDay.sessionIds || [];
    if (updatedSessionIds.includes(sId)) {
      updatedSessionIds = updatedSessionIds.filter(id => id !== sId);
    } else {
      updatedSessionIds = [...updatedSessionIds, sId];
    }

    currentDay.sessionIds = updatedSessionIds;
    currentDays[dayIndex] = currentDay;

    handleUpdateWeek(weekId, { trainingDays: currentDays });
  }
}
