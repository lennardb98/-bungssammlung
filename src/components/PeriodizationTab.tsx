import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useAuth } from "./AuthProvider";
import { subscribeToTeams, subscribeToExercises, subscribeToSessions, saveSession, subscribeToPeriodizationPlans, savePeriodizationPlan, deletePeriodizationPlan, sharePeriodizationPlanAsync } from "@/lib/db";
import { Team, Exercise, TrainingSession, PeriodizationPlan, MesoWeek, MacroPhase, WeeklyTrainingDay } from "@/types";
import { SharedSessionView } from "./SharedSessionView";
import { getPeriodizationShareLink, generatePeriodizationHtml, downloadStandaloneHtml } from "../lib/shareUtils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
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
  AlertTriangle
} from "lucide-react";

const WEEKDAY_NAMES = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];

const GERMAN_WEEKDAYS: Record<string, number> = {
  "montag": 0, "mo": 0,
  "dienstag": 1, "di": 1,
  "mittwoch": 2, "mi": 2,
  "donnerstag": 3, "do": 3,
  "freitag": 4, "fr": 4,
  "samstag": 5, "sa": 5,
  "sonntag": 6, "so": 6
};

export function getCalculatedDateForDay(planStartDate: string, weekNumber: number, dayName: string): string {
  if (!planStartDate) return "";
  try {
    const baseDate = new Date(planStartDate);
    if (isNaN(baseDate.getTime())) return "";
    
    // Find the Monday of the start week of the plan
    // In JS, getDay() returns 0 for Sunday, 1 for Monday, etc.
    const dayOfWeek = baseDate.getDay();
    const daysToSubtract = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // days since Monday
    
    const startMonday = new Date(baseDate);
    startMonday.setDate(baseDate.getDate() - daysToSubtract);
    
    // Add (weekNumber - 1) weeks
    const weekMonday = new Date(startMonday);
    weekMonday.setDate(startMonday.getDate() + (weekNumber - 1) * 7);
    
    // Find weekday offset
    const normalizedDayName = dayName.trim().toLowerCase();
    let offset = 0;
    for (const [key, val] of Object.entries(GERMAN_WEEKDAYS)) {
      if (normalizedDayName.startsWith(key)) {
        offset = val;
        break;
      }
    }
    
    const finalDate = new Date(weekMonday);
    finalDate.setDate(weekMonday.getDate() + offset);
    
    const yyyy = finalDate.getFullYear();
    const mm = String(finalDate.getMonth() + 1).padStart(2, "0");
    const dd = String(finalDate.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  } catch (e) {
    console.error("Error calculating date for day:", e);
    return "";
  }
}

// Default standard weekly structure template (universal weekly routine)
export const DEFAULT_WEEKLY_TEMPLATE: WeeklyTrainingDay[] = [
  {
    id: "tmpl-di",
    dayName: "Dienstag",
    type: "training",
    focus: "Spieldynamik & Pressing",
    intensity: "Medium",
    notes: "Grundformen, Rondo 4v4+3, Gegenpressing-Zonen"
  },
  {
    id: "tmpl-do",
    dayName: "Donnerstag",
    type: "training",
    focus: "Taktik & Standards",
    intensity: "High",
    notes: "Große Spielformen 11v11 / 8v8, Positionsspiel, Ecken/Freistöße"
  },
  {
    id: "tmpl-fr",
    dayName: "Freitag",
    type: "training",
    focus: "Abschlusstraining & Spritzigkeit",
    intensity: "Low",
    notes: "Torschussformen, Reaktionsformen, Frische & Taktik-Abläufe"
  },
  {
    id: "tmpl-so",
    dayName: "Sonntag",
    type: "match",
    focus: "Punktspiel (Wettkampf)",
    intensity: "High",
    notes: "Matchday! Team-Besprechung, Einwärmen & volle Ausrichtung auf 3 Punkte."
  }
];

export function createTemplateDays(template?: WeeklyTrainingDay[]): WeeklyTrainingDay[] {
  const source = (template && template.length > 0) ? template : DEFAULT_WEEKLY_TEMPLATE;
  return source.map((day, idx) => ({
    ...day,
    id: `day-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 7)}`,
    sessionIds: day.sessionIds ? [...day.sessionIds] : []
  }));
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
        color: "bg-red-50 text-red-700 border-red-200 ring-red-500/30 text-red-600 bg-red-50/50 hover:bg-red-50"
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
  onEditSessionDirect
}: {
  onPlanSessionDirect?: (prefill: {
    title: string;
    date: string;
    team: string;
    notes: string;
    periodizationLink: {
      planId: string;
      weekId: string;
      dayId: string;
      weekNumber: number;
      dayName: string;
    };
  }) => void;
  onEditSessionDirect?: (sessionId: string) => void;
}) {
  const { user, profile, isSuperuser, isAdmin, isCheftrainer } = useAuth();

  const isIframe = typeof window !== 'undefined' && window.self !== window.top;
  const [teams, setTeams] = useState<Team[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);

  // Periodizarion State
  const [selectedTeam, setSelectedTeam] = useState<string>("all");
  const [plans, setPlans] = useState<PeriodizationPlan[]>([]);
  const [activePlan, setActivePlan] = useState<PeriodizationPlan | null>(null);
  
  // Accordion expanded weeks
  const [expandedWeeks, setExpandedWeeks] = useState<Record<string, boolean>>({});

  // Local Save & Edit state (no lag, no real-time keystroke network noise)
  const [isDirty, setIsDirty] = useState(false);
  const isDirtyRef = useRef(false);
  useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);
  const [savingPlan, setSavingPlan] = useState(false);

  // CRUD & Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newPlanTitle, setNewPlanTitle] = useState("");
  const [newPlanTeam, setNewPlanTeam] = useState("");
  const [newPlanStart, setNewPlanStart] = useState("2026-08-01");
  const [newPlanEnd, setNewPlanEnd] = useState("2026-10-24");
  const [newPlanWeeks, setNewPlanWeeks] = useState(12);
  const [newPlanDescription, setNewPlanDescription] = useState("");

  // Plan delete & reset confirmations
  const [isDeletePlanModalOpen, setIsDeletePlanModalOpen] = useState(false);
  const [planToDeleteId, setPlanToDeleteId] = useState<string | null>(null);
  const [isResetPresetsModalOpen, setIsResetPresetsModalOpen] = useState(false);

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

  // Standard Weekly Plan Template Settings Modal State
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [templateDays, setTemplateDays] = useState<WeeklyTrainingDay[]>([]);

  const handleOpenTemplateModal = () => {
    if (activePlan?.defaultWeeklyTemplate && activePlan.defaultWeeklyTemplate.length > 0) {
      setTemplateDays(JSON.parse(JSON.stringify(activePlan.defaultWeeklyTemplate)));
    } else {
      setTemplateDays(JSON.parse(JSON.stringify(DEFAULT_WEEKLY_TEMPLATE)));
    }
    setIsTemplateModalOpen(true);
  };

  const handleSaveTemplate = (applyToAllWeeks = false) => {
    if (!activePlan) return;

    let updatedPlan: PeriodizationPlan = {
      ...activePlan,
      defaultWeeklyTemplate: templateDays
    };

    if (applyToAllWeeks) {
      const updatedWeeks = activePlan.weeks.map(week => ({
        ...week,
        trainingDays: createTemplateDays(templateDays)
      }));
      updatedPlan.weeks = updatedWeeks;
    }

    setActivePlan(updatedPlan);
    setIsDirty(true);
    setIsTemplateModalOpen(false);
  };

  const handleApplyTemplateToAllWeeks = () => {
    if (!activePlan) return;
    const currentTemplate = activePlan.defaultWeeklyTemplate || DEFAULT_WEEKLY_TEMPLATE;
    if (window.confirm("Möchtest du das Standard-Wochenschema auf ALLE Wochen dieses Plans anwenden? Alle Tage in allen Wochen werden aktualisiert.")) {
      const updatedWeeks = activePlan.weeks.map(week => ({
        ...week,
        trainingDays: createTemplateDays(currentTemplate)
      }));
      setActivePlan({
        ...activePlan,
        weeks: updatedWeeks
      });
      setIsDirty(true);
    }
  };

  const handleAddWeek = () => {
    if (!activePlan) return;
    const newWeekNumber = activePlan.weeks.length + 1;
    const lastPhase = activePlan.phases[activePlan.phases.length - 1] || activePlan.phases[0];
    const currentTemplate = activePlan.defaultWeeklyTemplate || DEFAULT_WEEKLY_TEMPLATE;

    const newWeek: MesoWeek = {
      id: `week-${Date.now()}-${newWeekNumber}`,
      weekNumber: newWeekNumber,
      phaseId: lastPhase?.id || "ph1",
      tacticalFocus: "Taktischen Schwerpunkt eintragen...",
      technicalFocus: "Technischen Schwerpunkt eintragen...",
      physicalLoad: "Medium",
      notes: "",
      exerciseIds: [],
      sessionIds: [],
      trainingDays: createTemplateDays(currentTemplate)
    };

    setActivePlan({
      ...activePlan,
      weeks: [...activePlan.weeks, newWeek]
    });
    setIsDirty(true);
    setExpandedWeeks(prev => ({ ...prev, [newWeek.id]: true }));
  };

  const handleDirectPlanSession = (week: MesoWeek, day: WeeklyTrainingDay, calculatedOrManualDate: string) => {
    const phase = activePlan?.phases.find(p => p.id === week.phaseId);
    const phaseName = phase?.name || "Trainingsphase";

    const computedDate = calculatedOrManualDate || getCalculatedDateForDay(activePlan?.startDate || "", week.weekNumber, day.dayName) || new Date().toISOString().split("T")[0];
    const teamVal = activePlan?.team && activePlan.team !== "all" ? activePlan.team : "";

    const autoTitle = day.focus ? `${day.dayName}: ${day.focus}` : `Trainingseinheit (${day.dayName})`;

    let initialNotes = "";
    if (day.focus) {
      initialNotes += `🎯 Tagesfokus: ${day.focus}\n`;
    }
    if (day.notes) {
      initialNotes += `📋 Grobe Inhalte: ${day.notes}\n`;
    }
    initialNotes += `⚡ Belastungsstufe: ${day.intensity}\n🗓️ Phase: ${phaseName} | Woche ${week.weekNumber}`;

    if (onPlanSessionDirect) {
      onPlanSessionDirect({
        title: autoTitle,
        date: computedDate,
        team: teamVal,
        notes: initialNotes,
        periodizationLink: {
          planId: activePlan?.id || "",
          weekId: week.id,
          dayId: day.id,
          weekNumber: week.weekNumber,
          dayName: day.dayName
        }
      });
    }
  };


  // Share Plan Link States
  const [sharing, setSharing] = useState(false);
  const [sharedLink, setSharedLink] = useState<string | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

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
      alert("Fehler beim Erstellen des Teilungs-Links: " + err.message);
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
        if (!currentActive) {
          return loadedPlans.length > 0 ? loadedPlans[0] : null;
        }
        const matching = loadedPlans.find(p => p.id === currentActive.id);
        return matching || loadedPlans[0] || null;
      });
    });

    return () => {
      unsubTeams();
      unsubEx();
      unsubSessions();
      unsubPlans();
    };
  }, []);

  // Seeding effect removed as requested to keep periodization plans empty by default

  // Set active plan & expand its weeks
  const handleSelectPlan = (plan: PeriodizationPlan) => {
    if (isDirty) {
      if (!window.confirm("Du hast ungespeicherte Änderungen. Möchtest du diese wirklich verwerfen und den Plan wechseln?")) {
        return;
      }
    }
    setActivePlan(plan);
    setIsDirty(false);
    const initialExp: Record<string, boolean> = {};
    if (plan.weeks.length > 0) {
      initialExp[plan.weeks[0].id] = true; // Open first week by default
    }
    setExpandedWeeks(initialExp);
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

      generatedWeeks.push({
        id: `week-${Date.now()}-${i}`,
        weekNumber: i,
        phaseId: phaseId,
        tacticalFocus: i === 1 ? "Aufwärmtaktik: 2 gegen 2" : "Hier taktische Ziele eintragen...",
        technicalFocus: "Technisches Element eintragen...",
        physicalLoad: i % 3 === 0 ? "High" : "Medium",
        notes: "",
        exerciseIds: [],
        sessionIds: [],
        trainingDays: createTemplateDays(DEFAULT_WEEKLY_TEMPLATE)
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

  // Delete plan
  const handleDeletePlan = (planId: string) => {
    setPlanToDeleteId(planId);
    setIsDeletePlanModalOpen(true);
  };

  const confirmDeletePlan = async () => {
    if (!planToDeleteId) return;
    try {
      await deletePeriodizationPlan(planToDeleteId);
      if (activePlan?.id === planToDeleteId) {
        const updated = plans.filter(p => p.id !== planToDeleteId);
        setActivePlan(updated[0] || null);
      }
      setIsDeletePlanModalOpen(false);
      setPlanToDeleteId(null);
    } catch (err: any) {
      console.error("Error deleting plan:", err);
      alert("Fehler beim Löschen des Plans: " + (err.message || "Fehler beim Löschen"));
    }
  };

  // Reset to original presets
  const handleResetPresets = () => {
    setIsResetPresetsModalOpen(true);
  };

  const confirmResetPresets = async () => {
    try {
      // Clear all current plans
      for (const p of plans) {
        await deletePeriodizationPlan(p.id);
      }
      // Save the brand new presets clean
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
      console.error("Error resetting periodization plans:", e);
    }
  };

  // Update a single week fields (Local only, marks as dirty)
  const handleUpdateWeek = (weekId: string, updates: Partial<MesoWeek>) => {
    if (!activePlan) return;

    const updatedWeeks = activePlan.weeks.map(w => {
      if (w.id === weekId) {
        return { ...w, ...updates };
      }
      return w;
    });

    const updatedPlan = { ...activePlan, weeks: updatedWeeks };
    setActivePlan(updatedPlan);
    setIsDirty(true);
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
      updatedWeeks.push({
        id: `week-${Date.now()}-${w}`,
        weekNumber: w,
        phaseId: newPhase.id,
        tacticalFocus: `${newPhase.tacticalTheme} (Fokus W${w})`,
        technicalFocus: "Technischen Schwerpunkt eintragen...",
        physicalLoad: "Medium",
        notes: "",
        exerciseIds: [],
        sessionIds: [],
        trainingDays: createTemplateDays(currentTemplate)
      });
    }

    const finalWeeks = updatedWeeks.map(w => {
      const matchedPhase = updatedPhases.find(ph => w.weekNumber >= ph.startWeek && w.weekNumber <= ph.endWeek);
      return {
        ...w,
        phaseId: matchedPhase ? matchedPhase.id : w.phaseId
      };
    });

    const calculatedEndDate = getCalculatedDateForDay(activePlan.startDate, finalWeeks.length, "Sonntag") || activePlan.endDate;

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
      alert("Ein Periodisierungsplan muss mindestens eine Makrozyklus-Phase enthalten.");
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
      updatedWeeks.push({
        id: `week-${Date.now()}-${w}`,
        weekNumber: w,
        phaseId: matchedPhase ? matchedPhase.id : (updatedPhases[0]?.id || "ph1"),
        tacticalFocus: "Taktischen Schwerpunkt eintragen...",
        technicalFocus: "Technischen Schwerpunkt eintragen...",
        physicalLoad: "Medium",
        notes: "",
        exerciseIds: [],
        sessionIds: [],
        trainingDays: createTemplateDays(currentTemplate)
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
      alert("Fehler beim Speichern des Plans: " + err.message);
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

  // Toggle single week accordion
  const toggleWeekExpand = (id: string) => {
    setExpandedWeeks(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // Expand or Collapse All weeks
  const expandAllWeeks = () => {
    if (!activePlan) return;
    const next: Record<string, boolean> = {};
    activePlan.weeks.forEach(w => {
      next[w.id] = true;
    });
    setExpandedWeeks(next);
  };

  const collapseAllWeeks = () => {
    setExpandedWeeks({});
  };

  // Filter plans based on user visibility rights and team selection
  const visiblePlansForUser = plans.filter(p => {
    // Superusers, Admins, Cheftrainer or users with 'canSeeAllPeriodizations' can see all plans
    if (isSuperuser || isAdmin || isCheftrainer || profile?.canSeeAllPeriodizations) {
      return true;
    }
    // Creator can see their own plan or plans without createdBy
    if (!p.createdBy || p.createdBy === user?.uid) {
      return true;
    }
    // Match allowed creators
    const allowedCreators = profile?.visiblePeriodizationCreators || profile?.visibleTrainers || [];
    if (allowedCreators.includes(p.createdBy)) {
      return true;
    }
    // Match allowed teams
    const allowedTeams = profile?.visiblePeriodizationTeams || [];
    if (allowedTeams.includes(p.team)) {
      return true;
    }

    return false;
  });

  const filteredPlans = visiblePlansForUser.filter(p => {
    if (selectedTeam === "all") return true;
    return p.team === selectedTeam;
  });

  // Unique Teams from the team registrations + existing plans
  const planTeams = Array.from(new Set([
    ...teams.map(t => t.name),
    ...plans.map(p => p.team)
  ])).filter(Boolean) as string[];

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

  // Print support with robust iframe and sandbox handling
  const handlePrint = () => {
    try {
      window.focus();
      window.print();
    } catch (e) {
      console.error("Print failed:", e);
      alert(
        "Druckvorgang konnte nicht direkt im Vorschaufenster gestartet werden.\n\n" +
        "Bitte klicke oben rechts auf den Button 'In neuem Tab öffnen', um die Anwendung zu maximieren. Dort kannst du den Periodisierungsplan perfekt drucken oder als PDF abspeichern!"
      );
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300 print:bg-white print:p-0">
      
      {/* Print-Only Title block */}
      <div className="hidden print:block text-center border-b pb-4 mb-6">
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Periodisierungsplan: {activePlan?.title}</h1>
        <p className="text-sm font-semibold text-slate-500 mt-1">Mannschaft: {activePlan?.team} | Zeitraum: {activePlan?.startDate} bis {activePlan?.endDate}</p>
        <p className="text-xs text-slate-400 mt-2 max-w-xl mx-auto">{activePlan?.description}</p>
      </div>

      {/* Top Controls Box (Sticky non-print header) */}
      <div className="print:hidden bg-white/80 backdrop-blur-md sticky top-16 md:top-0 z-40 p-4 rounded-3xl border border-slate-100 shadow-md shadow-emerald-50/20 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-100 p-1.5 rounded-2xl">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider pl-2">Team:</span>
            <select
              value={selectedTeam}
              onChange={(e) => setSelectedTeam(e.target.value)}
              className="bg-white border border-slate-200 text-xs font-semibold rounded-xl px-2.5 py-1.5 shadow-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all cursor-pointer"
            >
              <option value="all">Alle Mannschaften</option>
              {planTeams.map((teamName) => (
                <option key={teamName} value={teamName}>
                  {teamName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 bg-slate-50 border border-slate-100 p-1.5 rounded-2xl">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider pl-2">Plan:</span>
            <select
              value={activePlan?.id || ""}
              onChange={(e) => {
                const matched = plans.find(p => p.id === e.target.value);
                if (matched) handleSelectPlan(matched);
              }}
              className="bg-white border border-slate-200 text-xs font-semibold rounded-xl px-2.5 py-1.5 shadow-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all cursor-pointer truncate max-w-[200px]"
            >
              {filteredPlans.length === 0 ? (
                <option value="">Keine Pläne gefunden</option>
              ) : (
                filteredPlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.team}] {p.title}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <Button
            onClick={() => setIsCreateModalOpen(true)}
            size="sm"
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl gap-1.5 shadow-sm shadow-emerald-50/10 cursor-pointer h-9 px-3 text-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            Neuer Plan
          </Button>

          <Button
            onClick={handleResetPresets}
            variant="ghost"
            size="sm"
            className="text-slate-400 hover:text-red-500 hover:bg-red-50 font-bold rounded-xl gap-1 h-9 px-2.5 text-xs cursor-pointer"
            title="Zurücksetzen auf Standard-Vorlagen"
          >
            <RefreshCw className="w-3.5 h-3.5 animate-hover-spin" />
            Reset
          </Button>
        </div>
      </div>

      {/* Sync Status Banner */}
      <div className="print:hidden bg-gradient-to-r from-emerald-50 to-teal-100/50 border border-emerald-100 rounded-3xl p-4 flex items-start gap-4 shadow-sm shadow-emerald-50/10">
        <div className="bg-emerald-100 p-2 rounded-2xl shrink-0 text-emerald-700">
          <Sparkles className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 className="font-extrabold text-slate-800 text-sm tracking-tight flex items-center gap-2">
            Technisch-Taktischer Periodisierungs-Planer
            <Badge className="bg-emerald-600 hover:bg-emerald-600 font-extrabold uppercase text-[9px] px-1.5 tracking-wider text-white">Manueller Export</Badge>
          </h3>
          <p className="text-xs text-slate-500 font-medium leading-relaxed">
            Passe deine Wochen- und Phasenplanung ruckelfrei und flüssig an. Deine Änderungen werden lokal zwischengespeichert und fließen erst beim Klick auf den schwebenden <strong>Speichern</strong>-Button in die Online-Datenbank.
          </p>
        </div>
      </div>

      {isIframe && (
        <div className="print:hidden bg-amber-50/40 border border-amber-250 p-4 rounded-3xl flex items-start gap-4">
          <div className="bg-amber-100 p-2 rounded-2xl shrink-0 text-amber-800">
            <Printer className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="font-extrabold text-slate-850 text-sm tracking-tight">
              Druckfunktion im Vorschaufenster eingeschränkt
            </h3>
            <p className="text-xs text-slate-500 font-semibold leading-relaxed">
              Da die Anwendung im Vorschaufenster (Vorschau-Frame) geladen ist, blockieren die meisten Browser (z.B. Chrome) den direkten Zugriff auf den Drucker.
              Klicke bitte ganz oben rechts im Editor auf das Symbol <strong>"In neuem Tab öffnen"</strong> (Viereck mit Pfeil-Icon). Dort funktioniert die Druck- und PDF-Export-Funktion des Periodisierungsspiel-Planers einwandfrei!
            </p>
          </div>
        </div>
      )}

      {activePlan ? (
        <div className="space-y-8">
          
          {/* Active Plan Metadata Card (Description & Actions) */}
          <div className="bg-white rounded-3xl border border-slate-150/80 p-6 flex flex-col md:flex-row justify-between gap-6 print:hidden">
            <div className="space-y-2 max-w-xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge variant="outline" className="bg-emerald-50 border-emerald-200 text-emerald-700 font-bold uppercase text-[9px] px-2 py-0.5 tracking-widest">{activePlan.team}</Badge>
                <div className="flex items-center gap-1.5 text-xs text-slate-400 font-bold font-mono">
                  <Calendar className="w-3.5 h-3.5" />
                  {activePlan.startDate} bis {activePlan.endDate}
                </div>
              </div>
              <h2 className="text-2xl font-black text-slate-900 tracking-tight leading-tight">{activePlan.title}</h2>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">{activePlan.description || "Keine übergeordnete Beschreibung definiert."}</p>
            </div>
            
            <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 self-stretch border-t md:border-t-0 pt-4 md:pt-0 border-slate-100">
              <span className="text-[10px] text-slate-400 font-bold font-mono italic md:hidden">Hier verwaltest du diesen Plan.</span>
              
              <Button
                onClick={handleOpenTemplateModal}
                variant="outline"
                className="border-emerald-200 bg-emerald-50/60 hover:bg-emerald-100/80 text-emerald-800 font-extrabold rounded-xl gap-1.5 cursor-pointer text-xs h-9 px-3.5 shadow-sm transition-all"
                title="Universelle Wochenstruktur & Standard-Ablauf anpassen"
              >
                <Clock className="w-4 h-4 text-emerald-600" />
                Standard-Wochenplan
              </Button>

              <Button
                onClick={handleSharePlan}
                disabled={sharing}
                className="bg-purple-600 hover:bg-purple-700 text-white font-extrabold rounded-xl gap-1.5 cursor-pointer text-xs h-9 px-4 shadow-sm"
              >
                <Link2 className="w-4 h-4" />
                {sharing ? "Generiere Link..." : "Plan per Link teilen"}
              </Button>

              <Button
                onClick={() => handleDeletePlan(activePlan.id)}
                variant="ghost"
                className="text-red-500 hover:bg-red-50 hover:text-red-400 font-bold rounded-xl gap-1.5 cursor-pointer text-xs h-9 px-3"
              >
                <Trash2 className="w-4 h-4" />
                Plan löschen
              </Button>
            </div>
          </div>

          {/* Graphical Timeline and Bento stats block */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Macrocycle Horizontal visual track */}
            <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-150/80 p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Layers className="text-emerald-500 w-5 h-5 shrink-0" />
                  <h3 className="font-extrabold text-slate-900 text-base tracking-tight">Makrozyklus-Phasen</h3>
                  <Badge variant="outline" className="text-[10px] font-bold text-slate-500 bg-slate-50 border-slate-200">
                    {activePlan.phases.length} Phasen • W1-W{activePlan.weeks.length}
                  </Badge>
                </div>
                <Button
                  type="button"
                  onClick={handleOpenAddPhaseModal}
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs h-8 px-3 rounded-xl gap-1.5 shadow-2xs cursor-pointer print:hidden"
                >
                  <Plus className="w-3.5 h-3.5" />
                  + Phase / Makrozyklus
                </Button>
              </div>

              {/* Progress bars showing weeks divisions of stages */}
              <div className="space-y-1.5">
                <div className="h-6 w-full rounded-2xl bg-slate-50 border border-slate-100 p-0.5 flex relative overflow-hidden ring-1 ring-slate-100/50">
                  {activePlan.phases.map((phase) => {
                    const totalWeeks = activePlan.weeks.length || 1;
                    const phaseWeeks = phase.endWeek - phase.startWeek + 1;
                    const widthPercent = (phaseWeeks / totalWeeks) * 100;
                    
                    // Simple styling extraction
                    const isBlue = phase.color.includes("blue");
                    const isRed = phase.color.includes("red");
                    const isPurple = phase.color.includes("purple");
                    const isAmber = phase.color.includes("amber");
                    const isOrange = phase.color.includes("orange");

                    let colorTheme = "bg-emerald-500/10 hover:bg-emerald-500/20";
                    if (isBlue) colorTheme = "bg-blue-500/10 hover:bg-blue-500/20";
                    if (isRed) colorTheme = "bg-rose-500/10 hover:bg-rose-500/20";
                    if (isPurple) colorTheme = "bg-purple-500/10 hover:bg-purple-500/20";
                    if (isAmber) colorTheme = "bg-amber-500/10 hover:bg-amber-500/20";
                    if (isOrange) colorTheme = "bg-orange-500/10 hover:bg-orange-500/20";

                    return (
                      <div
                        key={phase.id}
                        className={`h-full text-[9px] font-extrabold tracking-wider transition-all duration-300 relative group cursor-pointer border-r border-dashed border-slate-200/50 last:border-r-0 ${colorTheme}`}
                        style={{ width: `${widthPercent}%` }}
                        onClick={() => {
                          setEditingPhase(phase);
                          setIsPhaseModalOpen(true);
                        }}
                        title={`${phase.name}: Woche ${phase.startWeek}-${phase.endWeek} (Klicken zum Bearbeiten)`}
                      >
                        <div className="absolute inset-0 flex items-center justify-center px-1 truncate font-sans text-slate-700">
                          W{phase.startWeek}-{phase.endWeek}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Subtitle list of phases */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2">
                  {activePlan.phases.map((phase, idx) => (
                    <div
                      key={phase.id}
                      className="bg-slate-50/70 hover:bg-slate-50 hover:border-slate-300 rounded-2xl p-3 border border-slate-150 transition-all text-left space-y-2 flex flex-col justify-between relative group"
                    >
                      <div
                        className="cursor-pointer space-y-1"
                        onClick={() => {
                          setEditingPhase(phase);
                          setIsPhaseModalOpen(true);
                        }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-3 h-3 rounded-full shrink-0 ${
                              phase.color.includes("blue") ? "bg-blue-500" :
                              phase.color.includes("red") ? "bg-rose-500" :
                              phase.color.includes("purple") ? "bg-purple-500" :
                              phase.color.includes("amber") ? "bg-amber-500" :
                              phase.color.includes("orange") ? "bg-orange-500" : "bg-emerald-500"
                            }`} />
                            <h4 className="text-xs font-black text-slate-800 truncate" title={phase.name}>{phase.name}</h4>
                          </div>
                          <Badge variant="secondary" className="text-[9px] font-extrabold bg-white border border-slate-200 text-slate-700 shrink-0 px-1.5 py-0.2">
                            W{phase.startWeek}–W{phase.endWeek}
                          </Badge>
                        </div>
                        <p className="text-[10px] text-emerald-700 font-bold leading-normal truncate">{phase.tacticalTheme}</p>
                        <p className="text-[9px] text-slate-400 font-medium leading-relaxed truncate">{phase.goals || "Keine Teilziele definiert."}</p>
                      </div>

                      {/* Quick Action Toolbar on Phase Card */}
                      <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/60 text-[10px] print:hidden">
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMovePhase(phase.id, 'up');
                            }}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition-all"
                            title="Phase nach links/früher verschieben"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === activePlan.phases.length - 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMovePhase(phase.id, 'down');
                            }}
                            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer transition-all"
                            title="Phase nach rechts/später verschieben"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingPhase(phase);
                              setIsPhaseModalOpen(true);
                            }}
                            className="p-1 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer transition-all flex items-center gap-0.5 font-bold text-[10px]"
                            title="Phase bearbeiten"
                          >
                            <Pencil className="w-3 h-3" />
                            <span className="hidden sm:inline">Bearbeiten</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPhaseToDelete(phase);
                              setIsDeletePhaseConfirmOpen(true);
                            }}
                            className="p-1 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer transition-all"
                            title="Phase löschen"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Bento Analytics: Load Curve and Theme Share */}
            <div className="bg-white rounded-3xl border border-slate-150/80 p-6 space-y-5">
              <div className="flex items-center gap-2">
                <BarChart2 className="text-emerald-500 w-5 h-5 shrink-0" />
                <h3 className="font-extrabold text-slate-900 text-base tracking-tight">Periodisierungs-Intensität</h3>
              </div>

              {/* Physical load wave chart customized cleanly */}
              <div className="space-y-3">
                <div className="h-20 w-full flex items-end justify-between gap-1 border-b border-dashed border-slate-100 pb-2">
                  {activePlan.weeks.map((w, idx) => {
                    let height = "h-1/3 bg-emerald-400";
                    if (w.physicalLoad === "Medium") height = "h-2/3 bg-amber-500";
                    else if (w.physicalLoad === "High") height = "h-full bg-rose-500";

                    return (
                      <div
                        key={w.id}
                        className={`flex-1 rounded-t-md relative group transition-all duration-300 ${height} max-w-[15px]`}
                        title={`Woche ${w.weekNumber}: Intensität ${w.physicalLoad}`}
                      >
                        {/* Tooltip */}
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block transition-all z-50">
                          <div className="bg-slate-900 text-[9px] text-white px-2 py-1 rounded shadow-lg whitespace-nowrap min-w-[100px] text-center font-bold">
                            W{w.weekNumber}: {w.physicalLoad}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-[9px] font-bold text-slate-400 uppercase tracking-widest pl-1 pr-1">
                  <span>Woche 1</span>
                  <span>Belastungsamplitude (Superkompensation)</span>
                  <span>Woche {activePlan.weeks.length}</span>
                </div>
              </div>

              {/* Theme Breakdown tags */}
              <div className="space-y-1.5 border-t border-slate-100 pt-3">
                <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wide block">Taktische Schwerpunkte Verteilung:</span>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {Object.entries(analytics.themes).map(([themeGroup, count]) => (
                    <Badge key={themeGroup} variant="secondary" className="bg-slate-50 border border-slate-150 text-[10px] font-semibold text-slate-600 px-2 py-0.5">
                      {themeGroup}: <span className="font-extrabold text-emerald-600 ml-1">{count} W</span>
                    </Badge>
                  ))}
                  {Object.keys(analytics.themes).length === 0 && (
                    <span className="text-[10px] text-slate-400 italic">Noch keine Analysedaten vorhanden.</span>
                  )}
                </div>
              </div>

            </div>
          </div>

          {/* Mesocycle Detailed Week Accordion Grid */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50 p-4 rounded-3xl border border-slate-100 shadow-sm">
              <div className="flex items-center gap-2">
                <Calendar className="text-emerald-500 w-5.5 h-5.5 shrink-0" />
                <h3 className="font-extrabold text-slate-900 text-lg tracking-tight">Mesozyklus: Wochen-Detailplanung</h3>
              </div>
              <div className="flex flex-wrap items-center gap-2 print:hidden shrink-0">
                <Button 
                  onClick={handleApplyTemplateToAllWeeks} 
                  variant="outline" 
                  size="sm" 
                  className="bg-emerald-50/80 border-emerald-200 text-emerald-800 hover:bg-emerald-100 font-extrabold rounded-xl h-8 px-3 text-[11px] gap-1 cursor-pointer"
                  title="Wendet das Standard-Wochenschema auf alle Wochen an"
                >
                  <RefreshCw className="w-3 h-3 text-emerald-600" />
                  Schema anwenden
                </Button>
                <Button 
                  onClick={expandAllWeeks} 
                  variant="outline" 
                  size="sm" 
                  className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 font-bold rounded-xl h-8 px-3 text-[11px] cursor-pointer"
                >
                  Alle ausklappen
                </Button>
                <Button 
                  onClick={collapseAllWeeks} 
                  variant="outline" 
                  size="sm" 
                  className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 font-bold rounded-xl h-8 px-3 text-[11px] cursor-pointer"
                >
                  Alle einklappen
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              {activePlan.weeks.map((week) => {
                const isExpanded = !!expandedWeeks[week.id];
                const matchedPhase = activePlan.phases.find(p => week.weekNumber >= p.startWeek && week.weekNumber <= p.endWeek);
                
                // Styling load
                let badgeColor = "bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-50";
                if (week.physicalLoad === "Medium") badgeColor = "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-50";
                else if (week.physicalLoad === "High") badgeColor = "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-50";

                return (
                  <Card
                    key={week.id}
                    id={`week-card-${week.weekNumber}`}
                    className={`rounded-2xl border transition-all duration-300 print:break-inside-avoid print:border-slate-200 ${
                      isExpanded 
                        ? "border-emerald-200/80 shadow-md shadow-emerald-50/10 focus-within:ring-1 focus-within:ring-emerald-400" 
                        : "border-slate-150 hover:border-slate-300 shadow-sm"
                    }`}
                  >
                    
                    {/* Header bar (Toggle interaction) */}
                    <div
                      onClick={() => toggleWeekExpand(week.id)}
                      className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer select-none bg-slate-50/30 hover:bg-slate-50/80 rounded-t-2xl transition-all"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-sm shadow-emerald-100">
                          W{week.weekNumber}
                        </div>
                        <div className="min-w-0 text-left">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-black text-slate-800 text-sm tracking-tight truncate max-w-[320px]">
                              {week.tacticalFocus || "Schwerpunkt eintragen..."}
                            </span>
                            {matchedPhase && (
                              <Badge variant="outline" className={`text-[8px] font-bold uppercase tracking-wider py-0 px-1 px-1.5 opacity-80 ${
                                matchedPhase.color.includes("blue") ? "bg-blue-50/60 text-blue-600 border-blue-150" :
                                matchedPhase.color.includes("red") ? "bg-rose-50/60 text-rose-600 border-rose-150" :
                                matchedPhase.color.includes("purple") ? "bg-purple-50/60 text-purple-600 border-purple-150" :
                                matchedPhase.color.includes("amber") ? "bg-amber-50/60 text-amber-600 border-amber-150" : "bg-emerald-50/60 text-emerald-600 border-emerald-150"
                              }`}>
                                {matchedPhase.name.split(":")[0]}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 font-medium truncate mt-0.5">
                            Technisch: <span className="text-slate-500 font-semibold">{week.technicalFocus || "Kein Fokus"}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3.5 ml-14 md:ml-0 self-end md:self-auto">
                        <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                          <select
                            value={week.physicalLoad}
                            onChange={(e) => handleUpdateWeek(week.id, { physicalLoad: e.target.value as any })}
                            className="bg-white border border-slate-200 text-[10px] font-bold rounded-xl px-2 py-1 shadow-sm text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all cursor-pointer h-7 print:hidden"
                          >
                            <option value="Low">Low / Reg.</option>
                            <option value="Medium">Medium Load</option>
                            <option value="High">High Intensity</option>
                          </select>
                          <Badge variant="outline" className={`text-[9px] uppercase font-bold py-0.5 px-2 ${badgeColor}`}>
                            {week.physicalLoad}
                          </Badge>
                        </div>
                        
                        <div className="text-slate-400 print:hidden shrink-0">
                          {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                        </div>
                      </div>
                    </div>

                    {/* Detailed Content Pane - rendered always but display-controlled so all weeks show up on print */}
                    <div className={isExpanded ? "block" : "hidden print:block"}>
                      <CardContent className="p-5 border-t border-slate-100 space-y-5 bg-white text-left">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                          
                          {/* Inputs controls details */}
                          <div className="space-y-4">
                            <div className="space-y-1.5">
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Taktischer Schwerpunkt (Hauptziel)</label>
                              <Input
                                value={week.tacticalFocus}
                                onChange={(e) => handleUpdateWeek(week.id, { tacticalFocus: e.target.value })}
                                placeholder="z.B. Gegenpressing nach Ballverlust im Dritten Sektor"
                                className="h-9 text-xs rounded-xl font-medium print:hidden"
                              />
                              <div className="hidden print:block text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-150 p-2.5 rounded-xl min-h-[36px]">
                                {week.tacticalFocus || "Kein Taktischer Schwerpunkt hinterlegt"}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Technischer Schwerpunkt</label>
                              <Input
                                value={week.technicalFocus}
                                onChange={(e) => handleUpdateWeek(week.id, { technicalFocus: e.target.value })}
                                placeholder="z.B. Vororientierung & richtiger Passdruck"
                                className="h-9 text-xs rounded-xl font-medium print:hidden"
                              />
                              <div className="hidden print:block text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-150 p-2.5 rounded-xl min-h-[36px]">
                                {week.technicalFocus || "Kein Technischer Schwerpunkt hinterlegt"}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Periodisierungs-Notizen & Trainingstipps</label>
                              <Textarea
                                value={week.notes}
                                onChange={(e) => handleUpdateWeek(week.id, { notes: e.target.value })}
                                placeholder="Was ist bei der Methodik dieser Woche besonders zu beachten (z.B. Feldgröße anpassen, Coaching-Points definieren)?"
                                className="min-h-[80px] text-xs rounded-xl p-3 leading-relaxed print:hidden"
                              />
                              <div className="hidden print:block text-xs text-slate-700 bg-slate-50 border border-slate-150 p-3 rounded-xl min-h-[80px] leading-relaxed whitespace-pre-wrap">
                                {week.notes || "Keine Notizen oder Tipps vorhanden."}
                              </div>
                            </div>
                          </div>

                          {/* Connections / Interlinked content block */}
                          <div className="space-y-4 bg-slate-50/50 rounded-2xl p-4 border border-dashed border-slate-150">
                            
                            {/* Linked exercises */}
                            <div className="space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                                  <Sliders className="w-3.5 h-3.5 text-emerald-500" />
                                  Verknüpfte Übungen ({week.exerciseIds?.length || 0})
                                </span>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  onClick={() => {
                                    setLinkingWeekId(week.id);
                                    setIsExerciseLinkOpen(true);
                                  }}
                                  className="text-[10px] text-emerald-600 font-extrabold hover:underline p-0 h-auto flex items-center gap-1 cursor-pointer print:hidden"
                                >
                                  <Plus className="w-3 h-3 text-emerald-500" /> Verknüpfen
                                </Button>
                              </div>

                              <div className="space-y-1.5">
                                {week.exerciseIds && week.exerciseIds.length > 0 ? (
                                  week.exerciseIds.map(exId => {
                                    const ex = exercises.find(e => e.id === exId);
                                    if (!ex) return null;
                                    return (
                                      <div key={exId} className="bg-white px-3 py-2 rounded-xl border border-slate-150 flex items-center justify-between gap-2 shadow-sm">
                                        <div className="min-w-0 flex items-center gap-2">
                                          <div className="w-5 h-5 rounded-md bg-emerald-100 flex items-center justify-center shrink-0">
                                            <Sliders className="w-3 h-3 text-emerald-600" />
                                          </div>
                                          <span className="text-xs font-bold text-slate-700 truncate">{ex.name}</span>
                                          <span className="text-[10px] text-emerald-600 font-semibold truncate bg-emerald-50 px-1.5 py-0.5 rounded-full">{ex.type}</span>
                                        </div>
                                        <button
                                          onClick={() => {
                                            const updated = week.exerciseIds.filter(id => id !== exId);
                                            handleUpdateWeek(week.id, { exerciseIds: updated });
                                          }}
                                          className="text-slate-400 hover:text-red-500 p-1 rounded-lg transition-all cursor-pointer print:hidden"
                                          title="Verknüpfung entfernen"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    );
                                  })
                                ) : (
                                  <div className="text-center py-4 bg-white rounded-xl border border-dashed border-slate-150 text-[11px] text-slate-400 italic">
                                    Noch keine Übungen aus deiner Sammlung verknüpft.
                                  </div>
                                )}
                              </div>
                            </div>



                          </div>

                        </div>

                        {/* Trainingstage-Grobplanung (Tages-Schwerpunkte) */}
                        <div className="pt-6 border-t border-slate-100 space-y-4">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50/60 p-3.5 rounded-2xl border border-slate-150">
                            <div>
                              <h4 className="text-xs font-black text-slate-950 flex items-center gap-1.5 uppercase tracking-wide">
                                <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
                                Trainingstage & Tages-Schwerpunkte vorplanen
                              </h4>
                              <p className="text-[10px] text-slate-500 font-medium mt-0.5">
                                Setze die Meilensteine dieser Woche. Generiere typische Abläufe oder erstelle freie Tage und Einheiten.
                              </p>
                            </div>
                            
                            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto print:hidden">
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                  const standardDays: WeeklyTrainingDay[] = [
                                    { id: `day-${Date.now()}-1`, dayName: "Dienstag", type: "training", focus: "Technik & Taktik (Wochen-Einführung)", intensity: "Medium", notes: "Grundformen, Rondo 4v4+3, erste taktische Abläufe" },
                                    { id: `day-${Date.now()}-2`, dayName: "Donnerstag", type: "training", focus: "Hauptbelastung (Spielverhalten)", intensity: "High", notes: "Große Spielformen 11v11 / 8v8, maximale Intensität" },
                                    { id: `day-${Date.now()}-3`, dayName: "Freitag", type: "training", focus: "Abschlusstraining (Spielfluss)", intensity: "Low", notes: "Standardsituationen einstudieren, Spritzigkeit" },
                                    { id: `day-${Date.now()}-4`, dayName: "Sonntag", type: "match", focus: "Punktspiel (Wettkampf)", intensity: "High", notes: "Spieltaktik umsetzen! Anpfiff & Teamgeist" }
                                  ];
                                  handleUpdateWeek(week.id, { trainingDays: standardDays });
                                }}
                                className="text-[10px] font-black border-slate-200 text-slate-705 hover:bg-slate-100 bg-white rounded-xl h-8 px-2.5 cursor-pointer flex items-center gap-1.5 transition-all shadow-sm"
                                title="Erstellt die 4 typischen Einheiten (Dienstag, Donnerstag, Freitag, Sonntag)"
                              >
                                <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0 animate-pulse" /> Standard-Woche laden
                              </Button>

                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                  const newDay: WeeklyTrainingDay = {
                                    id: `day-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                                    dayName: "Dienstag",
                                    type: "training",
                                    focus: "",
                                    intensity: "Medium",
                                    notes: ""
                                  };
                                  const currentDays = week.trainingDays || [];
                                  handleUpdateWeek(week.id, { trainingDays: [...currentDays, newDay] });
                                }}
                                className="text-[10px] font-black border-slate-200 text-slate-705 hover:bg-slate-100 bg-white rounded-xl h-8 px-2.5 cursor-pointer flex items-center gap-1.5 transition-all shadow-sm"
                              >
                                <Plus className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> Tag hinzufügen
                              </Button>
                            </div>
                          </div>

                          {/* Days Grid */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            {week.trainingDays && week.trainingDays.length > 0 ? (
                              week.trainingDays.map((day) => {
                                const calculatedOrManualDate = day.date || getCalculatedDateForDay(activePlan?.startDate || "", week.weekNumber, day.dayName);

                                // Auto-matched sessions based on date and activePlan team
                                const autoMatchedSessions = sessions.filter(session => {
                                  if (!calculatedOrManualDate) return false;
                                  const matchesDate = session.date === calculatedOrManualDate;
                                  const matchesTeam = !activePlan?.team || activePlan.team === "all" || (session.team && session.team === activePlan.team);
                                  return matchesDate && matchesTeam;
                                });

                                // Manually linked sessions
                                const manualSessions = sessions.filter(session => {
                                  return day.sessionIds?.includes(session.id);
                                });

                                const allDaySessions = [
                                  ...autoMatchedSessions,
                                  ...manualSessions.filter(ms => !autoMatchedSessions.some(as => as.id === ms.id))
                                ];

                                let intensityColor = "bg-emerald-50 text-emerald-700 border-emerald-150 hover:bg-emerald-50";
                                if (day.intensity === "Medium") intensityColor = "bg-amber-50 text-amber-700 border-amber-150 hover:bg-amber-50";
                                else if (day.intensity === "High") intensityColor = "bg-rose-50 text-rose-700 border-rose-150 hover:bg-rose-50";
                                else if (day.intensity === "Recovery") intensityColor = "bg-blue-50 text-blue-700 border-blue-150 hover:bg-blue-50";

                                let typeLabel = "Training";
                                let typeColor = "bg-slate-100 text-slate-700 border-slate-200";
                                if (day.type === "match") { typeLabel = "Spieltag"; typeColor = "bg-rose-100 text-rose-800 border-rose-200 font-bold"; }
                                else if (day.type === "rest") { typeLabel = "Spielfrei"; typeColor = "bg-slate-50 text-slate-400 border-slate-150"; }
                                else if (day.type === "other") { typeLabel = "Sonstiges"; typeColor = "bg-amber-100 text-amber-800 border-amber-200"; }

                                return (
                                  <div 
                                    key={day.id} 
                                    className="bg-slate-50/20 rounded-2xl p-4 border border-slate-150 flex flex-col justify-between space-y-3.5 relative group transition-all duration-300 hover:border-slate-300 hover:shadow-sm min-h-[380px]"
                                  >
                                    {/* Day Name Info & Delete */}
                                    <div className="flex items-center justify-between gap-1.5">
                                      <input
                                        type="text"
                                        value={day.dayName}
                                        onChange={(e) => {
                                          const updated = (week.trainingDays || []).map(d => d.id === day.id ? { ...d, dayName: e.target.value } : d);
                                          handleUpdateWeek(week.id, { trainingDays: updated });
                                        }}
                                        className="font-black text-xs bg-transparent border-b border-transparent hover:border-slate-200 focus:border-slate-400 focus:ring-0 focus:outline-none px-0 py-0.5 text-slate-800 w-28 shrink-0 transition-all font-sans"
                                        placeholder="Tag (z.B. Dienstag)"
                                      />
                                      
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const updated = (week.trainingDays || []).filter(d => d.id !== day.id);
                                          handleUpdateWeek(week.id, { trainingDays: updated });
                                        }}
                                        className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg transition-all opacity-0 group-hover:opacity-100 focus:opacity-100 cursor-pointer print:hidden hover:bg-rose-50"
                                        title="Tag löschen"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>

                                    {/* Mobile/UI options select row */}
                                    <div className="flex flex-wrap items-center gap-1.5 print:hidden">
                                      <select
                                        value={day.type}
                                        onChange={(e) => {
                                          const updated = (week.trainingDays || []).map(d => d.id === day.id ? { ...d, type: e.target.value as any } : d);
                                          handleUpdateWeek(week.id, { trainingDays: updated });
                                        }}
                                        className="bg-white border border-slate-200 text-[10px] font-bold rounded-lg px-2 py-1 text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer shadow-none"
                                      >
                                        <option value="training">⚽ Training</option>
                                        <option value="match">🏆 Spieltag</option>
                                        <option value="rest">💤 Spielfrei</option>
                                        <option value="other">📋 Sonstiges</option>
                                      </select>

                                      <select
                                        value={day.intensity}
                                        onChange={(e) => {
                                          const updated = (week.trainingDays || []).map(d => d.id === day.id ? { ...d, intensity: e.target.value as any } : d);
                                          handleUpdateWeek(week.id, { trainingDays: updated });
                                        }}
                                        className="bg-white border border-slate-200 text-[10px] font-bold rounded-lg px-2 py-1 text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer shadow-none"
                                      >
                                        <option value="Low">Low / Reg.</option>
                                        <option value="Medium">Medium</option>
                                        <option value="High">High</option>
                                        <option value="Recovery">Erholung</option>
                                      </select>
                                    </div>

                                    {/* Static visual badges */}
                                    <div className="flex items-center gap-1.5">
                                      <Badge variant="outline" className={`text-[8px] font-bold uppercase py-0.5 px-1.5 opacity-90 rounded-md ${typeColor}`}>
                                        {typeLabel}
                                      </Badge>
                                      <Badge variant="outline" className={`text-[8px] font-bold uppercase py-0.5 px-1.5 opacity-90 rounded-md border-transparent ${intensityColor}`}>
                                        {day.intensity}
                                      </Badge>
                                    </div>

                                    {/* Datum field */}
                                    <div className="space-y-1">
                                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">Datum & Zuordnung</span>
                                      <input
                                        type="date"
                                        value={calculatedOrManualDate}
                                        onChange={(e) => {
                                          const updated = (week.trainingDays || []).map(d => d.id === day.id ? { ...d, date: e.target.value } : d);
                                          handleUpdateWeek(week.id, { trainingDays: updated });
                                        }}
                                        className="w-full text-xs rounded-xl font-medium px-2 py-1 border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500 print:hidden h-8"
                                      />
                                      <div className="hidden print:block text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-150 px-2.5 py-1 rounded-xl">
                                        📅 {calculatedOrManualDate}
                                      </div>
                                    </div>

                                    {/* Focus field */}
                                    <div className="space-y-1">
                                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">Tages-Fokus</span>
                                      <Input
                                        value={day.focus}
                                        onChange={(e) => {
                                          const updated = (week.trainingDays || []).map(d => d.id === day.id ? { ...d, focus: e.target.value } : d);
                                          handleUpdateWeek(week.id, { trainingDays: updated });
                                        }}
                                        placeholder="z.B. Ballzirkulation & Umschalten"
                                        className="h-8 text-xs rounded-xl font-medium px-2 py-1 print:hidden border-slate-200 bg-white"
                                      />
                                      <div className="hidden print:block text-xs font-bold text-slate-900 bg-slate-50 border border-slate-150 p-2 rounded-xl">
                                        {day.focus || "Kein Fokus definiert"}
                                      </div>
                                    </div>

                                    {/* Notes/Grob-Content field */}
                                    <div className="space-y-1">
                                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">Grobe Trainingsinhalte</span>
                                      <Textarea
                                        value={day.notes || ""}
                                        onChange={(e) => {
                                          const updated = (week.trainingDays || []).map(d => d.id === day.id ? { ...d, notes: e.target.value } : d);
                                          handleUpdateWeek(week.id, { trainingDays: updated });
                                        }}
                                        placeholder="z.B. Warm-up, Taktikspielform, Abschlussspiel"
                                        className="min-h-[60px] text-xs rounded-xl p-2 leading-tight print:hidden border-slate-200 bg-white"
                                      />
                                      <div className="hidden print:block text-[11px] text-slate-600 bg-slate-50 border border-slate-150 p-2 rounded-xl whitespace-pre-wrap leading-relaxed">
                                        {day.notes || "Keine Inhalte definiert"}
                                      </div>
                                    </div>

                                    {/* Connected sessions for this Day */}
                                    <div className="space-y-2 pt-2 border-t border-slate-100 mt-auto">
                                      <div className="flex items-center justify-between">
                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1">
                                          <Calendar className="w-3 h-3 text-emerald-600" />
                                          Einheiten ({allDaySessions.length})
                                        </span>
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          onClick={() => {
                                            setLinkingSessionDay({ weekId: week.id, dayId: day.id });
                                            setIsSessionLinkOpen(true);
                                          }}
                                          className="text-[9px] text-emerald-600 font-extrabold hover:underline p-0 h-auto flex items-center gap-0.5 cursor-pointer print:hidden"
                                        >
                                          <Plus className="w-2.5 h-2.5 text-emerald-500" /> Verknüpfen
                                        </Button>
                                      </div>

                                      <div className="space-y-1 max-h-24 overflow-y-auto">
                                        {/* Auto-matched sessions */}
                                        {autoMatchedSessions.map(sess => (
                                          <div
                                            key={`auto-${sess.id}`}
                                            className="bg-emerald-50/60 hover:bg-emerald-100/60 hover:border-emerald-300 transition-all px-2 py-1 border border-emerald-150 rounded-xl flex items-center justify-between gap-1 shadow-sm"
                                          >
                                            <button
                                              type="button"
                                              onClick={() => setViewingSession(sess)}
                                              className="min-w-0 flex items-center gap-1 flex-1 text-left cursor-pointer"
                                              title="Trainingseinheit ansehen (Automatische Zuordnung)"
                                            >
                                              <div className="w-4 h-4 rounded-md bg-emerald-100 flex items-center justify-center shrink-0">
                                                <RefreshCw className="w-2.5 h-2.5 text-emerald-650 animate-spin" style={{ animationDuration: '4s' }} />
                                              </div>
                                              <span className="text-[10px] font-bold text-emerald-900 truncate">{sess.title}</span>
                                            </button>
                                            <div className="flex items-center gap-1 shrink-0 print:hidden">
                                              <span className="text-[8px] bg-emerald-250 text-emerald-900 px-1 py-0.2 rounded font-extrabold border border-emerald-305">Auto</span>
                                              {onEditSessionDirect && (
                                                <button
                                                  type="button"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    onEditSessionDirect(sess.id);
                                                  }}
                                                  className="text-emerald-700 hover:text-emerald-950 hover:bg-emerald-200/70 p-0.5 rounded transition-all cursor-pointer"
                                                  title="Einheit im Editor bearbeiten"
                                                >
                                                  <Pencil className="w-3 h-3" />
                                                </button>
                                              )}
                                            </div>
                                          </div>
                                        ))}

                                        {/* Manually linked sessions */}
                                        {manualSessions.filter(ms => !autoMatchedSessions.some(as => as.id === ms.id)).map(sess => (
                                          <div key={`manual-${sess.id}`} className="bg-purple-100/40 px-2 py-1 border border-purple-150 rounded-xl flex items-center justify-between gap-1.5 shadow-sm hover:bg-purple-100/60 hover:border-purple-300 transition-all">
                                            <button
                                              type="button"
                                              onClick={() => setViewingSession(sess)}
                                              className="min-w-0 flex items-center gap-1 flex-1 text-left cursor-pointer"
                                              title="Trainingseinheit ansehen"
                                            >
                                              <div className="w-4 h-4 rounded-md bg-purple-100 flex items-center justify-center shrink-0">
                                                <Calendar className="w-2.5 h-2.5 text-purple-600" />
                                              </div>
                                              <span className="text-[10px] font-bold text-slate-700 truncate">{sess.title}</span>
                                            </button>
                                            <div className="flex items-center gap-1 shrink-0 print:hidden">
                                              {onEditSessionDirect && (
                                                <button
                                                  type="button"
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    onEditSessionDirect(sess.id);
                                                  }}
                                                  className="text-purple-700 hover:text-purple-950 hover:bg-purple-200/70 p-0.5 rounded transition-all cursor-pointer"
                                                  title="Einheit im Editor bearbeiten"
                                                >
                                                  <Pencil className="w-3 h-3" />
                                                </button>
                                              )}
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  const updatedSessionIds = (day.sessionIds || []).filter(id => id !== sess.id);
                                                  const updatedDays = (week.trainingDays || []).map(d => d.id === day.id ? { ...d, sessionIds: updatedSessionIds } : d);
                                                  handleUpdateWeek(week.id, { trainingDays: updatedDays });
                                                }}
                                                className="text-slate-400 hover:text-red-500 p-0.5 rounded transition-all cursor-pointer shrink-0"
                                                title="Verknüpfung entfernen"
                                              >
                                                <Trash2 className="w-3 h-3" />
                                              </button>
                                            </div>
                                          </div>
                                        ))}

                                        {allDaySessions.length === 0 && (
                                          <div className="text-[9px] text-slate-400 italic py-1 text-center border border-dashed border-slate-100 rounded-lg">
                                            Keine Einheiten verknüpft.
                                          </div>
                                        )}
                                      </div>

                                      {/* Direct Action Button to plan session with pre-fill */}
                                      <Button
                                        type="button"
                                        onClick={() => handleDirectPlanSession(week, day, calculatedOrManualDate)}
                                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[10px] h-8 rounded-xl gap-1.5 shadow-xs shadow-emerald-600/20 cursor-pointer transition-all mt-1 print:hidden"
                                        title="Einheit für diesen Tag mit vorbefüllten Daten aus dem Periodisierungsplan erstellen"
                                      >
                                        <Plus className="w-3.5 h-3.5 text-emerald-100" />
                                        Einheit für diesen Tag planen
                                      </Button>
                                    </div>

                                  </div>
                                );
                              })
                            ) : (
                              <div className="col-span-full text-center py-8 bg-slate-50/20 rounded-2xl border border-dashed border-slate-150 flex flex-col items-center justify-center space-y-2.5">
                                <p className="text-xs text-slate-400 italic font-medium">Noch keine Trainingstage grob vorgeplant.</p>
                                <div className="flex flex-wrap items-center justify-center gap-2 print:hidden">
                                  <Button
                                    type="button"
                                    onClick={() => {
                                      handleUpdateWeek(week.id, { trainingDays: createTemplateDays(activePlan?.defaultWeeklyTemplate || DEFAULT_WEEKLY_TEMPLATE) });
                                    }}
                                    className="text-[10px] text-emerald-700 bg-emerald-50 hover:bg-emerald-100 font-extrabold px-3.5 py-1.5 rounded-xl border border-emerald-100 cursor-pointer shadow-sm"
                                  >
                                    Standard-Wochenschema laden
                                  </Button>
                                  <span className="text-slate-300 text-[10px] font-bold">oder</span>
                                  <Button
                                    type="button"
                                    onClick={() => {
                                      const newDay: WeeklyTrainingDay = {
                                        id: `day-${Date.now()}-1`,
                                        dayName: "Dienstag",
                                        type: "training",
                                        focus: "",
                                        intensity: "Medium",
                                        notes: ""
                                      };
                                      handleUpdateWeek(week.id, { trainingDays: [newDay] });
                                    }}
                                    className="text-[10px] text-emerald-700 bg-emerald-50 hover:bg-emerald-100 font-extrabold px-3.5 py-1.5 rounded-xl border border-emerald-100 cursor-pointer shadow-sm"
                                  >
                                    Einzelnen Tag hinzufügen
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </div>
                  </Card>
                );
              })}
            </div>

            {/* Add New Week with Standard Schema Button */}
            <div className="pt-2 print:hidden flex justify-center">
              <Button
                type="button"
                onClick={handleAddWeek}
                className="bg-white hover:bg-emerald-50 text-emerald-800 border-2 border-dashed border-emerald-200 font-extrabold text-xs h-11 px-6 rounded-2xl shadow-sm gap-2 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4 text-emerald-600" />
                Neue Woche hinzufügen (mit Standard-Wochenplan-Schema)
              </Button>
            </div>
          </div>

        </div>
      ) : (
        <Card className="p-10 text-center border-dashed border-slate-200">
          <div className="flex flex-col items-center justify-center max-w-sm mx-auto space-y-4">
            <div className="bg-slate-50 p-4 rounded-full">
              <FolderOpen className="w-8 h-8 text-slate-400" />
            </div>
            <div className="space-y-1">
              <h3 className="font-extrabold text-slate-900 text-sm">Kein Periodisierungsplan aktiv</h3>
              <p className="text-xs text-slate-500 leading-normal">
                Für diese Mannschaft wurde noch kein Plan angelegt. Du kannst sofort einen leeren Plan erstellen oder die Vorgabe-Presets verwenden.
              </p>
            </div>
            <Button
              onClick={() => setIsCreateModalOpen(true)}
              className="bg-emerald-600 hover:bg-emerald-700 font-bold rounded-xl h-10 px-5 text-xs shadow-md cursor-pointer"
            >
              Ersten Plan erstellen
            </Button>
          </div>
        </Card>
      )}

      {/* DELETE PLAN DIALOG MODAL */}
      <Dialog open={isDeletePlanModalOpen} onOpenChange={setIsDeletePlanModalOpen}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-white border">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Trash2 className="text-red-500 w-5 h-5 shrink-0" />
              {isSuperuser ? "Plan wirklich löschen?" : "Fehler: Keine Berechtigung"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1 text-left">
            {isSuperuser ? (
              <>
                <p className="text-xs text-slate-500 font-semibold leading-relaxed">
                  Bist du sicher, dass du diesen Periodisierungsplan endgültig löschen möchtest? Diese Aktion kann nicht rückgängig gemacht werden.
                </p>

                <DialogFooter className="pt-2 gap-2 flex justify-end">
                  <Button
                    onClick={() => setIsDeletePlanModalOpen(false)}
                    variant="outline"
                    className="border-slate-200 text-slate-700 hover:bg-slate-50 font-bold rounded-xl h-9 px-4 text-xs cursor-pointer"
                  >
                    Abbrechen
                  </Button>
                  <Button
                    onClick={confirmDeletePlan}
                    className="bg-red-600 hover:bg-red-700 text-white font-extrabold rounded-xl h-9 px-4 text-xs transition-colors cursor-pointer"
                  >
                    Endgültig löschen
                  </Button>
                </DialogFooter>
              </>
            ) : (
              <>
                <p className="text-sm text-red-500 font-semibold bg-red-50 border border-red-100 p-3 rounded-xl leading-relaxed">
                  Nur der Superuser ist berechtigt, Periodisierungspläne zu löschen.
                </p>

                <DialogFooter className="pt-2 gap-2 flex justify-end">
                  <Button
                    onClick={() => setIsDeletePlanModalOpen(false)}
                    variant="outline"
                    className="border-slate-100 text-slate-700 hover:bg-slate-50 font-bold rounded-xl h-9 px-4 text-xs cursor-pointer"
                  >
                    Schließen
                  </Button>
                </DialogFooter>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* RESET PRESETS DIALOG MODAL */}
      <Dialog open={isResetPresetsModalOpen} onOpenChange={setIsResetPresetsModalOpen}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-white border">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Sparkles className="text-amber-500 w-5 h-5 shrink-0" />
              Pläne auf Werkseinstellungen zurücksetzen?
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1 text-left">
            <p className="text-xs text-slate-500 font-semibold leading-relaxed">
              Möchtest du alle Pläne auf die Werkseinstellungen (Umschalt- & Positionsspiel-Presets) zurücksetzen? Eigene Änderungen gehen dabei verloren.
            </p>

            <DialogFooter className="pt-2 gap-2 flex justify-end">
              <Button
                onClick={() => setIsResetPresetsModalOpen(false)}
                variant="outline"
                className="border-slate-200 text-slate-700 hover:bg-slate-50 font-bold rounded-xl h-9 px-4 text-xs cursor-pointer"
              >
                Abbrechen
              </Button>
              <Button
                onClick={confirmResetPresets}
                className="bg-amber-600 hover:bg-amber-700 text-white font-extrabold rounded-xl h-9 px-4 text-xs transition-colors cursor-pointer"
              >
                Zurücksetzen
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* SHARE PLAN DIALOG MODAL */}
      <Dialog open={isShareModalOpen} onOpenChange={setIsShareModalOpen}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-white border">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Link2 className="text-purple-600 w-5 h-5 shrink-0" />
              Periodisierungsplan teilen
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1 text-left">
            <p className="text-xs text-slate-500 font-semibold leading-relaxed">
              Jeder, der diesen Link besitzt, kann deinen interaktiven Periodisierungsplan <strong className="text-slate-800">{activePlan?.title}</strong> ohne Registrierung oder Anmeldung ansehen und drucken.
            </p>

            <div className="bg-slate-50 border border-slate-100 p-3 rounded-2xl flex items-center justify-between gap-2 overflow-hidden">
              <span className="text-xs font-mono text-slate-600 truncate select-all flex-1 pr-2 leading-relaxed">
                {sharedLink}
              </span>
              <Button
                onClick={() => {
                  if (sharedLink) {
                    navigator.clipboard.writeText(sharedLink);
                    alert("Direkt-Link wurde kopiert!");
                  }
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold h-8 px-3.5 rounded-xl shrink-0 transition-colors"
              >
                Kopieren
              </Button>
            </div>

            <div className="p-4 bg-emerald-50/40 rounded-2xl border border-emerald-100 flex flex-col gap-2">
              <div className="text-xs font-bold text-emerald-800">Alternative: Standalone HTML Archiv</div>
              <p className="text-[11px] text-slate-500 leading-normal">
                Herunterladen als eigenständige HTML-Webseite. Perfekt zum Teilen per E-Mail/WhatsApp oder zur fully-offline Archivierung auf deinem Rechner oder Tablet.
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
                className="bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-xs h-9.5 rounded-xl flex items-center justify-center gap-1.5 shadow-sm mt-1"
              >
                <span>📥</span> Standalone HTML herunterladen
              </Button>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                onClick={() => setIsShareModalOpen(false)}
                variant="outline"
                className="border-slate-200 text-slate-700 hover:bg-slate-50 font-bold rounded-xl h-9 px-4 text-xs cursor-pointer"
              >
                Fertig
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* STANDARD WEEKLY TEMPLATE SETTINGS DIALOG MODAL */}
      <Dialog open={isTemplateModalOpen} onOpenChange={setIsTemplateModalOpen}>
        <DialogContent className="max-w-2xl p-6 rounded-3xl bg-white border">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Clock className="text-emerald-500 w-5 h-5 shrink-0" />
              Standard-Wochenstruktur-Template
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1 text-left">
            <p className="text-xs text-slate-500 font-semibold leading-relaxed">
              Definiere hier die universelle Wochenvorlage (feste Wochenroutinen mit Tagesfokus & Inhalten) für deinen Verein / dein Trainerteam.
              Beim Anlegen neuer Wochen wird dieses Schema automatisch angewendet.
            </p>

            <ScrollArea className="max-h-[380px] pr-2">
              <div className="space-y-3">
                {templateDays.map((day, idx) => (
                  <div key={day.id || idx} className="p-3.5 bg-slate-50 border border-slate-150 rounded-2xl space-y-3 relative">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 flex-1">
                        <span className="text-xs font-black text-slate-400 font-mono w-5">#{idx + 1}</span>
                        <select
                          value={day.dayName}
                          onChange={(e) => {
                            const copy = [...templateDays];
                            copy[idx] = { ...copy[idx], dayName: e.target.value };
                            setTemplateDays(copy);
                          }}
                          className="bg-white border border-slate-200 text-xs font-bold rounded-xl px-2.5 py-1.5 shadow-sm text-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                        >
                          {WEEKDAY_NAMES.map(w => (
                            <option key={w} value={w}>{w}</option>
                          ))}
                        </select>

                        <select
                          value={day.type}
                          onChange={(e) => {
                            const copy = [...templateDays];
                            copy[idx] = { ...copy[idx], type: e.target.value as any };
                            setTemplateDays(copy);
                          }}
                          className="bg-white border border-slate-200 text-xs font-bold rounded-xl px-2.5 py-1.5 shadow-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                        >
                          <option value="training">⚽ Training</option>
                          <option value="match">🏆 Wettkampf (Matchday)</option>
                          <option value="rest">🧘 Ruhetag / Regeneration</option>
                        </select>

                        <select
                          value={day.intensity}
                          onChange={(e) => {
                            const copy = [...templateDays];
                            copy[idx] = { ...copy[idx], intensity: e.target.value as any };
                            setTemplateDays(copy);
                          }}
                          className="bg-white border border-slate-200 text-xs font-bold rounded-xl px-2.5 py-1.5 shadow-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 cursor-pointer"
                        >
                          <option value="Low">Low Intensität</option>
                          <option value="Medium">Medium Intensität</option>
                          <option value="High">High Intensität</option>
                        </select>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          setTemplateDays(templateDays.filter((_, i) => i !== idx));
                        }}
                        className="text-slate-400 hover:text-red-500 hover:bg-red-50 p-1.5 h-8 w-8 rounded-xl shrink-0 cursor-pointer"
                        title="Tag entfernen"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block">Standard-Fokus</label>
                        <Input
                          value={day.focus}
                          onChange={(e) => {
                            const copy = [...templateDays];
                            copy[idx] = { ...copy[idx], focus: e.target.value };
                            setTemplateDays(copy);
                          }}
                          placeholder="z.B. Spieldynamik & Pressing"
                          className="h-8 text-xs bg-white rounded-xl"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block">Standard-Inhalte / Notizen</label>
                        <Input
                          value={day.notes || ""}
                          onChange={(e) => {
                            const copy = [...templateDays];
                            copy[idx] = { ...copy[idx], notes: e.target.value };
                            setTemplateDays(copy);
                          }}
                          placeholder="z.B. Grundformen, Rondo 4v4+3"
                          className="h-8 text-xs bg-white rounded-xl"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <Button
                type="button"
                onClick={() => {
                  const newTmplDay: WeeklyTrainingDay = {
                    id: `tmpl-${Date.now()}`,
                    dayName: "Mittwoch",
                    type: "training",
                    focus: "Neuer Schwerpunkt",
                    intensity: "Medium",
                    notes: ""
                  };
                  setTemplateDays([...templateDays, newTmplDay]);
                }}
                variant="outline"
                className="border-dashed border-emerald-300 bg-emerald-50/50 hover:bg-emerald-100/60 text-emerald-800 font-extrabold text-xs h-9 rounded-xl gap-1.5 cursor-pointer"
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
                className="text-xs text-slate-400 hover:text-amber-600 font-semibold h-8 cursor-pointer"
              >
                Auf Standard-Preset zurücksetzen
              </Button>
            </div>

            <DialogFooter className="pt-4 gap-2 flex flex-col sm:flex-row justify-end border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsTemplateModalOpen(false)}
                className="border-slate-200 text-slate-600 font-bold rounded-xl h-10 px-4 text-xs cursor-pointer"
              >
                Abbrechen
              </Button>
              <Button
                type="button"
                onClick={() => handleSaveTemplate(false)}
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl h-10 px-4 text-xs shadow-md cursor-pointer"
              >
                Vorlage speichern
              </Button>
              <Button
                type="button"
                onClick={() => handleSaveTemplate(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl h-10 px-4 text-xs shadow-md shadow-emerald-500/20 cursor-pointer"
              >
                Vorlage speichern & auf alle Wochen anwenden
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* CREATE NEW PLAN DIALOG MODAL */}
      <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-white border">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Sparkles className="text-emerald-500 w-5 h-5 shrink-0" />
              Neuen Taktik-Periodisierungsplan
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreatePlanSubmit} className="space-y-4 pt-1 text-left">
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5">Titel des Periodisierungsplans</label>
              <Input
                required
                value={newPlanTitle}
                onChange={e => setNewPlanTitle(e.target.value)}
                placeholder="z.B. Hinrundenstruktur 2026 / Abwehrkompaktheit"
                className="h-10 text-xs rounded-xl font-medium"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5">Mannschaft (Team)</label>
                <select
                  required
                  value={newPlanTeam}
                  onChange={e => setNewPlanTeam(e.target.value)}
                  className="w-full bg-white border border-slate-200 text-xs font-semibold rounded-xl px-2.5 h-10 shadow-sm text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all cursor-pointer"
                >
                  <option value="">Wähle ein Team...</option>
                  {teamRegistrations().map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                  {(!teamRegistrations().includes("A-Jugend")) && <option value="A-Jugend">A-Jugend</option>}
                  {(!teamRegistrations().includes("1. Mannschaft")) && <option value="1. Mannschaft">1. Mannschaft</option>}
                </select>
              </div>
              
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5 font-sans">Anzahl Wochen (Mikrozyklen)</label>
                <input
                  type="number"
                  required
                  min={4}
                  max={30}
                  value={newPlanWeeks}
                  onChange={e => setNewPlanWeeks(Number(e.target.value))}
                  className="w-full bg-white border border-slate-200 text-xs font-semibold rounded-xl px-2.5 h-10 shadow-sm text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5">Start-Datum</label>
                <Input
                  type="date"
                  required
                  value={newPlanStart}
                  onChange={e => setNewPlanStart(e.target.value)}
                  className="h-10 text-xs rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5">End-Datum</label>
                <Input
                  type="date"
                  required
                  value={newPlanEnd}
                  onChange={e => setNewPlanEnd(e.target.value)}
                  className="h-10 text-xs rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5">Saison-Leitbild & Beschreibung</label>
              <Textarea
                value={newPlanDescription}
                onChange={e => setNewPlanDescription(e.target.value)}
                placeholder="Kurzes Taktikmotto (z.B. 'Kontrollierter Ballbesitz unter hohem Gegnerdruck und sofortiges Umschaltpressing bei Ballverlust in des Gegners Hälfte.')"
                className="min-h-[70px] text-xs rounded-xl"
              />
            </div>

            <DialogFooter className="pt-2 gap-2 flex justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsCreateModalOpen(false)}
                className="h-10 rounded-xl font-bold cursor-pointer text-xs border-slate-200 text-slate-500"
              >
                Abbrechen
              </Button>
              <Button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl h-10 px-4 text-xs shadow-md shadow-emerald-50/10 cursor-pointer"
              >
                Erstellen
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* EDIT PHASE MODAL */}
      <Dialog open={isPhaseModalOpen} onOpenChange={setIsPhaseModalOpen}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-white border">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Sliders className="text-emerald-500 w-5 h-5 shrink-0" />
              Taktische Phase anpassen
            </DialogTitle>
          </DialogHeader>
          {editingPhase && (
            <form onSubmit={handleSavePhaseEdit} className="space-y-4 pt-1 text-left">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5">Phasen-Bezeichnung</label>
                <Input
                  required
                  value={editingPhase.name}
                  onChange={e => setEditingPhase({ ...editingPhase, name: e.target.value })}
                  placeholder="z.B. Vorbereitungsphase I (Grundlagen)"
                  className="h-10 text-xs rounded-xl font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5">Taktisches Phasenthema (Dominant)</label>
                <Input
                  required
                  value={editingPhase.tacticalTheme}
                  onChange={e => setEditingPhase({ ...editingPhase, tacticalTheme: e.target.value })}
                  placeholder="z.B. Flaches Aufbauspiel & Feldzonen"
                  className="h-10 text-xs rounded-xl font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5">Startwoche</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={activePlan?.weeks.length || 52}
                    value={editingPhase.startWeek}
                    onChange={e => setEditingPhase({ ...editingPhase, startWeek: Number(e.target.value) })}
                    className="w-full bg-white border border-slate-200 text-xs font-semibold rounded-xl px-2.5 h-10 shadow-sm text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5 font-sans">Endwoche</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={activePlan?.weeks.length || 52}
                    value={editingPhase.endWeek}
                    onChange={e => setEditingPhase({ ...editingPhase, endWeek: Number(e.target.value) })}
                    className="w-full bg-white border border-slate-200 text-xs font-semibold rounded-xl px-2.5 h-10 shadow-sm text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5">Farbschema der Phase</label>
                <select
                  value={editingPhase.color}
                  onChange={e => setEditingPhase({ ...editingPhase, color: e.target.value })}
                  className="w-full bg-white border border-slate-200 text-xs font-semibold rounded-xl px-2.5 h-10 shadow-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all cursor-pointer"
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
                <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5">Detailziele dieser Taktik-Phase</label>
                <Textarea
                  value={editingPhase.goals}
                  onChange={e => setEditingPhase({ ...editingPhase, goals: e.target.value })}
                  placeholder="Welche konkreten sportlichen Vorgaben müssen am Ende dieser Phase erreicht worden sein?"
                  className="min-h-[80px] text-xs rounded-xl"
                />
              </div>

              <DialogFooter className="pt-2 gap-2 flex flex-col sm:flex-row justify-between items-center border-t border-slate-100">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setPhaseToDelete(editingPhase);
                    setIsDeletePhaseConfirmOpen(true);
                  }}
                  className="h-10 rounded-xl font-bold cursor-pointer text-xs text-red-500 hover:text-red-600 hover:bg-red-50 gap-1.5 w-full sm:w-auto"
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
                    className="h-10 rounded-xl font-bold cursor-pointer text-xs border-slate-200 text-slate-500"
                  >
                    Abbrechen
                  </Button>
                  <Button
                    type="submit"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl h-10 px-4 text-xs shadow-md shadow-emerald-50/10 cursor-pointer"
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
        <DialogContent className="max-w-md p-6 rounded-3xl bg-white border">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Plus className="text-emerald-500 w-5 h-5 shrink-0" />
              Neue Makrozyklus-Phase hinzufügen
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddPhaseSubmit} className="space-y-4 pt-1 text-left">
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5">Phasen-Bezeichnung</label>
              <Input
                required
                value={newPhaseData.name}
                onChange={e => setNewPhaseData({ ...newPhaseData, name: e.target.value })}
                placeholder="z.B. Vorbereitung Phase 2, Playoffs, Winterpause"
                className="h-10 text-xs rounded-xl font-medium"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5">Taktisches Phasenthema (Dominant)</label>
              <Input
                required
                value={newPhaseData.tacticalTheme}
                onChange={e => setNewPhaseData({ ...newPhaseData, tacticalTheme: e.target.value })}
                placeholder="z.B. Gegenpressing, Umschaltspiel, Feldzonen"
                className="h-10 text-xs rounded-xl font-medium"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5">Dauer (in Wochen)</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={20}
                  value={newPhaseData.durationWeeks}
                  onChange={e => setNewPhaseData({ ...newPhaseData, durationWeeks: Number(e.target.value) })}
                  className="w-full bg-white border border-slate-200 text-xs font-semibold rounded-xl px-2.5 h-10 shadow-sm text-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5">Farbschema</label>
                <select
                  value={newPhaseData.color}
                  onChange={e => setNewPhaseData({ ...newPhaseData, color: e.target.value })}
                  className="w-full bg-white border border-slate-200 text-xs font-semibold rounded-xl px-2.5 h-10 shadow-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-all cursor-pointer"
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
              <label className="text-[10px] uppercase font-extrabold tracking-wider text-slate-400 block ml-0.5">Detailziele dieser Phase</label>
              <Textarea
                value={newPhaseData.goals}
                onChange={e => setNewPhaseData({ ...newPhaseData, goals: e.target.value })}
                placeholder="Konkrete Vorgaben oder Anmerkungen für diese Trainingsphase..."
                className="min-h-[80px] text-xs rounded-xl"
              />
            </div>

            <DialogFooter className="pt-2 gap-2 flex justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddPhaseModalOpen(false)}
                className="h-10 rounded-xl font-bold cursor-pointer text-xs border-slate-200 text-slate-500"
              >
                Abbrechen
              </Button>
              <Button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl h-10 px-4 text-xs shadow-md shadow-emerald-50/10 cursor-pointer"
              >
                Phase hinzufügen
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DELETE PHASE CONFIRMATION MODAL */}
      <Dialog open={isDeletePhaseConfirmOpen} onOpenChange={setIsDeletePhaseConfirmOpen}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-white border">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2 text-red-600">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              Makrozyklus-Phase löschen?
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1 text-left">
            <p className="text-xs text-slate-600 leading-relaxed font-medium">
              Möchtest du die Phase <strong className="text-slate-900 font-extrabold">"{phaseToDelete?.name}"</strong> (Woche {phaseToDelete?.startWeek}–{phaseToDelete?.endWeek}) wirklich löschen?
            </p>
            <div className="bg-amber-50 border border-amber-200 p-3 rounded-2xl text-[11px] text-amber-900 leading-normal space-y-1">
              <p className="font-extrabold">⚡ Automatisches Anpassen:</p>
              <p>Die verbleibenden Phasen und Gesamtwochen werden nahtlos zusammengerückt und neu nummeriert. Das Enddatum des Plans wird automatisch neu berechnet.</p>
            </div>

            <DialogFooter className="pt-2 gap-2 flex justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsDeletePhaseConfirmOpen(false);
                  setPhaseToDelete(null);
                }}
                className="h-10 rounded-xl font-bold cursor-pointer text-xs border-slate-200 text-slate-500"
              >
                Abbrechen
              </Button>
              <Button
                type="button"
                onClick={handleConfirmDeletePhase}
                className="bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl h-10 px-4 text-xs shadow-md cursor-pointer"
              >
                Phase endgültig löschen
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* EXERCISE LINK DIALOG (REAL LIVE DATA SELECT) */}
      <Dialog open={isExerciseLinkOpen} onOpenChange={setIsExerciseLinkOpen}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-white border">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Sliders className="text-emerald-500 w-5 h-5 shrink-0" />
              Übung aus Sammlung verknüpfen
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1 text-left">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <Input
                value={searchExerciseTerm}
                onChange={e => setSearchExerciseTerm(e.target.value)}
                placeholder="Suche nach Name, Typ oder Taktik-Fokus..."
                className="pl-9 h-10 text-xs rounded-xl"
              />
            </div>

            <ScrollArea className="h-64 rounded-xl border border-slate-100 p-1 bg-slate-50/50">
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
                          ? "bg-emerald-50 border border-emerald-100 text-emerald-800" 
                          : "hover:bg-slate-100/80 text-slate-700"
                      }`}
                    >
                      <div className="min-w-0 pr-3 space-y-0.5">
                        <span className="font-extrabold truncate block text-slate-800">{ex.name}</span>
                        <div className="flex gap-1.5 items-center text-[10px] text-slate-400 font-bold">
                          <span className="text-emerald-600 bg-emerald-50/50 px-1 py-0.2 rounded-full font-sans uppercase shrink-0">{ex.type}</span>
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

            <DialogFooter className="pt-2">
              <Button
                type="button"
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold h-10 rounded-xl text-xs cursor-pointer"
                onClick={() => {
                  setIsExerciseLinkOpen(false);
                  setLinkingWeekId(null);
                  setSearchExerciseTerm("");
                }}
              >
                Fertig
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* SESSION LINK DIALOG (REAL LIVE SESSIONS SELECT) */}
      <Dialog open={isSessionLinkOpen} onOpenChange={setIsSessionLinkOpen}>
        <DialogContent className="max-w-md p-6 rounded-3xl bg-white border">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <Calendar className="text-purple-500 w-5 h-5 shrink-0" />
              Trainingseinheit verknüpfen
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1 text-left">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <Input
                value={searchSessionTerm}
                onChange={e => setSearchSessionTerm(e.target.value)}
                placeholder="Nach Einheiten-Titel, Datum oder Team suchen..."
                className="pl-9 h-10 text-xs rounded-xl"
              />
            </div>

            <ScrollArea className="h-64 rounded-xl border border-slate-100 p-1 bg-slate-50/50">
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
                          ? "bg-purple-50 border border-purple-150 text-purple-800" 
                          : "hover:bg-slate-100/80 text-slate-700"
                      }`}
                    >
                      <div className="min-w-0 pr-3 space-y-0.5">
                        <span className="font-extrabold truncate block text-slate-800">{sess.title}</span>
                        <div className="flex gap-1.5 items-center text-[10px] text-slate-400 font-semibold font-mono">
                          <span className="text-purple-600 bg-purple-50 px-1 py-0.2 rounded-full shrink-0 font-sans uppercase font-bold text-[8px]">{sess.team || "Ohne Mannschaft"}</span>
                          <span>| {sess.date}</span>
                        </div>
                      </div>
                      {alreadyLinked ? (
                        <Check className="h-4.5 w-4.5 text-purple-600 shrink-0 bg-purple-100 p-0.5 rounded-full" />
                      ) : (
                        <Plus className="h-4 w-4 text-slate-400 shrink-0 hover:text-purple-600" />
                      )}
                    </button>
                  );
                })}
                {sessionsFiltered().length === 0 && (
                  <div className="px-3 py-10 text-center text-xs text-slate-400 italic">
                    Keine Trainingseinheiten gefunden.
                  </div>
                )}
              </div>
            </ScrollArea>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold h-10 rounded-xl text-xs cursor-pointer"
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
          </div>
        </DialogContent>
      </Dialog>

      {/* SESSION DETAIL HIGHLIGHT DIALOG */}
      <Dialog open={!!viewingSession} onOpenChange={(open) => !open && setViewingSession(null)}>
        <DialogContent className="sm:max-w-[90vw] md:max-w-[85vw] lg:max-w-[80vw] w-[95vw] h-[95vh] md:h-[85vh] p-0 flex flex-col overflow-y-auto bg-slate-50 rounded-3xl border">
          {viewingSession && (
            <div className="p-2 md:p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-2 pt-2 print:hidden border-b border-slate-200/60 pb-3">
                <span className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-purple-600" />
                  Vorschau: <strong className="text-slate-900 font-black">{viewingSession.title}</strong>
                </span>
                {onEditSessionDirect && (
                  <Button
                    type="button"
                    onClick={() => {
                      const sid = viewingSession.id;
                      setViewingSession(null);
                      onEditSessionDirect(sid);
                    }}
                    className="bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-xs h-8 px-3.5 rounded-xl gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Einheit im Editor bearbeiten
                  </Button>
                )}
              </div>
              <SharedSessionView
                sessionData={{
                  ...viewingSession,
                  exercises: exercises.filter(ex => {
                    const flatIds: string[] = [];
                    if (viewingSession.exerciseIds) {
                      viewingSession.exerciseIds.forEach(item => {
                        if (Array.isArray(item)) {
                          item.forEach(sub => {
                            if (typeof sub === "string") flatIds.push(sub);
                          });
                        } else if (typeof item === "string") {
                          flatIds.push(item);
                        }
                      });
                    }
                    return flatIds.includes(ex.id);
                  })
                }}
                onClose={() => setViewingSession(null)}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Floating Save Button */}
      <AnimatePresence>
        {isDirty && activePlan && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white rounded-2xl p-4 shadow-2xl shadow-emerald-950/20 border border-slate-800 flex items-center justify-between gap-6 max-w-lg w-[calc(100%-2rem)] print:hidden"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center text-white shrink-0 animate-pulse">
                <RefreshCw className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold tracking-tight">Ungespeicherte Änderungen</p>
                <p className="text-[10px] text-slate-400 font-medium truncate">"{activePlan.title}" hat ungespeicherte Änderungen</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={handleDiscardChanges}
                className="text-slate-300 hover:text-white hover:bg-slate-800 font-bold rounded-xl text-xs h-9 px-3 cursor-pointer"
              >
                Verwerfen
              </Button>
              <Button
                size="sm"
                onClick={handleSaveActivePlan}
                disabled={savingPlan}
                className="bg-emerald-500 hover:bg-emerald-600 font-black text-white rounded-xl text-xs h-9 px-4 flex items-center gap-1.5 shadow-md shadow-emerald-500/10 cursor-pointer"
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

    </div>
  );

  // Helper selectors
  function teamRegistrations() {
    return Array.from(new Set(teams.map(t => t.name))).filter(Boolean) as string[];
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
