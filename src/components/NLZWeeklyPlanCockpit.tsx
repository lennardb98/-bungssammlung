import React, { useState, useMemo, useEffect } from "react";
import {
  Calendar,
  Clock,
  Pencil,
  Plus,
  Trash2,
  Check,
  Printer,
  ChevronLeft,
  ChevronRight,
  Shield,
  Target,
  Sparkles,
  Users,
  Eye,
  Activity,
  Layers,
  ArrowRight,
  AlertTriangle,
  Lightbulb,
  CheckCircle2,
  BookOpen,
  Dumbbell,
  Video,
  FileText,
  Save,
  X,
  ExternalLink,
  ChevronDown,
  Compass,
  Trophy,
  Zap,
  HelpCircle,
  Share2,
  Download,
  Maximize2,
  ZoomIn,
  Image as ImageIcon,
  Loader2,
  FileDown,
  GripVertical,
  SlidersHorizontal,
  Bookmark,
  Coffee,
  Info,
  Search
} from "lucide-react";
import { exportElementToPdf } from "../lib/pdfExport";
import { getWeeklyPlanShareLink } from "../lib/shareUtils";
import { MesoWeek, WeeklyTrainingDay, NLZIndividualInsight, NLZIndividualDevelopment, NLZSpecialistCoach, Exercise, TrainingSession, CustomWeeklyTemplate } from "@/types";
import { syncPeriodizationDayToSessions, updateSession } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { SharedSessionView } from "./SharedSessionView";
import { SessionDetailModal } from "./SessionDetailModal";
import { ExercisePreviewDialog } from "./ExercisePreviewDialog";
import { GamePhaseSelect } from "./GamePhaseSelect";
import { CockpitPrintModal, COCKPIT_PRINT_MODULES } from "./CockpitPrintModal";
import { StandardWeekModal } from "./StandardWeekModal";
import { PrincipleSelect } from "./PrincipleSelect";
import { MAIN_GAME_PHASES } from "../lib/gamePhases";
import { ALL_PRINCIPLES_FLAT } from "../lib/principles";
import { NLZ_LEISTUNGSBEREICH_PRESETS, NLZ_WINTERPLATZ_HINWEIS } from "../lib/nlzWeeklyTemplates";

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

export const GAME_PHASE_OPTIONS = [
  "1. Ballbesitz (Spielaufbau / eigen)",
  "2. Umschalten nach Ballverlust (Gegenpressing)",
  "3. Organisierte Verteidigung (Gegner Ball)",
  "4. Umschalten nach Ballgewinn (Konter / Transition)",
  "Standardsituationen (Offensiv / Defensiv)"
];

const REASON_OPTIONS = [
  "Ausbildungsplanung (Rahmentrainingsplan)",
  "Erkenntnis letzter Matchday",
  "Entwicklungsbedarf Mannschaft",
  "Vorbereitung nächster Matchday",
  "Individuelle Spielerförderung"
];

const DAY_FUNCTION_OPTIONS = [
  "Individualisieren / Aktivieren",
  "Entwickeln (Schwerpunkt)",
  "Vertiefen & Belasten (Großfeld)",
  "Stabilisieren & Vorbereiten (Abschluss)",
  "Matchday (Wettkampf)",
  "Regeneration / Ruhetag"
];

export const DEFAULT_COCKPIT_DAYS: WeeklyTrainingDay[] = [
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
    videoInput: "Matchday-Rückblick (10 Min.)",
    specialistInput: "Athletik: Mobility & Auslaufen",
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
    gamePhase: "2. Umschalten nach Ballverlust (Gegenpressing)",
    principle: "Gegenpressing & Sofortiger Zugriff (3-Sekunden-Regel)",
    methodology: "Spielform (Positionsspiel / Rondo)",
    intensity: "Medium",
    cognitiveLoad: "Hoch",
    videoInput: "Pressingauslöser Clips (5 Min.)",
    specialistInput: "TW: Raumverteidigung bei langen Bällen",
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
    gamePhase: "1. Ballbesitz (Spielaufbau / eigen)",
    principle: "Positionsspiel (Dreiecks- & Rautenspiel)",
    methodology: "Übungsform (Technik / Passfolge)",
    intensity: "High",
    cognitiveLoad: "Mittel",
    videoInput: "-",
    specialistInput: "Athletik: Schnelligkeits-Sprintparcours",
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
    gamePhase: "1. Ballbesitz (Spielaufbau / eigen)",
    principle: "Geduldiger Spielaufbau (Überzahl schaffen)",
    methodology: "Taktikspiel (Überzahl/Unterzahl)",
    intensity: "High",
    cognitiveLoad: "Hoch",
    videoInput: "-",
    specialistInput: "TW: Integration ins Positionsspiel",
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
    gamePhase: "1. Ballbesitz (Spielaufbau / eigen)",
    principle: "Flügelspiel & Überladen",
    methodology: "Übungsform (Technik / Passfolge)",
    intensity: "Low",
    cognitiveLoad: "Mittel",
    videoInput: "Gegner-Standards (5 Min.)",
    specialistInput: "TW: Ecken & Freistöße",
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
    videoInput: "-",
    specialistInput: "-",
    durationMinutes: 45,
    notes: "Optionale Aktivierung oder Ruhetag vor dem Matchday"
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
    videoInput: "Matchplan & Kabinenansprache",
    specialistInput: "Alle Spezialtrainer im Coaching",
    durationMinutes: 90,
    notes: "Matchday! Team-Besprechung, Einwärmen & volle Ausrichtung auf 3 Punkte."
  }
];

const DEFAULT_SPECIALISTS: Array<{ role: string; weeklyGoal: string; teamGoalReference: string }> = [
  {
    role: "Torwarttrainer",
    weeklyGoal: "Raumverteidigung bei Steilpässen & Coaching beim Durchschieben der Kette",
    teamGoalReference: "Schnittstellen absichern & hohes Stehen der Kette aktiv unterstützen"
  },
  {
    role: "Athletiktrainer",
    weeklyGoal: "Antrittsschnelligkeit & explosive Richtungswechsel (0-10m)",
    teamGoalReference: "Schnelles Vorwärtspressing & dynamischer Zugriff im Gegenpressing"
  },
  {
    role: "Videoanalyst",
    weeklyGoal: "Clips zu Pressingauslösern & Restverteidigung aufbereiten",
    teamGoalReference: "5-Minuten-Videoimpuls vor Einheit 2 (Di) zur visuellen Verankerung"
  }
];

interface NLZWeeklyPlanCockpitProps {
  week: MesoWeek;
  planTitle: string;
  planTeam: string;
  planStartDate?: string;
  planPhases?: Array<{ id: string; name: string; color: string; tacticalTheme: string; startWeek: number; endWeek: number }>;
  allExercises: Exercise[];
  allSessions: TrainingSession[];
  allWeeks?: MesoWeek[];
  defaultWeeklyTemplate?: WeeklyTrainingDay[];
  customWeeklyTemplates?: CustomWeeklyTemplate[];
  onSaveAsDefaultTemplate?: (templateDays: WeeklyTrainingDay[]) => void;
  onApplyToWeeks?: (targetWeekIds: string[], templateDays: WeeklyTrainingDay[]) => void;
  onSaveNamedTemplate?: (name: string, description: string, days: WeeklyTrainingDay[]) => void;
  onDeleteNamedTemplate?: (templateId: string) => void;
  initialSelectedModules?: string[];
  isSharedView?: boolean;
  planId?: string;
  onSelectWeek?: (weekId: string) => void;
  onUpdateWeek: (weekId: string, updates: Partial<MesoWeek>) => void;
  onSavePlan?: () => void;
  onClose?: () => void;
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
  onViewSession?: (session: TrainingSession) => void;
}

// Helpers for ISO Calendar Week (KW) and dates
function getTodayISOWeek(): number {
  const now = new Date();
  const target = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNr = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNr);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return Math.ceil((((target.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

function getCalculatedDateForDayLocal(startDateStr: string | undefined, weekNumber: number, dayName: string): string {
  if (!startDateStr) return "";
  const start = new Date(startDateStr);
  if (isNaN(start.getTime())) return "";

  const dayIndexMap: Record<string, number> = {
    Montag: 0,
    Dienstag: 1,
    Mittwoch: 2,
    Donnerstag: 3,
    Freitag: 4,
    Samstag: 5,
    Sonntag: 6,
  };

  const startDayOfWeek = start.getDay();
  const mondayOffset = startDayOfWeek === 0 ? -6 : 1 - startDayOfWeek;
  const firstMonday = new Date(start);
  firstMonday.setDate(start.getDate() + mondayOffset);

  const targetDate = new Date(firstMonday);
  const dayOffset = dayIndexMap[dayName] ?? 0;
  targetDate.setDate(firstMonday.getDate() + (weekNumber - 1) * 7 + dayOffset);

  return targetDate.toISOString().split("T")[0];
}

function getISOWeekNumberLocal(dateStr?: string): number | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  const target = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNr = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNr);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return Math.ceil((((target.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

export const NLZWeeklyPlanCockpit: React.FC<NLZWeeklyPlanCockpitProps> = ({
  week,
  planTitle,
  planTeam,
  planStartDate,
  planPhases = [],
  allExercises,
  allSessions,
  allWeeks = [],
  defaultWeeklyTemplate,
  customWeeklyTemplates,
  onSaveAsDefaultTemplate,
  onApplyToWeeks,
  onSaveNamedTemplate,
  onDeleteNamedTemplate,
  initialSelectedModules,
  isSharedView = false,
  planId,
  onSelectWeek,
  onUpdateWeek,
  onSavePlan,
  onClose,
  onPlanSessionDirect,
  onEditSessionDirect,
  onViewSession
}) => {
  const [viewMode, setViewMode] = useState<"document" | "matrix" | "tabs">("document");
  const [activeTab, setActiveTab] = useState<"matchday" | "goal" | "individual" | "specialists" | "dramaturgy" | "transfer" | "evaluation">("matchday");
  const [isSavedFeedback, setIsSavedFeedback] = useState(false);
  const [dramaturgyDisplay, setDramaturgyDisplay] = useState<"matrix" | "cards">("matrix");
  const [activeDayIndex, setActiveDayIndex] = useState(0);
  const [viewingSession, setViewingSession] = useState<TrainingSession | null>(null);
  const [previewExerciseForDialog, setPreviewExerciseForDialog] = useState<Exercise | null>(null);
  const [enlargedSketchImage, setEnlargedSketchImage] = useState<{ src: string; title: string } | null>(null);
  const [activeSketchFrameIdx, setActiveSketchFrameIdx] = useState(0);
  const [isStandardWeekModalOpen, setIsStandardWeekModalOpen] = useState(false);

  // PDF Export state
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [exportProgressText, setExportProgressText] = useState("");
  const [showExportMenu, setShowExportMenu] = useState(false);

  // Modular Print & Export modal state
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [selectedPrintModules, setSelectedPrintModules] = useState<string[]>(() => {
    if (initialSelectedModules && initialSelectedModules.length > 0) {
      return initialSelectedModules;
    }
    return COCKPIT_PRINT_MODULES.map((m) => m.id);
  });
  const [isPrintRenderingActive, setIsPrintRenderingActive] = useState(false);

  useEffect(() => {
    if (initialSelectedModules && initialSelectedModules.length > 0) {
      setSelectedPrintModules(initialSelectedModules);
    }
  }, [initialSelectedModules]);

  const handleTogglePrintModule = (id: string) => {
    setSelectedPrintModules((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  };

  const handleSelectAllPrintModules = () => {
    setSelectedPrintModules(COCKPIT_PRINT_MODULES.map((m) => m.id));
  };

  const handleDeselectAllPrintModules = () => {
    setSelectedPrintModules([]);
  };

  const handleApplyPrintPreset = (moduleIds: string[]) => {
    setSelectedPrintModules(moduleIds);
  };

  const getDirectShareUrl = (autoPrint = false) => {
    return getWeeklyPlanShareLink(
      week,
      {
        planTitle: planTitle || "NLZ Wochenplan",
        planTeam: planTeam || "",
        planStartDate,
        planPhases,
      },
      allExercises,
      allSessions,
      allWeeks,
      selectedPrintModules,
      autoPrint
    );
  };

  const handleOpenInNewTab = (autoPrint = true) => {
    const shareUrl = getDirectShareUrl(autoPrint);
    const w = window.open(shareUrl, "_blank", "noopener,noreferrer");
    if (!w) {
      // If popup blocked, copy link and notify
      navigator.clipboard?.writeText(shareUrl);
      alert("Neues Tab wurde vom Browser blockiert. Der Direktlink zum Wochenplan wurde in deine Zwischenablage kopiert!");
    } else {
      setIsPrintModalOpen(false);
    }
  };

  const handleCopyShareLink = async () => {
    const shareUrl = getDirectShareUrl(false);
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch (e) {
      console.warn("Failed to copy share link", e);
    }
  };

  const handleStartPrint = async () => {
    if (selectedPrintModules.length === 0) {
      alert("Bitte wähle mindestens ein Modul zum Drucken aus.");
      return;
    }

    // First attempt normal window.print after applying print layout
    setIsPrintModalOpen(false);
    setIsPrintRenderingActive(true);

    // Give React time to render all selected sections into the DOM and apply print styling
    await new Promise((r) => setTimeout(r, 200));

    try {
      window.print();
    } catch (e) {
      console.warn("Direct window.print error, opening via new tab:", e);
      handleOpenInNewTab(true);
    } finally {
      setTimeout(() => {
        setIsPrintRenderingActive(false);
      }, 500);
    }
  };

  const handleExportSelectedModulesPdf = async () => {
    if (selectedPrintModules.length === 0) {
      alert("Bitte wähle mindestens ein Modul für den PDF-Export aus.");
      return;
    }
    setIsPrintModalOpen(false);

    // Check if only Module E is selected -> landscape mode
    const isOnlyMatrix =
      selectedPrintModules.length <= 2 &&
      selectedPrintModules.includes("moduleE") &&
      !selectedPrintModules.includes("moduleA") &&
      !selectedPrintModules.includes("moduleB") &&
      !selectedPrintModules.includes("moduleC") &&
      !selectedPrintModules.includes("moduleD");

    await handleExportPdf(isOnlyMatrix ? "matrix" : "full");
  };

  // Drag & Drop Day Reordering state
  const [draggedDayIndex, setDraggedDayIndex] = useState<number | null>(null);
  const [dragOverDayIndex, setDragOverDayIndex] = useState<number | null>(null);

  const GERMAN_WEEKDAY_NAMES = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];

  // Helper to reorder days in week, keeping weekday names fixed to their respective column positions
  // and ensuring planned sessions move with their respective day and have their date & link updated in Firestore.
  const handleReorderDays = async (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= currentDays.length || toIdx >= currentDays.length) return;
    const columnDayNames = currentDays.map(d => d.dayName);

    // 1. Calculate target date for each column position in the week
    const columnDates: string[] = currentDays.map((_, colIdx) => {
      const colWeekday = columnDayNames[colIdx] || GERMAN_WEEKDAY_NAMES[colIdx % 7] || "Montag";
      if (planStartDate && week.weekNumber) {
        const calc = getCalculatedDateForDayLocal(planStartDate, week.weekNumber, colWeekday);
        if (calc) return calc;
      }
      for (const d of currentDays) {
        if (d.date && /^\d{4}-\d{2}-\d{2}$/.test(d.date)) {
          const dObj = new Date(d.date);
          if (!isNaN(dObj.getTime())) {
            const dayOfWeek = dObj.getDay();
            const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
            const monday = new Date(dObj);
            monday.setDate(dObj.getDate() + mondayOffset);
            const target = new Date(monday);
            target.setDate(monday.getDate() + colIdx);
            return target.toISOString().split("T")[0];
          }
        }
      }
      return currentDays[colIdx]?.date || "";
    });

    // 2. Map all currently linked sessions for each day prior to reordering
    const daySessionsMap = new Map<string, TrainingSession[]>();
    for (const d of currentDays) {
      const dayCalcDate = getCalculatedDateForDayLocal(planStartDate, week.weekNumber, d.dayName);
      const matchingSessions = (allSessions || []).filter(s => {
        if (planTeam && planTeam.trim() !== "" && planTeam.toLowerCase() !== "all") {
          const pTeamClean = planTeam.trim().toLowerCase();
          const sTeamClean = (s.team || "").trim().toLowerCase();
          if (sTeamClean !== pTeamClean) return false;
        }
        if (d.sessionIds && d.sessionIds.includes(s.id)) return true;
        if ((d as any).linkedSessionIds && (d as any).linkedSessionIds.includes(s.id)) return true;
        if (s.periodizationLink) {
          if (s.periodizationLink.dayId && s.periodizationLink.dayId === d.id) return true;
          if (s.periodizationLink.weekId === week.id && s.periodizationLink.dayName === d.dayName) return true;
          if (s.periodizationLink.weekNumber === week.weekNumber && s.periodizationLink.dayName === d.dayName) return true;
        }
        if (d.date && s.date && d.date === s.date) return true;
        if (dayCalcDate && s.date && dayCalcDate === s.date) return true;
        return false;
      });
      daySessionsMap.set(d.id, matchingSessions);
    }

    // 3. Shift the days in copy
    const copy = [...currentDays];
    const [movedDay] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, movedDay);

    // 4. Update the training days array: each day takes the weekday name and date of its new column
    const updated = copy.map((d, i) => {
      const newDayName = columnDayNames[i] || GERMAN_WEEKDAY_NAMES[i % 7] || d.dayName;
      const newDate = columnDates[i] || d.date;
      const existingLinked = daySessionsMap.get(d.id) || [];
      const mergedSessionIds = Array.from(new Set([...(d.sessionIds || []), ...existingLinked.map(s => s.id)]));
      return {
        ...d,
        dayName: newDayName,
        date: newDate,
        sessionIds: mergedSessionIds
      };
    });

    // 5. Update local state and parent state
    onUpdateWeek(week.id, { trainingDays: updated });
    setActiveDayIndex(toIdx);

    // 6. Update sessions in Firestore for all days in the week whose position changed
    for (let i = 0; i < copy.length; i++) {
      const origDay = copy[i];
      const updatedDay = updated[i];
      const oldDayName = origDay.dayName;
      const newDayName = updatedDay.dayName;
      const newDate = updatedDay.date;
      const sessions = daySessionsMap.get(origDay.id) || [];

      if (sessions.length > 0) {
        for (const s of sessions) {
          const sessionUpdates: any = {};
          if (newDate) {
            sessionUpdates.date = newDate;
          }
          sessionUpdates["periodizationLink.dayId"] = updatedDay.id;
          sessionUpdates["periodizationLink.dayName"] = newDayName;
          sessionUpdates["periodizationLink.weekId"] = week.id;
          sessionUpdates["periodizationLink.weekNumber"] = week.weekNumber;
          if (planId) {
            sessionUpdates["periodizationLink.planId"] = planId;
          }
          if (calculatedIsoKw) {
            sessionUpdates["periodizationLink.calendarWeek"] = String(calculatedIsoKw);
          } else if (week.calendarWeek) {
            sessionUpdates["periodizationLink.calendarWeek"] = String(week.calendarWeek);
          }

          if (s.title && s.title.startsWith(`${oldDayName} – `)) {
            sessionUpdates.title = `${newDayName} – ${s.title.substring(oldDayName.length + 3)}`;
          }

          try {
            await updateSession(s.id, sessionUpdates);
          } catch (err) {
            console.error(`Error updating session ${s.id} on day reorder:`, err);
          }
        }

        try {
          await syncPeriodizationDayToSessions(updatedDay, week, planTeam, {
            previousDayName: oldDayName,
            targetDate: newDate,
            planId: planId
          });
        } catch (err) {
          console.error("Error syncing periodization day to sessions on reorder:", err);
        }
      }
    }
  };

  // Generic helper to update a day's fields and immediately sync linked sessions in Firestore
  const handleUpdateDay = (idx: number, updates: Partial<WeeklyTrainingDay>) => {
    const copy = [...currentDays];
    if (!copy[idx]) return;

    const isFreiType = updates.type === "rest";
    const isFreiFunction = updates.dayFunction && (
      updates.dayFunction.trim().toLowerCase() === "frei" ||
      updates.dayFunction.trim().toLowerCase() === "frei / regeneration" ||
      updates.dayFunction.trim().toLowerCase() === "ruhetag / frei" ||
      updates.dayFunction.trim().toLowerCase() === "spielfrei" ||
      updates.dayFunction.trim().toLowerCase() === "ruhetag"
    );

    if (isFreiType) {
      updates.dayFunction = "";
      updates.mdType = "";
      updates.learningGoal = "";
      updates.dailyGoal = "";
      updates.focus = "";
      updates.notes = "";
      updates.gamePhase = "";
      updates.principle = "";
      updates.methodology = "";
      updates.individualization = "";
      updates.intensity = "" as any;
      updates.cognitiveLoad = "" as any;
      updates.videoInput = "";
      updates.coachTeam = "";
      updates.athletics = "";
      updates.specialistInput = "";
      updates.specialistCoach = "";
      updates.goalkeeper = "";
      updates.playerCount = "";
      updates.pitch = "";
      updates.durationMinutes = 0;
    } else if (isFreiFunction) {
      updates.type = "rest";
      updates.learningGoal = "";
      updates.dailyGoal = "";
      updates.focus = "";
      updates.notes = "";
      updates.gamePhase = "";
      updates.principle = "";
      updates.methodology = "";
      updates.individualization = "";
      updates.intensity = "" as any;
      updates.cognitiveLoad = "" as any;
      updates.videoInput = "";
      updates.coachTeam = "";
      updates.athletics = "";
      updates.specialistInput = "";
      updates.specialistCoach = "";
      updates.goalkeeper = "";
      updates.playerCount = "";
      updates.pitch = "";
      updates.durationMinutes = 0;
    }

    const matchingSessions = getDaySessions(copy[idx]);
    const mergedSessionIds = Array.from(new Set([...(copy[idx].sessionIds || []), ...matchingSessions.map(s => s.id)]));
    const updatedDay = { ...copy[idx], sessionIds: mergedSessionIds, ...updates };
    copy[idx] = updatedDay;
    onUpdateWeek(week.id, { trainingDays: copy });
    if (updatedDay.sessionIds && updatedDay.sessionIds.length > 0) {
      syncPeriodizationDayToSessions(updatedDay, week, planTeam, {
        planId: planId,
        targetDate: updatedDay.date
      });
      // If date was updated, explicitly update session dates as well
      if (updates.date) {
        for (const s of matchingSessions) {
          updateSession(s.id, { date: updates.date }).catch(err => {
            console.error(`Error updating session date for ${s.id}:`, err);
          });
        }
      }
    }
  };

  // Helper to change or toggle a day type
  const handleUpdateDayType = (idx: number, newType: "training" | "match" | "rest") => {
    const copy = [...currentDays];
    if (!copy[idx]) return;
    let updatedDay = { ...copy[idx], type: newType };
    if (newType === "rest") {
      // Clear all further input fields when "Frei" is selected
      updatedDay.dayFunction = "";
      updatedDay.mdType = "";
      updatedDay.focus = "";
      updatedDay.learningGoal = "";
      updatedDay.dailyGoal = "";
      updatedDay.gamePhase = "";
      updatedDay.principle = "";
      updatedDay.methodology = "";
      updatedDay.individualization = "";
      updatedDay.intensity = "" as any;
      updatedDay.cognitiveLoad = "" as any;
      updatedDay.videoInput = "";
      updatedDay.coachTeam = "";
      updatedDay.athletics = "";
      updatedDay.specialistInput = "";
      updatedDay.specialistCoach = "";
      updatedDay.goalkeeper = "";
      updatedDay.playerCount = "";
      updatedDay.pitch = "";
      updatedDay.durationMinutes = 0;
      updatedDay.notes = "";
    } else if (newType === "match") {
      if (!updatedDay.dayFunction || updatedDay.dayFunction.includes("Entwickeln") || updatedDay.dayFunction.includes("Regeneration")) {
        updatedDay.dayFunction = "Matchday (Wettkampf)";
      }
      updatedDay.intensity = "High";
    } else if (newType === "training") {
      if (!updatedDay.dayFunction || updatedDay.dayFunction === "Regeneration / Ruhetag" || updatedDay.dayFunction === "Matchday (Wettkampf)") {
        updatedDay.dayFunction = "Entwickeln (Schwerpunkt)";
      }
      if (updatedDay.intensity === "Recovery" || !updatedDay.intensity) {
        updatedDay.intensity = "Medium";
      }
      if (!updatedDay.durationMinutes) {
        updatedDay.durationMinutes = 90;
      }
    }
    copy[idx] = updatedDay;
    onUpdateWeek(week.id, { trainingDays: copy });
    if (updatedDay.sessionIds && updatedDay.sessionIds.length > 0) {
      syncPeriodizationDayToSessions(updatedDay, week, planTeam);
    }
  };

  const handleCycleDayType = (idx: number, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const current = currentDays[idx]?.type || "training";
    const nextType: "training" | "match" | "rest" =
      current === "training" ? "match" : current === "match" ? "rest" : "training";
    handleUpdateDayType(idx, nextType);
  };

  // Helper to delete a day (reliably working in iframe; weekday remains in the same column and rest shifts)
  const handleDeleteDay = async (idx: number, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const day = currentDays[idx];
    if (!day) return;

    const columnDayNames = currentDays.map(d => d.dayName);
    const columnDates: string[] = currentDays.map((_, colIdx) => {
      const colWeekday = columnDayNames[colIdx] || GERMAN_WEEKDAY_NAMES[colIdx % 7] || "Montag";
      if (planStartDate && week.weekNumber) {
        const calc = getCalculatedDateForDayLocal(planStartDate, week.weekNumber, colWeekday);
        if (calc) return calc;
      }
      for (const d of currentDays) {
        if (d.date && /^\d{4}-\d{2}-\d{2}$/.test(d.date)) {
          const dObj = new Date(d.date);
          if (!isNaN(dObj.getTime())) {
            const dayOfWeek = dObj.getDay();
            const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
            const monday = new Date(dObj);
            monday.setDate(dObj.getDate() + mondayOffset);
            const target = new Date(monday);
            target.setDate(monday.getDate() + colIdx);
            return target.toISOString().split("T")[0];
          }
        }
      }
      return currentDays[colIdx]?.date || "";
    });

    const daySessionsMap = new Map<string, TrainingSession[]>();
    for (const d of currentDays) {
      const dayCalcDate = getCalculatedDateForDayLocal(planStartDate, week.weekNumber, d.dayName);
      const matchingSessions = (allSessions || []).filter(s => {
        if (planTeam && planTeam.trim() !== "" && planTeam.toLowerCase() !== "all") {
          const pTeamClean = planTeam.trim().toLowerCase();
          const sTeamClean = (s.team || "").trim().toLowerCase();
          if (sTeamClean !== pTeamClean) return false;
        }
        if (d.sessionIds && d.sessionIds.includes(s.id)) return true;
        if ((d as any).linkedSessionIds && (d as any).linkedSessionIds.includes(s.id)) return true;
        if (s.periodizationLink) {
          if (s.periodizationLink.dayId && s.periodizationLink.dayId === d.id) return true;
          if (s.periodizationLink.weekId === week.id && s.periodizationLink.dayName === d.dayName) return true;
          if (s.periodizationLink.weekNumber === week.weekNumber && s.periodizationLink.dayName === d.dayName) return true;
        }
        if (d.date && s.date && d.date === s.date) return true;
        if (dayCalcDate && s.date && dayCalcDate === s.date) return true;
        return false;
      });
      daySessionsMap.set(d.id, matchingSessions);
    }

    const shifted = currentDays.filter((_, i) => i !== idx);

    // Keep the weekday name in the same column position and shift the rest of the column data
    const updated = shifted.map((d, i) => {
      const newDayName = columnDayNames[i] || GERMAN_WEEKDAY_NAMES[i % 7] || d.dayName;
      const newDate = columnDates[i] || d.date;
      const existingLinked = daySessionsMap.get(d.id) || [];
      const mergedSessionIds = Array.from(new Set([...(d.sessionIds || []), ...existingLinked.map(s => s.id)]));
      return {
        ...d,
        dayName: newDayName,
        date: newDate,
        sessionIds: mergedSessionIds
      };
    });

    onUpdateWeek(week.id, { trainingDays: updated });
    if (activeDayIndex >= updated.length) {
      setActiveDayIndex(Math.max(0, updated.length - 1));
    }

    for (let i = idx; i < updated.length; i++) {
      const origDay = shifted[i];
      const updatedDay = updated[i];
      const oldDayName = origDay.dayName;
      const newDayName = updatedDay.dayName;
      const newDate = updatedDay.date;
      const sessions = daySessionsMap.get(origDay.id) || [];

      if (sessions.length > 0) {
        for (const s of sessions) {
          const sessionUpdates: any = {};
          if (newDate) sessionUpdates.date = newDate;
          sessionUpdates["periodizationLink.dayId"] = updatedDay.id;
          sessionUpdates["periodizationLink.dayName"] = newDayName;
          sessionUpdates["periodizationLink.weekId"] = week.id;
          sessionUpdates["periodizationLink.weekNumber"] = week.weekNumber;
          if (planId) sessionUpdates["periodizationLink.planId"] = planId;
          if (s.title && s.title.startsWith(`${oldDayName} – `)) {
            sessionUpdates.title = `${newDayName} – ${s.title.substring(oldDayName.length + 3)}`;
          }
          try {
            await updateSession(s.id, sessionUpdates);
          } catch (err) {
            console.error(`Error updating session ${s.id} on day delete:`, err);
          }
        }
        try {
          await syncPeriodizationDayToSessions(updatedDay, week, planTeam, {
            previousDayName: oldDayName,
            targetDate: newDate,
            planId: planId
          });
        } catch (err) {
          console.error("Error syncing periodization day to sessions on day delete:", err);
        }
      }
    }
  };

  // Quick Custom Template Save & Load State
  const [isSaveCustomTemplateOpen, setIsSaveCustomTemplateOpen] = useState(false);
  const [saveTemplateName, setSaveTemplateName] = useState("");
  const [saveTemplateDesc, setSaveTemplateDesc] = useState("");
  const [saveAsPlanDefault, setSaveAsPlanDefault] = useState(true);

  const [isLoadTemplateDialogOpen, setIsLoadTemplateDialogOpen] = useState(false);
  const [loadTemplateFilterTab, setLoadTemplateFilterTab] = useState<"all" | "custom" | "builtin">("all");
  const [templateSearchQuery, setTemplateSearchQuery] = useState("");
  const [localCustomTemplates, setLocalCustomTemplates] = useState<CustomWeeklyTemplate[]>([]);
  const [deletedTemplateIds, setDeletedTemplateIds] = useState<string[]>([]);
  const [templateToast, setTemplateToast] = useState<string | null>(null);

  // Read locally stored custom templates from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem("nlz_custom_weekly_templates");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setLocalCustomTemplates(parsed);
        }
      }
    } catch (e) {
      console.warn("Could not read local custom templates", e);
    }
  }, [isLoadTemplateDialogOpen, isSaveCustomTemplateOpen]);

  const showTemplateToast = (msg: string) => {
    setTemplateToast(msg);
    setTimeout(() => {
      setTemplateToast(null);
    }, 4500);
  };

  // Combine custom templates from periodization plan and local storage
  const allAvailableCustomTemplates = useMemo(() => {
    const fromPlan = (customWeeklyTemplates || []).filter(
      (t) => !deletedTemplateIds.includes(t.id) && !deletedTemplateIds.includes(t.name.toLowerCase())
    );
    const fromLocal = (localCustomTemplates || []).filter(
      (t) => !deletedTemplateIds.includes(t.id) && !deletedTemplateIds.includes(t.name.toLowerCase())
    );
    const combined = [...fromPlan];
    fromLocal.forEach((lt) => {
      if (!combined.some((c) => c.id === lt.id || c.name.toLowerCase() === lt.name.toLowerCase())) {
        combined.push(lt);
      }
    });
    return combined;
  }, [customWeeklyTemplates, localCustomTemplates, deletedTemplateIds]);

  // Execute Save Template
  const handleExecuteSaveCustomTemplate = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedName = saveTemplateName.trim();
    if (!trimmedName) {
      alert("Bitte gib einen Namen für die Vorlage ein.");
      return;
    }

    const newTemplate: CustomWeeklyTemplate = {
      id: `tmpl-${Date.now()}`,
      name: trimmedName,
      description: saveTemplateDesc.trim() || undefined,
      days: JSON.parse(JSON.stringify(currentDays)),
      createdAt: Date.now()
    };

    // 1. Save named template to cloud / parent
    if (onSaveNamedTemplate) {
      onSaveNamedTemplate(trimmedName, saveTemplateDesc.trim(), currentDays);
    }

    // 2. Set as plan default if checked
    if (saveAsPlanDefault && onSaveAsDefaultTemplate) {
      onSaveAsDefaultTemplate(currentDays);
    }

    // 3. Persist into localStorage
    try {
      const existing = localCustomTemplates.filter((t) => t.name.toLowerCase() !== trimmedName.toLowerCase());
      const updated = [newTemplate, ...existing];
      setLocalCustomTemplates(updated);
      localStorage.setItem("nlz_custom_weekly_templates", JSON.stringify(updated));
    } catch (err) {
      console.warn("Could not save custom template to localStorage", err);
    }

    showTemplateToast(`✓ Vorlage "${trimmedName}" erfolgreich gespeichert!`);
    setIsSaveCustomTemplateOpen(false);
    setSaveTemplateName("");
    setSaveTemplateDesc("");
  };

  // Apply template directly to current week
  const handleApplyTemplateDirectly = (templateDays: WeeklyTrainingDay[], templateName: string) => {
    const templated = templateDays.map((tDay, i) => {
      const existingDay = currentDays[i];
      return {
        ...tDay,
        id: existingDay?.id || `day-${Date.now()}-${i}`,
        dayName: tDay.dayName || existingDay?.dayName || `Tag ${i + 1}`,
        date: existingDay?.date || tDay.date,
        sessionIds: existingDay?.sessionIds || []
      };
    });

    onUpdateWeek(week.id, { trainingDays: templated });
    showTemplateToast(`✓ Vorlage "${templateName}" in KW ${calculatedIsoKw || week.calendarWeek || week.weekNumber} geladen!`);
    setIsLoadTemplateDialogOpen(false);
  };

  // Apply template to subsequent weeks
  const handleApplyTemplateToSubsequentWeeks = (templateDays: WeeklyTrainingDay[], templateName: string) => {
    const subsequentWeeks = allWeeks.filter((w) => w.weekNumber > week.weekNumber);
    const targetIds = subsequentWeeks.map((w) => w.id);

    const templatedCurrent = templateDays.map((tDay, i) => {
      const existingDay = currentDays[i];
      return {
        ...tDay,
        id: existingDay?.id || `day-${Date.now()}-${i}`,
        dayName: tDay.dayName || existingDay?.dayName || `Tag ${i + 1}`,
        date: existingDay?.date || tDay.date,
        sessionIds: existingDay?.sessionIds || []
      };
    });
    onUpdateWeek(week.id, { trainingDays: templatedCurrent });

    if (onApplyToWeeks) {
      onApplyToWeeks(targetIds, templateDays);
    } else {
      subsequentWeeks.forEach((sw) => {
        const templated = templateDays.map((d, i) => ({
          ...d,
          id: `day-${Date.now()}-${sw.weekNumber}-${i}`,
          sessionIds: []
        }));
        onUpdateWeek(sw.id, { trainingDays: templated });
      });
    }

    showTemplateToast(`✓ Vorlage "${templateName}" auf aktuelle Woche und ${subsequentWeeks.length} Folgewochen übertragen!`);
    setIsLoadTemplateDialogOpen(false);
  };

  // Delete a custom template
  const handleDeleteCustomTemplateDirectly = (templateId: string, templateName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    
    // Mark as deleted in local component state immediately
    setDeletedTemplateIds((prev) => [...prev, templateId, templateName.toLowerCase()]);

    // Notify parent to delete from plan / cloud
    if (onDeleteNamedTemplate) {
      onDeleteNamedTemplate(templateId);
    }

    // Remove from localStorage
    try {
      const updated = localCustomTemplates.filter(
        (t) => t.id !== templateId && t.name.toLowerCase() !== templateName.toLowerCase()
      );
      setLocalCustomTemplates(updated);
      localStorage.setItem("nlz_custom_weekly_templates", JSON.stringify(updated));
    } catch (err) {
      console.warn("Could not delete custom template from localStorage", err);
    }

    showTemplateToast(`✓ Vorlage "${templateName}" gelöscht.`);
  };

  // Helper to reliably find all sessions linked to a specific day (restricted to planTeam if specified)
  const getDaySessions = (day: WeeklyTrainingDay) => {
    const calcDate = getCalculatedDateForDayLocal(planStartDate, week.weekNumber, day.dayName);
    return (allSessions || []).filter(s => {
      // Team filter: If the periodization plan has a specific team, only link/show sessions of this team
      if (planTeam && planTeam.trim() !== "" && planTeam.toLowerCase() !== "all") {
        const pTeamClean = planTeam.trim().toLowerCase();
        const sTeamClean = (s.team || "").trim().toLowerCase();
        if (sTeamClean !== pTeamClean) {
          return false;
        }
      }
      if (day.sessionIds && day.sessionIds.includes(s.id)) return true;
      if ((day as any).linkedSessionIds && (day as any).linkedSessionIds.includes(s.id)) return true;
      if (s.periodizationLink) {
        if (s.periodizationLink.dayId && s.periodizationLink.dayId === day.id) return true;
        if (s.periodizationLink.weekId === week.id && s.periodizationLink.dayName === day.dayName) return true;
        if (s.periodizationLink.weekNumber === week.weekNumber && s.periodizationLink.dayName === day.dayName) return true;
      }
      if (day.date && s.date && day.date === s.date) return true;
      if (calcDate && s.date && calcDate === s.date) return true;
      return false;
    });
  };

  // Date and KW Calculations
  const mondayDate = useMemo(() => getCalculatedDateForDayLocal(planStartDate, week.weekNumber, "Montag"), [planStartDate, week.weekNumber]);
  const sundayDate = useMemo(() => getCalculatedDateForDayLocal(planStartDate, week.weekNumber, "Sonntag"), [planStartDate, week.weekNumber]);
  const calculatedIsoKw = useMemo(() => getISOWeekNumberLocal(mondayDate), [mondayDate]);
  const todayRealKw = useMemo(() => getTodayISOWeek(), []);
  const isCurrentTodayWeek = calculatedIsoKw === todayRealKw;

  const handleOpenSession = (s: TrainingSession) => {
    // Find matching day in this week if any
    const matchingDay = (week.trainingDays || []).find((d) => 
      (d.sessionIds && d.sessionIds.includes(s.id)) ||
      ((d as any).linkedSessionIds && (d as any).linkedSessionIds.includes(s.id)) ||
      (s.periodizationLink && (s.periodizationLink.dayId === d.id || s.periodizationLink.dayName === d.dayName)) ||
      (d.date && s.date && d.date === s.date)
    );
    const enrichedSession: TrainingSession = matchingDay ? {
      ...s,
      dayFunction: s.dayFunction || matchingDay.dayFunction,
      learningGoal: s.learningGoal || matchingDay.learningGoal || (matchingDay as any).dailyGoal || (matchingDay as any).focus || week.learningGoal || week.tacticalFocus,
      gamePhase: s.gamePhase || matchingDay.gamePhase || week.gamePhase,
      principle: s.principle || matchingDay.principle || week.principle || (Array.isArray(week.weeklyGoalDetails?.principles) ? week.weeklyGoalDetails.principles.join(", ") : undefined),
      methodology: s.methodology || matchingDay.methodology || week.methodology,
      intensity: s.intensity || matchingDay.intensity,
      cognitiveLoad: s.cognitiveLoad || matchingDay.cognitiveLoad,
      videoInput: s.videoInput || matchingDay.videoInput,
      coachTeam: s.coachTeam || matchingDay.coachTeam,
      athletics: s.athletics || matchingDay.athletics || (matchingDay as any).specialistInput,
      goalkeeper: s.goalkeeper || matchingDay.goalkeeper,
      playerCount: s.playerCount || matchingDay.playerCount,
      pitch: s.pitch || matchingDay.pitch,
      durationMinutes: s.durationMinutes || matchingDay.durationMinutes || 90,
      periodizationLink: s.periodizationLink || {
        planId: planId || "",
        weekId: week.id,
        dayId: matchingDay.id,
        weekNumber: week.weekNumber,
        calendarWeek: calculatedIsoKw ? String(calculatedIsoKw) : (week.calendarWeek ? String(week.calendarWeek) : undefined),
        dayName: matchingDay.dayName
      }
    } : {
      ...s,
      periodizationLink: s.periodizationLink || {
        planId: planId || "",
        weekId: week.id,
        weekNumber: week.weekNumber,
        calendarWeek: calculatedIsoKw ? String(calculatedIsoKw) : (week.calendarWeek ? String(week.calendarWeek) : undefined)
      }
    };
    setViewingSession(enrichedSession);
    if (onViewSession) {
      onViewSession(enrichedSession);
    }
  };

  // Previous and next week navigation
  const currentIndex = allWeeks.findIndex((w) => w.id === week.id);
  const prevWeek = currentIndex > 0 ? allWeeks[currentIndex - 1] : null;
  const nextWeek = currentIndex >= 0 && currentIndex < allWeeks.length - 1 ? allWeeks[currentIndex + 1] : null;

  const formatShortDate = (dStr: string) => {
    if (!dStr) return "";
    const parts = dStr.split("-");
    if (parts.length === 3) return `${parts[2]}.${parts[1]}.`;
    return dStr;
  };

  // Helper defaults
  const currentReview = week.matchdayReview || {
    lastMatch: "",
    teamConfirmed: "",
    teamNeedsImprovement: "",
    teamActions: "",
    individualInsights: []
  };

  const currentGoalDetails = week.weeklyGoalDetails || {
    goalDescription: week.learningGoal || week.tacticalFocus || "",
    gamePhase: week.gamePhase || "",
    subPhase: "",
    principles: week.principle ? [week.principle] : [],
    reasons: ["Ausbildungsplanung (Rahmentrainingsplan)", "Erkenntnis letzter Matchday"]
  };

  const currentIndividuals = week.individualDevelopment || [];
  const currentSpecialists = week.specialistCoaches || DEFAULT_SPECIALISTS.map((s, idx) => ({ id: `spec-${idx}`, ...s }));
  const currentDays = useMemo(() => {
    if (week.trainingDays && week.trainingDays.length > 0) {
      return week.trainingDays;
    }
    return DEFAULT_COCKPIT_DAYS.map((d, idx) => ({
      ...d,
      id: `day-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`
    }));
  }, [week.trainingDays]);

  // Ensure new/empty weeks automatically receive and store the 7 days (Montag - Sonntag)
  useEffect(() => {
    if (!week.trainingDays || week.trainingDays.length === 0) {
      onUpdateWeek(week.id, { trainingDays: currentDays });
    }
  }, [week.id, week.trainingDays, currentDays, onUpdateWeek]);
  const currentTransfer = week.nextMatchdayTransfer || {
    nextMatch: "",
    matchdayDate: "",
    transferGoal: "",
    opponentDemands: ""
  };
  const currentExemplary = week.exemplaryExercise || {
    exerciseId: "",
    title: "",
    goal: "",
    organization: "",
    pitchDimensions: "70m x 55m",
    coachingPoints: "",
    successCriteria: "",
    notes: ""
  };

  const selectedExemplaryExercise = useMemo(() => {
    if (!currentExemplary.exerciseId) return null;
    return allExercises.find(ex => ex.id === currentExemplary.exerciseId) || null;
  }, [currentExemplary.exerciseId, allExercises]);

  const exemplaryImages = useMemo(() => {
    const images: { src: string; label: string }[] = [];
    if (selectedExemplaryExercise) {
      if (selectedExemplaryExercise.frames && selectedExemplaryExercise.frames.length > 0) {
        selectedExemplaryExercise.frames.forEach((f, idx) => {
          const src = f.imageCropped || f.image;
          if (src && !images.some(img => img.src === src)) {
            images.push({ src, label: `Bild ${idx + 1}` });
          }
        });
      }
      if (images.length === 0) {
        const src = selectedExemplaryExercise.imageCropped || selectedExemplaryExercise.image;
        if (src) images.push({ src, label: "Taktikskizze" });
      }
    } else if (currentExemplary.imageUrl) {
      images.push({ src: currentExemplary.imageUrl, label: "Taktikskizze" });
    }
    return images;
  }, [selectedExemplaryExercise, currentExemplary.imageUrl]);
  const currentEvaluation = week.matchdayEvaluation || {
    developedSuccesses: "",
    matchdayRecognition: "",
    openTopics: "",
    notes: ""
  };

  const matchedPhase = useMemo(() => {
    return planPhases.find(p => week.weekNumber >= p.startWeek && week.weekNumber <= p.endWeek);
  }, [planPhases, week.weekNumber]);

  const handleTriggerSave = async () => {
    if (onSavePlan) {
      await onSavePlan();
      setIsSavedFeedback(true);
      setTimeout(() => setIsSavedFeedback(false), 2500);
    }
  };

  const handleLoadNLZTemplateDemo = () => {
    const demoDays: WeeklyTrainingDay[] = [
      {
        id: `day-${Date.now()}-1`,
        dayName: "Montag",
        type: "rest",
        dayFunction: "Regeneration / Ruhetag",
        focus: "Regeneration & Match-Analyse",
        learningGoal: "Körperliche Regeneration & Vororientierung bei Balleroberung",
        gamePhase: "Regeneration / Analyse",
        principle: "Raumkontrolle & Kompaktheit",
        methodology: "Analytisch (Drills / Abläufe)",
        intensity: "Low",
        cognitiveLoad: "Niedrig",
        videoInput: "Matchday-Rückblick (10 Min.)",
        specialistInput: "Athletik: Mobility & Auslaufen",
        durationMinutes: 60,
        notes: "Auslaufen, Mobilität & Video-Rückblick auf das vergangene Spiel"
      },
      {
        id: `day-${Date.now()}-2`,
        dayName: "Dienstag",
        type: "training",
        dayFunction: "Entwickeln (Schwerpunkt)",
        focus: "Pressingauslöser & geschlossener Zugriff",
        learningGoal: "Bogenförmiges Anlaufen der Stürmer & Schließen der Passwege",
        gamePhase: "2. Umschalten nach Ballverlust (Gegenpressing)",
        principle: "Gegenpressing & Sofortiger Zugriff (3-Sekunden-Regel)",
        methodology: "Spielform (Überzahl / Unterzahl)",
        intensity: "High",
        cognitiveLoad: "Hoch",
        videoInput: "Pressingauslöser Clips (5 Min.)",
        specialistInput: "TW: Raumverteidigung bei langen Bällen",
        durationMinutes: 90,
        notes: "6v6+2 auf 4 Minitore, Umschalten nach Ballverlust in 3 Sek."
      },
      {
        id: `day-${Date.now()}-3`,
        dayName: "Mittwoch",
        type: "training",
        dayFunction: "Individualisieren / Aktivieren",
        focus: "Athletik & Individuelle Positionsschulung",
        learningGoal: "Individuelle Technik unter Zeit- und Raumdruck",
        gamePhase: "1. Ballbesitz (Spielaufbau / eigen)",
        principle: "Positionsspiel (Dreiecks- & Rautenspiel)",
        methodology: "Übungsform (Technik / Passfolge)",
        intensity: "High",
        cognitiveLoad: "Mittel",
        videoInput: "-",
        specialistInput: "Athletik: Schnelligkeits-Sprintparcours",
        durationMinutes: 90,
        notes: "Athletischer Reiz, Positionsgruppen & individuelle Schwerpunkte"
      },
      {
        id: `day-${Date.now()}-4`,
        dayName: "Donnerstag",
        type: "training",
        dayFunction: "Vertiefen & Belasten (Großfeld)",
        focus: "Kettenverschieben & Matchsimulation",
        learningGoal: "Kompaktes Verschieben der Kette & Restabsicherung im Großfeld",
        gamePhase: "3. Organisierte Verteidigung (Gegner Ball)",
        principle: "Raumkontrolle & Kompaktheit",
        methodology: "Match-Simulation (11v11 / 9v9)",
        intensity: "High",
        cognitiveLoad: "Hoch",
        videoInput: "-",
        specialistInput: "TW: Integration ins Positionsspiel",
        durationMinutes: 95,
        notes: "11v11 über 70m x 55m, Coaching auf Anlaufwinkel der Flügelstürmer"
      },
      {
        id: `day-${Date.now()}-5`,
        dayName: "Freitag",
        type: "training",
        dayFunction: "Stabilisieren & Vorbereiten (Abschluss)",
        focus: "Standards & Frische vor Matchday",
        learningGoal: "Standardsituationen & Torabschluss nach Verlagerung",
        gamePhase: "Standardsituationen (Offensiv / Defensiv)",
        principle: "Boxbesetzung & Zweite Bälle",
        methodology: "Übungsform (Technik / Passfolge)",
        intensity: "Low",
        cognitiveLoad: "Mittel",
        videoInput: "Gegner-Standards (5 Min.)",
        specialistInput: "TW: Ecken & Freistöße",
        durationMinutes: 75,
        notes: "Torschuss-Wettbewerb, Eckballvarianten, Spritzigkeit"
      },
      {
        id: `day-${Date.now()}-6`,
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
        videoInput: "-",
        specialistInput: "-",
        durationMinutes: 45,
        notes: "Optionale Aktivierung oder Ruhetag vor dem Spieltag"
      },
      {
        id: `day-${Date.now()}-7`,
        dayName: "Sonntag",
        type: "match",
        dayFunction: "Matchday (Wettkampf)",
        focus: "Matchday (Wettkampf)",
        learningGoal: "Umsetzung der Pressing- und Umschaltprinzipien unter Wettkampfdruck",
        gamePhase: "2. Umschalten nach Ballverlust (Gegenpressing)",
        principle: "Pressingfallen stellen & Nachrücken",
        methodology: "Match-Simulation (11v11 / 9v9)",
        intensity: "High",
        cognitiveLoad: "Hoch",
        videoInput: "Matchplan & Kabinenansprache",
        specialistInput: "Alle Spezialtrainer im Coaching",
        durationMinutes: 90,
        notes: "Meisterschaftsspiel! Treffpunkt 75 Min. vor Anpfiff."
      }
    ];

    onUpdateWeek(week.id, {
      clubName: "NLZ EMSLAND / SV MEPPEN",
      motto: "WIR ENTWICKELN PERSÖNLICHKEITEN UND SPIELER.",
      headCoach: "Trainerteam NLZ Emsland",
      learningGoal: "Pressingauslöser frühzeitig erkennen & geschlossen anlaufen",
      tacticalFocus: "Hohes Angriffspressing & Kompaktes Kettenverschieben",
      technicalFocus: "Vororientierung vor Ballannahme & Passschärfe",
      gamePhase: "2. Umschalten nach Ballverlust (Gegenpressing)",
      principle: "Gegenpressing & Sofortiger Zugriff (3-Sekunden-Regel)",
      methodology: "Spielform (Positionsspiel / Rondo)",
      matchdayReview: {
        lastMatch: `${planTeam || "U17"} vs. Hamburger SV 1:2`,
        teamConfirmed: "• Hohe Laufbereitschaft im Mittelfeldzentrum\n• Schnelles Umschalten nach Ballverlust in eigener Hälfte",
        teamNeedsImprovement: "• Zu späte Reaktion bei gegnerischem Rückpass auf Innenverteidiger\n• Einzelaktionen im Pressing ohne Nachrücken der Kette",
        teamActions: "• Klare visuelle Auslöser trainieren (Rückpass, offene Ballführung)\n• Kette muss im Moment des Anlaufens 10m vorschieben",
        individualInsights: [
          {
            id: "ins-1",
            playerOrGroup: "Zentrales Mittelfeld (6er/8er)",
            observation: "Gute Zweikampfführung, aber zu große Abstände zur Kette.",
            need: "Kompaktheit & Zwischenraumkontrolle",
            consequence: "Video-Coaching & Rondo-Sonderaufgabe am Dienstag"
          },
          {
            id: "ins-2",
            playerOrGroup: "Flügelstürmer (7 / 11)",
            observation: "Haben Rückpass des Keepers nicht als Pressingauslöser genutzt.",
            need: "Bogenförmiges Anlaufen & Passweg nach außen zustellen",
            consequence: "Individuelle Anlaufübungen am Dienstag"
          }
        ]
      },
      weeklyGoalDetails: {
        goalDescription: "Am Ende der Woche sollen unsere Spieler besser in der Lage sein, Pressingauslöser gemeinsam zu erkennen, das Pressing geschlossen zu starten und den Gegner im vorbereiteten Halbraum zur Balleroberung zu stellen.",
        gamePhase: "2. Umschalten nach Ballverlust (Gegenpressing)",
        subPhase: "Hohes Angriffspressing & Vororientierung",
        principles: ["Gegenpressing & Sofortiger Zugriff (3-Sekunden-Regel)", "Pressingfallen stellen & Nachrücken", "Raumkontrolle & Kompaktheit"],
        reasons: ["Ausbildungsplanung (Rahmentrainingsplan)", "Erkenntnis letzter Matchday", "Entwicklungsbedarf Mannschaft"]
      },
      individualDevelopment: [
        {
          id: "ind-1",
          playerOrGroup: "M. Jansen (8)",
          target: "Vororientierung & Schulterblick vor Ballannahme",
          measure: "Sonderregel im Rondo (1 Kontakt nach Farbsignal)",
          responsible: "Co-Trainer",
          timing: "Di & Mi"
        },
        {
          id: "ind-2",
          playerOrGroup: "L. Meier (TW)",
          target: "Aktives Mitspielen 20m vor dem Tor",
          measure: "Einbindung in 11v11 als freier Anspieler",
          responsible: "TW-Trainer",
          timing: "Mi & Do"
        }
      ],
      specialistCoaches: DEFAULT_SPECIALISTS.map((s, idx) => ({ id: `spec-${idx}`, ...s })),
      nextMatchdayTransfer: {
        nextMatch: `${planTeam || "U17"} vs. VfB Oldenburg`,
        matchdayDate: "Samstag, 14:00 Uhr",
        transferGoal: "Wir erkennen mindestens 5 Pressingauslöser im Spiel und erobern dabei mindestens 2 Bälle im vorderen Drittel.",
        opponentDemands: "Der Gegner spielt mit zwei spielstarken Innenverteidigern und sucht oft den flachen Ball ins Zentrum. Schließen wir das Zentrum, erzwingen wir ungenaue lange Bälle."
      },
      exemplaryExercise: {
        exerciseId: week.exerciseIds?.[0] || "",
        title: "11v11 Pressing-Matchform auf 70m x 55m",
        goal: "Gemeinsames Anlaufen des gegnerischen Spielaufbaus & Ausnutzen von Fehlpässen",
        organization: "11 gegen 11 auf verkleinertem Großfeld (70 x 55m). Markierte Pressingzone an der Mittellinie.",
        pitchDimensions: "70m x 55m",
        coachingPoints: "Stürmer leitet Spielaufbau auf eine Seite. Ballnaher Flügel sprintet an. Sechser schiebt durch.",
        successCriteria: "Ballgewinn innerhalb von 6 Sekunden nach Pressingstart.",
        notes: "Spielzeit: 4 x 6 Min. mit je 2 Min. Coachingpause."
      },
      trainingDays: demoDays
    });
  };

  // PDF Export Handler
  const handleExportPdf = async (exportMode: "full" | "matrix" | "print" = "full") => {
    setShowExportMenu(false);
    if (exportMode === "print") {
      setIsPrintModalOpen(true);
      return;
    }

    const previousViewMode = viewMode;
    try {
      setIsExportingPdf(true);
      setExportProgressText("Vorbereiten...");

      // If in tabs mode and exporting full document, temporarily set to document so all sections exist in DOM
      if (exportMode === "full" && viewMode === "tabs") {
        setViewMode("document");
        // small wait for DOM to re-render
        await new Promise((r) => setTimeout(r, 150));
      }

      const canvasEl = document.getElementById("nlz-printable-canvas");
      if (!canvasEl) {
        throw new Error("Dokument-Canvas konnte nicht gefunden werden.");
      }

      const planKw = calculatedIsoKw || week.calendarWeek || week.weekNumber || "1";
      const teamClean = (planTeam || "U17").replace(/[^a-zA-Z0-9_-]/g, "_");
      const filename = exportMode === "matrix" 
        ? `Wochendramaturgie_Matrix_KW${planKw}_${teamClean}.pdf`
        : `Trainingswochenplan_KW${planKw}_${teamClean}.pdf`;

      await exportElementToPdf(canvasEl, {
        filename,
        orientation: "landscape",
        format: "a4",
        scale: 2,
        onProgress: (status) => setExportProgressText(status)
      });
    } catch (err: any) {
      console.error("PDF export failed:", err);
      alert("Der PDF-Export konnte nicht abgeschlossen werden: " + (err?.message || "Unbekannter Fehler"));
    } finally {
      setIsExportingPdf(false);
      setExportProgressText("");
      if (previousViewMode === "tabs" && exportMode === "full") {
        setViewMode(previousViewMode);
      }
    }
  };

  return (
    <div id="nlz-cockpit-container" className="w-full max-w-full 2xl:max-w-[2200px] mx-auto bg-slate-900/5 min-h-full p-1.5 sm:p-3 md:p-5 lg:p-6 space-y-4 sm:space-y-5 text-left">
      {/* ACTION & VIEW CONTROLS (Floating Header) */}
      {!isSharedView && (
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-2.5 sm:p-3.5 rounded-xl sm:rounded-2xl border border-slate-300 shadow-sm print:hidden">
          <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
            {/* Week & KW Badge */}
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#0b2240] text-white flex flex-col items-center justify-center font-black shadow-md border border-[#163b6d] shrink-0 leading-tight">
              <span className="text-[9px] uppercase tracking-wider text-emerald-400">KW</span>
              <span className="text-xs sm:text-sm font-mono font-black">{calculatedIsoKw || week.calendarWeek || week.weekNumber}</span>
            </div>

            {/* Week Switcher Controls (Prev / Next / Select) */}
            {allWeeks.length > 1 && onSelectWeek && (
              <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={!prevWeek}
                  onClick={() => prevWeek && onSelectWeek(prevWeek.id)}
                  className="h-8 w-8 p-0 text-slate-700 hover:text-slate-900 disabled:opacity-30 rounded-lg cursor-pointer"
                  title={prevWeek ? "Zurück zur vorherigen Kalenderwoche" : "Erste Woche"}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>

                <select
                  value={week.id}
                  onChange={(e) => onSelectWeek(e.target.value)}
                  className="bg-transparent text-xs font-black text-slate-900 px-1.5 py-1 focus:outline-none cursor-pointer"
                >
                  {allWeeks.map((w) => {
                    const mDate = getCalculatedDateForDayLocal(planStartDate, w.weekNumber, "Montag");
                    const kw = getISOWeekNumberLocal(mDate);
                    return (
                      <option key={w.id} value={w.id}>
                        KW {kw || w.calendarWeek || w.weekNumber}
                      </option>
                    );
                  })}
                </select>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={!nextWeek}
                  onClick={() => nextWeek && onSelectWeek(nextWeek.id)}
                  className="h-8 w-8 p-0 text-slate-700 hover:text-slate-900 disabled:opacity-30 rounded-lg cursor-pointer"
                  title={nextWeek ? "Vor zur nächsten Kalenderwoche" : "Letzte Woche"}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-black text-slate-900 tracking-tight">
                  Trainingswochenplan Cockpit
                </h2>
                <Badge className="bg-emerald-100 text-emerald-900 border-emerald-300 font-extrabold text-[10px] px-2 py-0.5">
                  KW {calculatedIsoKw || week.calendarWeek || week.weekNumber}
                </Badge>
                {isCurrentTodayWeek && (
                  <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white font-extrabold text-[10px] px-2 py-0.5 flex items-center gap-1 shadow-2xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-200 animate-ping" />
                    Aktuelle KW (Heute)
                  </Badge>
                )}
                {matchedPhase && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-extrabold bg-blue-50 text-blue-900 border border-blue-200">
                    {matchedPhase.name}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-[11px] sm:text-xs text-slate-500 font-medium truncate">
                <span>NLZ Emsland Vorlage</span>
                {mondayDate && (
                  <span className="text-slate-600 font-bold font-mono">
                    • {formatShortDate(mondayDate)} – {formatShortDate(sundayDate)} (KW {calculatedIsoKw || week.calendarWeek || week.weekNumber})
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* View Switchers & Top Actions */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div className="flex items-center bg-slate-100 p-0.5 sm:p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setViewMode("document")}
                className={`px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  viewMode === "document"
                    ? "bg-[#0b2240] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                📄 <span className="hidden xs:inline">Original </span>Dokument
              </button>
              <button
                type="button"
                onClick={() => setViewMode("matrix")}
                className={`px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  viewMode === "matrix"
                    ? "bg-[#0b2240] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                ⚡ Matrix
              </button>
              <button
                type="button"
                onClick={() => setViewMode("tabs")}
                className={`px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  viewMode === "tabs"
                    ? "bg-[#0b2240] text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                ✏️ Editor
              </button>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLoadNLZTemplateDemo}
              className="text-[11px] sm:text-xs font-extrabold border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 rounded-xl h-8 sm:h-8.5 px-2 sm:px-3 gap-1 cursor-pointer shadow-2xs"
              title="Vollständige NLZ-Musterdaten einsetzen"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden lg:inline">NLZ Muster</span>
            </Button>

            {/* Drucken / Teilen Action & Menu */}
            <div className="relative inline-flex items-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isExportingPdf}
                onClick={() => setIsPrintModalOpen(true)}
                className="text-[11px] sm:text-xs font-bold text-slate-800 border-slate-300 hover:bg-slate-50 rounded-l-xl rounded-r-none h-8 sm:h-8.5 px-2.5 sm:px-3 gap-1.5 cursor-pointer shadow-2xs border-r-0"
                title="Drucken, Teilen & PDF-Export öffnen"
              >
                {isExportingPdf ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 text-emerald-600 animate-spin" />
                    <span className="truncate max-w-[120px] text-emerald-700 font-extrabold">{exportProgressText || "Generiere..."}</span>
                  </>
                ) : (
                  <>
                    <Printer className="w-3.5 h-3.5 text-blue-600" />
                    <span>Drucken / Teilen</span>
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isExportingPdf}
                onClick={() => setShowExportMenu(!showExportMenu)}
                className="text-[11px] sm:text-xs font-bold text-slate-700 border-slate-300 hover:bg-slate-50 rounded-r-xl rounded-l-none h-8 sm:h-8.5 px-1.5 cursor-pointer shadow-2xs"
                title="Weitere Optionen für Druck, Teilen und Export öffnen"
              >
                <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform ${showExportMenu ? "rotate-180" : ""}`} />
              </Button>

              {/* Export & Share Dropdown Menu */}
              {showExportMenu && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setShowExportMenu(false)}
                  />
                  <div className="absolute right-0 top-full mt-1.5 w-72 max-w-[calc(100vw-24px)] bg-white rounded-2xl border border-slate-200 shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150 text-left">
                    <div className="px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-slate-400 border-b border-slate-100 mb-1">
                      Drucken, Teilen & Export
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setShowExportMenu(false);
                        setIsPrintModalOpen(true);
                      }}
                      className="w-full flex items-start gap-2.5 p-2 rounded-xl text-xs font-bold text-slate-800 hover:bg-blue-50 hover:text-blue-900 transition-colors text-left cursor-pointer mb-0.5"
                    >
                      <Printer className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-extrabold flex items-center gap-1.5">
                          <span>Wochenplan drucken</span>
                          <span className="text-[9px] bg-blue-100 text-blue-800 font-extrabold px-1.5 py-0.2 rounded">Modular</span>
                        </div>
                        <div className="text-[10px] text-slate-500 font-normal">Module (A–H) gezielt für Druck & Export auswählen</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowExportMenu(false);
                        handleCopyShareLink();
                        alert("Teilen-Link für diesen Wochenplan wurde in die Zwischenablage kopiert!");
                      }}
                      className="w-full flex items-start gap-2.5 p-2 rounded-xl text-xs font-bold text-slate-800 hover:bg-indigo-50 hover:text-indigo-900 transition-colors text-left cursor-pointer mb-0.5"
                    >
                      <Share2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-extrabold">Teilen-Link kopieren</div>
                        <div className="text-[10px] text-slate-500 font-normal">Direktlink für Trainer & Staff (ohne Datenbank)</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowExportMenu(false);
                        handleOpenInNewTab(false);
                      }}
                      className="w-full flex items-start gap-2.5 p-2 rounded-xl text-xs font-bold text-slate-800 hover:bg-slate-100 transition-colors text-left cursor-pointer mb-0.5"
                    >
                      <ExternalLink className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-extrabold">In neuem Tab öffnen</div>
                        <div className="text-[10px] text-slate-500 font-normal">Plan im Vollbild-Fenster betrachten</div>
                      </div>
                    </button>

                    <div className="border-t border-slate-100 my-1" />

                    <button
                      type="button"
                      onClick={() => {
                        setShowExportMenu(false);
                        handleExportPdf("full");
                      }}
                      className="w-full flex items-start gap-2.5 p-2 rounded-xl text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-900 transition-colors text-left cursor-pointer"
                    >
                      <FileDown className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-extrabold">Vollständiger Wochenplan (PDF)</div>
                        <div className="text-[10px] text-slate-500 font-normal">Offizielles Dokument A-H als PDF (A4)</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowExportMenu(false);
                        handleExportPdf("matrix");
                      }}
                      className="w-full flex items-start gap-2.5 p-2 rounded-xl text-xs font-bold text-slate-800 hover:bg-slate-100 transition-colors text-left cursor-pointer"
                    >
                      <Layers className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-extrabold">Wochendramaturgie Matrix (PDF)</div>
                        <div className="text-[10px] text-slate-500 font-normal">Trainingswoche im Querformat (A4)</div>
                      </div>
                    </button>
                  </div>
                </>
              )}
            </div>

            {onSavePlan && (
              <Button
                type="button"
                size="sm"
                onClick={handleTriggerSave}
                className={`font-black text-[11px] sm:text-xs rounded-xl h-8 sm:h-8.5 px-3 sm:px-4 gap-1.5 shadow-sm transition-all cursor-pointer ${
                  isSavedFeedback
                    ? "bg-emerald-700 text-white"
                    : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20"
                }`}
              >
                {isSavedFeedback ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-200 animate-bounce" />
                    <span className="hidden xs:inline">Gespeichert!</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Speichern</span>
                  </>
                )}
              </Button>
            )}

            {onClose && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl h-8 w-8 sm:h-8.5 sm:w-8.5 p-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>
        </header>
      )}

      {/* TABS SUB-NAVIGATION IF IN TABS MODE */}
      {viewMode === "tabs" && (
        <div className="flex items-center gap-1.5 bg-white p-2 rounded-2xl border border-slate-200 shadow-2xs print:hidden overflow-x-auto scrollbar-thin">
          {[
            { id: "matchday", label: "A: Letzter Matchday", color: "border-blue-500 text-blue-700" },
            { id: "goal", label: "B: Wochenziel & Prinzipien", color: "border-emerald-500 text-emerald-700" },
            { id: "individual", label: "C: Individualisierung", color: "border-purple-500 text-purple-700" },
            { id: "specialists", label: "D: Spezialtrainer", color: "border-amber-500 text-amber-700" },
            { id: "dramaturgy", label: "E: Wochendramaturgie", color: "border-teal-500 text-teal-700" },
            { id: "transfer", label: "F: Transfer nächster MD", color: "border-indigo-500 text-indigo-700" },
            { id: "evaluation", label: "H: Evaluation", color: "border-slate-500 text-slate-700" },
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap border shrink-0 ${
                activeTab === tab.id
                  ? "bg-[#0b2240] text-white border-[#0b2240] shadow-2xs"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* ========================================================================= */}
      {/* OFFICIAL NLZ EMSLAND PRINTABLE DOCUMENT CANVAS */}
      {/* ========================================================================= */}
      <main id="nlz-printable-canvas" className="bg-white rounded-xl sm:rounded-2xl border sm:border-2 border-slate-300 sm:border-slate-400 p-2.5 sm:p-4 md:p-6 lg:p-7 shadow-lg space-y-4 sm:space-y-6 text-slate-900 print:p-0 print:border-none print:shadow-none print:m-0">
        
        {/* DOCUMENT HEADER BANNER (#0b2240 Deep Navy) */}
        <section aria-label="Kopfbereich" className={`bg-[#0b2240] text-white rounded-xl p-3 sm:p-4 md:p-5 border border-[#163b6d] shadow-sm relative overflow-hidden ${!selectedPrintModules.includes("header") ? (isSharedView ? "hidden print:hidden" : "print:hidden") : ""}`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-emerald-400 font-black shadow-inner shrink-0 mt-0.5 sm:mt-0">
                <Shield className="w-6 h-6 sm:w-7 sm:h-7 text-emerald-300" />
              </div>
              <div className="space-y-0.5 min-w-0 flex-1">
                <input
                  type="text"
                  value={week.clubName || "NLZ EMSLAND / SV MEPPEN"}
                  onChange={(e) => onUpdateWeek(week.id, { clubName: e.target.value })}
                  placeholder="NLZ EMSLAND / SV MEPPEN"
                  className="text-[10px] sm:text-xs font-black tracking-widest text-emerald-300 uppercase bg-transparent border-none p-0 focus:outline-none focus:ring-1 focus:ring-emerald-400 rounded w-full"
                />
                <h1 className="text-base sm:text-xl md:text-2xl font-black tracking-wider uppercase text-white font-mono leading-tight">
                  TRAININGSWOCHENPLAN
                </h1>
                <input
                  type="text"
                  value={week.motto || "WIR ENTWICKELN PERSÖNLICHKEITEN UND SPIELER."}
                  onChange={(e) => onUpdateWeek(week.id, { motto: e.target.value })}
                  placeholder="WIR ENTWICKELN PERSÖNLICHKEITEN UND SPIELER."
                  className="text-[10px] sm:text-[11px] font-bold text-slate-300 italic bg-transparent border-none p-0 focus:outline-none focus:ring-1 focus:ring-emerald-400 rounded w-full"
                />
              </div>
            </div>

            {/* Quick Meta Badge on Banner */}
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 sm:gap-2 text-xs">
              <div className="bg-white/10 backdrop-blur-xs border border-white/20 p-1.5 sm:px-3 sm:py-1.5 rounded-lg text-center">
                <span className="text-[9px] sm:text-[10px] text-slate-300 font-extrabold uppercase block">Team</span>
                <span className="text-xs sm:text-sm font-black text-white">{planTeam || "U17"}</span>
              </div>
              <div className="bg-white/10 backdrop-blur-xs border border-white/20 p-1.5 sm:px-3 sm:py-1.5 rounded-lg text-center">
                <span className="text-[9px] sm:text-[10px] text-slate-300 font-extrabold uppercase block">Woche</span>
                <span className="text-xs sm:text-sm font-black text-emerald-300">KW {week.calendarWeek || week.weekNumber}</span>
              </div>
            </div>
          </div>
        </section>

        {/* METADATA GRID SECTION (Responsive: Desktop Table + Mobile Cards) */}
        <section aria-label="Metadaten" className={`w-full ${!selectedPrintModules.includes("meta") ? (isSharedView ? "hidden print:hidden" : "print:hidden") : ""}`}>
          {/* Desktop Table View (>= md and Print) */}
          <div className="hidden md:block print:block overflow-x-auto">
            <table className="w-full text-xs border-collapse border-2 border-[#0b2240]">
              <tbody>
                <tr className="divide-x-2 divide-[#0b2240] border-b-2 border-[#0b2240]">
                  <td className="w-1/4 p-2 bg-slate-100 font-black text-slate-700 uppercase tracking-wider text-[11px]">
                    MANNSCHAFT
                  </td>
                  <td className="w-1/4 p-2 bg-white font-extrabold text-slate-900">
                    {planTeam || "U17"}
                  </td>
                  <td className="w-1/4 p-2 bg-slate-100 font-black text-slate-700 uppercase tracking-wider text-[11px]">
                    KALENDERWOCHE
                  </td>
                  <td className="w-1/4 p-2 bg-white font-extrabold text-slate-900">
                    <div className="flex items-center gap-1">
                      <span>KW</span>
                      <input
                        type="text"
                        value={week.calendarWeek || calculatedIsoKw || week.weekNumber || ""}
                        onChange={(e) => onUpdateWeek(week.id, { calendarWeek: e.target.value })}
                        placeholder={`${calculatedIsoKw || week.weekNumber}`}
                        className="w-14 bg-slate-50 border border-slate-300 rounded px-2 py-0.5 text-xs font-black text-slate-900"
                      />
                    </div>
                  </td>
                </tr>
                <tr className="divide-x-2 divide-[#0b2240]">
                  <td className="p-2 bg-slate-100 font-black text-slate-700 uppercase tracking-wider text-[11px]">
                    ZURÜCKLIEGENDER MATCHDAY
                  </td>
                  <td className="p-2 bg-white font-bold text-slate-800">
                    <input
                      type="text"
                      value={currentReview.lastMatch || ""}
                      onChange={(e) => onUpdateWeek(week.id, {
                        matchdayReview: { ...currentReview, lastMatch: e.target.value }
                      })}
                      placeholder="z.B. SV Meppen - HSV 1:2"
                      className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-0.5 text-xs font-bold text-slate-900"
                    />
                  </td>
                  <td className="p-2 bg-slate-100 font-black text-slate-700 uppercase tracking-wider text-[11px]">
                    KOMMENDER MATCHDAY
                  </td>
                  <td className="p-2 bg-white font-bold text-slate-800">
                    <input
                      type="text"
                      value={currentTransfer.nextMatch || ""}
                      onChange={(e) => onUpdateWeek(week.id, {
                        nextMatchdayTransfer: { ...currentTransfer, nextMatch: e.target.value }
                      })}
                      placeholder="z.B. NLZ Emsland - VfB Oldenburg"
                      className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-0.5 text-xs font-bold text-slate-900"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Mobile Card Grid (< md) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 md:hidden print:hidden border border-[#0b2240] rounded-xl p-2.5 bg-slate-50">
            <div className="bg-white p-2 rounded-lg border border-slate-200 space-y-1">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block">Mannschaft & KW</span>
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-900">{planTeam || "U17"}</span>
                <div className="flex items-center gap-1">
                  <span className="text-xs font-bold text-slate-600">KW</span>
                  <input
                    type="text"
                    value={week.calendarWeek || calculatedIsoKw || week.weekNumber || ""}
                    onChange={(e) => onUpdateWeek(week.id, { calendarWeek: e.target.value })}
                    placeholder={`${calculatedIsoKw || week.weekNumber}`}
                    className="w-12 bg-slate-50 border border-slate-300 rounded px-1.5 py-0.5 text-xs font-black text-slate-900 text-center"
                  />
                </div>
              </div>
            </div>

            <div className="bg-white p-2 rounded-lg border border-slate-200 space-y-1">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block">Letzter Matchday</span>
              <input
                type="text"
                value={currentReview.lastMatch || ""}
                onChange={(e) => onUpdateWeek(week.id, {
                  matchdayReview: { ...currentReview, lastMatch: e.target.value }
                })}
                placeholder="z.B. SV Meppen - HSV 1:2"
                className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs font-bold text-slate-900"
              />
            </div>

            <div className="bg-white p-2 rounded-lg border border-slate-200 space-y-1">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block">Kommender Matchday</span>
              <input
                type="text"
                value={currentTransfer.nextMatch || ""}
                onChange={(e) => onUpdateWeek(week.id, {
                  nextMatchdayTransfer: { ...currentTransfer, nextMatch: e.target.value }
                })}
                placeholder="z.B. NLZ Emsland - VfB Oldenburg"
                className="w-full bg-slate-50 border border-slate-200 rounded px-2 py-1 text-xs font-bold text-slate-900"
              />
            </div>
          </div>
        </section>

        {/* ========================================================================= */}
        {/* ROW 1: BOX A (MATCHDAY REVIEW) & BOX B (WOCHENZIEL) - UNTEREINANDER */}
        {/* ========================================================================= */}
        {(viewMode !== "tabs" || isPrintRenderingActive || activeTab === "matchday" || activeTab === "goal") && (
          <div className={`grid grid-cols-1 gap-6 ${(!selectedPrintModules.includes("moduleA") && !selectedPrintModules.includes("moduleB")) ? (isSharedView ? "hidden print:hidden" : "print:hidden") : ""}`}>
            
            {/* BOX A: ERKENNTNISSE AUS DEM ZURÜCKLIEGENDEN MATCHDAY */}
            {(viewMode !== "tabs" || isPrintRenderingActive || activeTab === "matchday") && (
              <section className={`border-2 border-[#0b2240] rounded-xl overflow-hidden flex flex-col bg-white shadow-2xs ${!selectedPrintModules.includes("moduleA") ? (isSharedView ? "hidden print:hidden" : "print:hidden") : ""}`}>
                {/* Header Bar */}
                <div className="bg-[#0b2240] text-white p-2.5 px-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-sm bg-white text-[#0b2240] font-black text-xs flex items-center justify-center">A</span>
                    <h3 className="font-black text-xs sm:text-sm tracking-wide uppercase">
                      ERKENNTNISSE AUS DEM ZURÜCKLIEGENDEN MATCHDAY
                    </h3>
                  </div>
                </div>

                <div className="p-3.5 sm:p-5 space-y-5 flex-1">
                  {/* A1 MANNSCHAFT */}
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-black text-[#0b2240] uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-200 pb-1.5">
                      <Users className="w-4 h-4 text-blue-700" />
                      A.1 MANNSCHAFT
                    </h4>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200 space-y-1.5 flex flex-col justify-between">
                        <span className="text-[11px] font-black text-emerald-800 uppercase flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          Was hat sich bestätigt?
                        </span>
                        <Textarea
                          value={currentReview.teamConfirmed || ""}
                          onChange={(e) => onUpdateWeek(week.id, {
                            matchdayReview: { ...currentReview, teamConfirmed: e.target.value }
                          })}
                          placeholder="z.B. Hohe Laufbereitschaft, gute Restabsicherung bei eigenem Ballbesitz..."
                          className="text-xs sm:text-[13px] bg-white min-h-[115px] rounded-lg border-slate-300 p-2.5 leading-relaxed text-slate-900 focus:ring-2 focus:ring-blue-500 resize-y"
                        />
                      </div>

                      <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200 space-y-1.5 flex flex-col justify-between">
                        <span className="text-[11px] font-black text-amber-800 uppercase flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          Entwicklungsbedarf?
                        </span>
                        <Textarea
                          value={currentReview.teamNeedsImprovement || ""}
                          onChange={(e) => onUpdateWeek(week.id, {
                            matchdayReview: { ...currentReview, teamNeedsImprovement: e.target.value }
                          })}
                          placeholder="z.B. Zu spätes Anlaufen bei gegn. Rückpass, Schnittstellenpässe im Zentrum..."
                          className="text-xs sm:text-[13px] bg-white min-h-[115px] rounded-lg border-slate-300 p-2.5 leading-relaxed text-slate-900 focus:ring-2 focus:ring-blue-500 resize-y"
                        />
                      </div>

                      <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200 space-y-1.5 flex flex-col justify-between">
                        <span className="text-[11px] font-black text-blue-800 uppercase flex items-center gap-1.5">
                          <ArrowRight className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          Was greifen wir auf?
                        </span>
                        <Textarea
                          value={currentReview.teamActions || ""}
                          onChange={(e) => onUpdateWeek(week.id, {
                            matchdayReview: { ...currentReview, teamActions: e.target.value }
                          })}
                          placeholder="z.B. Klare Pressingauslöser trainieren, Vororientierung der Sechser schulen..."
                          className="text-xs sm:text-[13px] bg-white min-h-[115px] rounded-lg border-slate-300 p-2.5 leading-relaxed text-slate-900 focus:ring-2 focus:ring-blue-500 resize-y"
                        />
                      </div>
                    </div>
                  </div>

                  {/* A2 INDIVIDUELLE ERKENNTNISSE */}
                  <div className="space-y-2.5 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-black text-[#0b2240] uppercase tracking-wider flex items-center gap-1.5">
                        <Eye className="w-4 h-4 text-blue-700" />
                        A.2 INDIVIDUELLE ERKENNTNISSE (Auswahl)
                      </h4>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          const newInsight: NLZIndividualInsight = {
                            id: `ins-${Date.now()}`,
                            playerOrGroup: "",
                            observation: "",
                            need: "",
                            consequence: ""
                          };
                          const updated = [...(currentReview.individualInsights || []), newInsight];
                          onUpdateWeek(week.id, {
                            matchdayReview: { ...currentReview, individualInsights: updated }
                          });
                        }}
                        className="text-[10px] font-extrabold h-6 px-2.5 rounded-lg border-[#0b2240] text-[#0b2240] hover:bg-slate-100 gap-1 cursor-pointer print:hidden shadow-2xs"
                      >
                        <Plus className="w-3 h-3" /> Zeile +
                      </Button>
                    </div>

                    <div className="overflow-x-auto border border-slate-300 rounded-xl">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-black text-[10px] uppercase">
                            <th className="p-2 w-[22%] border-r border-slate-300">Spieler/Gruppe</th>
                            <th className="p-2 w-[30%] border-r border-slate-300">Beobachtung aus MD</th>
                            <th className="p-2 w-[25%] border-r border-slate-300">Entwicklungsbedarf</th>
                            <th className="p-2 w-[23%]">Konsequenz</th>
                            <th className="p-2 w-7 text-center print:hidden"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {(currentReview.individualInsights || []).map((ins, idx) => (
                            <tr key={ins.id || idx} className="hover:bg-slate-50/80">
                              <td className="p-1.5 border-r border-slate-200 align-top">
                                <input
                                  type="text"
                                  value={ins.playerOrGroup}
                                  onChange={(e) => {
                                    const copy = [...(currentReview.individualInsights || [])];
                                    copy[idx] = { ...copy[idx], playerOrGroup: e.target.value };
                                    onUpdateWeek(week.id, { matchdayReview: { ...currentReview, individualInsights: copy } });
                                  }}
                                  placeholder="z.B. Flügel (7/11)"
                                  className="w-full bg-transparent px-2 py-1 text-xs font-black text-slate-900 border border-slate-200 hover:border-slate-300 focus:border-blue-500 rounded-md"
                                />
                              </td>
                              <td className="p-1.5 border-r border-slate-200 align-top">
                                <textarea
                                  rows={2}
                                  value={ins.observation}
                                  onChange={(e) => {
                                    const copy = [...(currentReview.individualInsights || [])];
                                    copy[idx] = { ...copy[idx], observation: e.target.value };
                                    onUpdateWeek(week.id, { matchdayReview: { ...currentReview, individualInsights: copy } });
                                  }}
                                  placeholder="Detaillierte Beobachtung..."
                                  className="w-full bg-transparent px-2 py-1 text-xs text-slate-800 border border-slate-200 hover:border-slate-300 focus:border-blue-500 rounded-md min-h-[50px] resize-y leading-relaxed"
                                />
                              </td>
                              <td className="p-1.5 border-r border-slate-200 align-top">
                                <textarea
                                  rows={2}
                                  value={ins.need}
                                  onChange={(e) => {
                                    const copy = [...(currentReview.individualInsights || [])];
                                    copy[idx] = { ...copy[idx], need: e.target.value };
                                    onUpdateWeek(week.id, { matchdayReview: { ...currentReview, individualInsights: copy } });
                                  }}
                                  placeholder="Entwicklungsbedarf..."
                                  className="w-full bg-transparent px-2 py-1 text-xs text-slate-800 border border-slate-200 hover:border-slate-300 focus:border-blue-500 rounded-md min-h-[50px] resize-y leading-relaxed"
                                />
                              </td>
                              <td className="p-1.5 align-top">
                                <textarea
                                  rows={2}
                                  value={ins.consequence}
                                  onChange={(e) => {
                                    const copy = [...(currentReview.individualInsights || [])];
                                    copy[idx] = { ...copy[idx], consequence: e.target.value };
                                    onUpdateWeek(week.id, { matchdayReview: { ...currentReview, individualInsights: copy } });
                                  }}
                                  placeholder="Konsequenz / Maßnahme..."
                                  className="w-full bg-transparent px-2 py-1 text-xs text-slate-800 border border-slate-200 hover:border-slate-300 focus:border-blue-500 rounded-md min-h-[50px] resize-y leading-relaxed"
                                />
                              </td>
                              <td className="p-1.5 text-center align-top print:hidden">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const copy = (currentReview.individualInsights || []).filter((_, i) => i !== idx);
                                    onUpdateWeek(week.id, { matchdayReview: { ...currentReview, individualInsights: copy } });
                                  }}
                                  className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                                  title="Zeile entfernen"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                          {(!currentReview.individualInsights || currentReview.individualInsights.length === 0) && (
                            <tr>
                              <td colSpan={5} className="p-3 text-center text-[11px] text-slate-400 italic">
                                Keine individuellen Beobachtungen erfasst.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* BOX B: WOCHENZIEL - WAS SOLLEN UNSERE SPIELER BESSER KÖNNEN? */}
            {(viewMode !== "tabs" || isPrintRenderingActive || activeTab === "goal") && (
              <section className={`border-2 border-[#0b2240] rounded-xl overflow-hidden flex flex-col bg-white shadow-2xs ${!selectedPrintModules.includes("moduleB") ? (isSharedView ? "hidden print:hidden" : "print:hidden") : ""}`}>
                {/* Header Bar */}
                <div className="bg-[#0b2240] text-white p-2.5 px-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-sm bg-white text-[#0b2240] font-black text-xs flex items-center justify-center">B</span>
                    <h3 className="font-black text-xs sm:text-sm tracking-wide uppercase">
                      WOCHENZIEL – WAS SOLLEN UNSERE SPIELER BESSER KÖNNEN?
                    </h3>
                  </div>
                </div>

                <div className="p-3.5 sm:p-5 space-y-4 flex-1 flex flex-col justify-between">
                  {/* B1 WOCHENZIEL BESCHREIBUNG */}
                  <div className="space-y-2.5 bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-300">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                      <label className="text-xs font-black text-emerald-950 uppercase tracking-wider flex items-center gap-1.5">
                        <Target className="w-4 h-4 text-emerald-700" />
                        WOCHENZIEL (beobachtbares Verhalten auf dem Platz)
                      </label>
                      <span className="text-[10px] text-emerald-800 font-semibold bg-emerald-100/80 px-2 py-0.5 rounded-md border border-emerald-200">
                        Schablone: [Handlung] + [Verhalten] + [Spielsituation]
                      </span>
                    </div>

                    <Textarea
                      value={currentGoalDetails.goalDescription || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        onUpdateWeek(week.id, {
                          learningGoal: val,
                          tacticalFocus: val,
                          weeklyGoalDetails: { ...currentGoalDetails, goalDescription: val }
                        });
                      }}
                      placeholder="z. B. Die Spieler schaffen Anspielmöglichkeiten, indem sie sich aus dem Deckungsschatten lösen, wenn der Ballführende unter Druck gerät."
                      className="text-xs sm:text-[13px] font-semibold bg-white rounded-lg border-emerald-300 p-3 min-h-[110px] leading-relaxed text-slate-900 focus:ring-2 focus:ring-emerald-500 resize-y shadow-2xs"
                    />

                    {/* Formulierungsschablone & Beispielsatz aus Leitfaden */}
                    <div className="bg-white/90 p-2.5 rounded-lg border border-emerald-200/90 text-slate-700 text-[11px] leading-relaxed shadow-2xs space-y-1">
                      <div className="font-semibold text-emerald-900 flex items-center gap-1">
                        <span>💡</span>
                        <span>Formulierungsschablone:</span>
                        <span className="font-normal text-slate-800">
                          „Die Spieler <strong className="text-blue-700">[zeigen konkrete Handlung]</strong>, indem sie <strong className="text-emerald-700">[beobachtbares Verhalten]</strong> in <strong className="text-amber-700">[konkreter Spielsituation]</strong> umsetzen.“
                        </span>
                      </div>
                      <div className="text-[10.5px] text-slate-600 flex flex-wrap gap-x-2 pt-0.5 border-t border-slate-100">
                        <span className="font-semibold text-slate-700">Beispiele:</span>
                        <span>• <em>Spielaufbau:</em> „... schaffen Anspielmöglichkeiten, indem sie sich aus dem Deckungsschatten lösen, wenn der Ballführende unter Druck gerät.“</span>
                        <span>• <em>Gegenpressing:</em> „... erzeugen sofortigen Balldruck, indem sie den Ballführenden direkt anlaufen, wenn sie den Ball verlieren.“</span>
                        <span>• <em>Tiefe:</em> „... bespielen die Tiefe, indem sie hinter die letzte Linie starten, wenn der Ballführende offen nach vorne spielen kann.“</span>
                      </div>
                    </div>
                  </div>

                  {/* B2 VERANKERUNG IN SPIELKONZEPTION & BEGRÜNDUNG */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                    
                    {/* Left: Verankerung Konzeption */}
                    <div className="space-y-2.5 border border-slate-300 rounded-xl p-3 bg-slate-50/70">
                      <h4 className="text-[11px] font-black text-[#0b2240] uppercase tracking-wider border-b border-slate-200 pb-1.5">
                        VERANKERUNG IN UNSERER SPIEL- UND AUSBILDUNGSKONZEPTION
                      </h4>
                      
                      <div className="space-y-2 text-xs">
                        <div>
                          <span className="text-[10px] font-bold text-slate-500 block uppercase mb-1">🔄 Spielphase & Unterphasen</span>
                          <GamePhaseSelect
                            variant="compact"
                            value={currentGoalDetails.gamePhase || week.gamePhase || ""}
                            onChange={(val) => {
                              onUpdateWeek(week.id, {
                                gamePhase: val,
                                weeklyGoalDetails: { ...currentGoalDetails, gamePhase: val }
                              });
                            }}
                            placeholder="Spielphase & Unterphasen wählen..."
                          />
                        </div>

                        <div>
                          <span className="text-[10px] font-bold text-slate-500 block uppercase mb-0.5">Unterphase / Thema</span>
                          <input
                            type="text"
                            value={currentGoalDetails.subPhase || ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              onUpdateWeek(week.id, {
                                weeklyGoalDetails: { ...currentGoalDetails, subPhase: val }
                              });
                            }}
                            placeholder="z.B. Hohes Pressing / Vororientierung"
                            className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:ring-2 focus:ring-blue-500"
                          />
                        </div>

                        <div>
                          <span className="text-[10px] font-bold text-slate-500 block uppercase mb-0.5">Prinzipien (Auswahl)</span>
                          <PrincipleSelect
                            value={week.principle || (currentGoalDetails.principles && currentGoalDetails.principles.join(", ")) || ""}
                            onChange={(val) => {
                              onUpdateWeek(week.id, {
                                principle: val,
                                weeklyGoalDetails: {
                                  ...currentGoalDetails,
                                  principles: val ? val.split(",").map((s) => s.trim()).filter(Boolean) : []
                                }
                              });
                            }}
                            placeholder="z.B. Sofortiger Zugriff (3-Sek.-Regel)"
                            variant="compact"
                            multiple={true}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Right: Warum dieses Wochenziel? */}
                    <div className="space-y-2.5 border border-slate-300 rounded-xl p-3 bg-slate-50/70 flex flex-col justify-between">
                      <h4 className="text-[11px] font-black text-[#0b2240] uppercase tracking-wider border-b border-slate-200 pb-1.5">
                        WARUM DIESES WOCHENZIEL? (Mehrfachauswahl)
                      </h4>

                      <div className="space-y-2">
                        {REASON_OPTIONS.map((reason) => {
                          const isChecked = (currentGoalDetails.reasons || []).includes(reason);
                          return (
                            <label
                              key={reason}
                              className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer select-none hover:text-slate-950"
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => {
                                  let updated = currentGoalDetails.reasons || [];
                                  if (isChecked) {
                                    updated = updated.filter(r => r !== reason);
                                  } else {
                                    updated = [...updated, reason];
                                  }
                                  onUpdateWeek(week.id, {
                                    weeklyGoalDetails: { ...currentGoalDetails, reasons: updated }
                                  });
                                }}
                                className="w-4 h-4 rounded border-slate-400 text-[#0b2240] focus:ring-[#0b2240]"
                              />
                              <span className="text-[11.5px] leading-tight">{reason}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                  </div>
                </div>
              </section>
            )}

          </div>
        )}

        {/* ========================================================================= */}
        {/* ROW 2: BOX C (INDIVIDUALISIERUNG) & BOX D (SPEZIALTRAINER) - UNTEREINANDER */}
        {/* ========================================================================= */}
        {(viewMode !== "tabs" || isPrintRenderingActive || activeTab === "individual" || activeTab === "specialists") && (
          <div className={`grid grid-cols-1 gap-6 ${(!selectedPrintModules.includes("moduleC") && !selectedPrintModules.includes("moduleD")) ? (isSharedView ? "hidden print:hidden" : "print:hidden") : ""}`}>
            
            {/* BOX C: INDIVIDUALISIERUNG */}
            {(viewMode !== "tabs" || isPrintRenderingActive || activeTab === "individual") && (
              <section className={`border-2 border-[#0b2240] rounded-xl overflow-hidden flex flex-col bg-white shadow-2xs ${!selectedPrintModules.includes("moduleC") ? (isSharedView ? "hidden print:hidden" : "print:hidden") : ""}`}>
                <div className="bg-[#0b2240] text-white p-2.5 px-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-sm bg-white text-[#0b2240] font-black text-xs flex items-center justify-center">C</span>
                    <h3 className="font-black text-xs sm:text-sm tracking-wide uppercase">
                      INDIVIDUALISIERUNG – WEN FÖRDERN WIR WIE?
                    </h3>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const newInd: NLZIndividualDevelopment = {
                        id: `ind-${Date.now()}`,
                        playerOrGroup: "",
                        target: "",
                        measure: "",
                        responsible: "Trainerteam",
                        timing: "Di"
                      };
                      const updated = [...currentIndividuals, newInd];
                      onUpdateWeek(week.id, { individualDevelopment: updated });
                    }}
                    className="text-[10px] font-extrabold h-6 px-2.5 rounded-lg border-white/50 text-white bg-white/10 hover:bg-white/20 gap-1 cursor-pointer print:hidden shadow-2xs"
                  >
                    <Plus className="w-3 h-3" /> Spieler +
                  </Button>
                </div>

                <div className="p-3.5 sm:p-4.5 flex-1">
                  <div className="overflow-x-auto border border-slate-300 rounded-xl">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-black text-[10px] uppercase">
                          <th className="p-2 w-[20%] border-r border-slate-300">Spieler / Gruppe</th>
                          <th className="p-2 w-[28%] border-r border-slate-300">Entwicklungsziel</th>
                          <th className="p-2 w-[28%] border-r border-slate-300">Maßnahme</th>
                          <th className="p-2 w-[12%] border-r border-slate-300">Verantw.</th>
                          <th className="p-2 w-[12%]">Wann?</th>
                          <th className="p-2 w-7 text-center print:hidden"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {currentIndividuals.map((item, idx) => (
                          <tr key={item.id || idx} className="hover:bg-slate-50/80">
                            <td className="p-1.5 border-r border-slate-200 align-top">
                              <input
                                type="text"
                                value={item.playerOrGroup}
                                onChange={(e) => {
                                  const copy = [...currentIndividuals];
                                  copy[idx] = { ...copy[idx], playerOrGroup: e.target.value };
                                  onUpdateWeek(week.id, { individualDevelopment: copy });
                                }}
                                placeholder="z.B. Spieler (8)"
                                className="w-full bg-transparent px-2 py-1 text-xs font-black text-slate-900 border border-slate-200 hover:border-slate-300 focus:border-blue-500 rounded-md"
                              />
                            </td>
                            <td className="p-1.5 border-r border-slate-200 align-top">
                              <textarea
                                rows={2}
                                value={item.target}
                                onChange={(e) => {
                                  const copy = [...currentIndividuals];
                                  copy[idx] = { ...copy[idx], target: e.target.value };
                                  onUpdateWeek(week.id, { individualDevelopment: copy });
                                }}
                                placeholder="Entwicklungsziel..."
                                className="w-full bg-transparent px-2 py-1 text-xs text-slate-800 border border-slate-200 hover:border-slate-300 focus:border-blue-500 rounded-md min-h-[50px] resize-y leading-relaxed"
                              />
                            </td>
                            <td className="p-1.5 border-r border-slate-200 align-top">
                              <textarea
                                rows={2}
                                value={item.measure}
                                onChange={(e) => {
                                  const copy = [...currentIndividuals];
                                  copy[idx] = { ...copy[idx], measure: e.target.value };
                                  onUpdateWeek(week.id, { individualDevelopment: copy });
                                }}
                                placeholder="Konkrete Maßnahme..."
                                className="w-full bg-transparent px-2 py-1 text-xs text-slate-800 border border-slate-200 hover:border-slate-300 focus:border-blue-500 rounded-md min-h-[50px] resize-y leading-relaxed"
                              />
                            </td>
                            <td className="p-1.5 border-r border-slate-200 align-top">
                              <input
                                type="text"
                                value={item.responsible}
                                onChange={(e) => {
                                  const copy = [...currentIndividuals];
                                  copy[idx] = { ...copy[idx], responsible: e.target.value };
                                  onUpdateWeek(week.id, { individualDevelopment: copy });
                                }}
                                placeholder="Co-Trainer"
                                className="w-full bg-transparent px-2 py-1 text-xs text-slate-800 border border-slate-200 hover:border-slate-300 focus:border-blue-500 rounded-md"
                              />
                            </td>
                            <td className="p-1.5 align-top">
                              <input
                                type="text"
                                value={item.timing}
                                onChange={(e) => {
                                  const copy = [...currentIndividuals];
                                  copy[idx] = { ...copy[idx], timing: e.target.value };
                                  onUpdateWeek(week.id, { individualDevelopment: copy });
                                }}
                                placeholder="Di, Mi"
                                className="w-full bg-transparent px-2 py-1 text-xs text-slate-800 border border-slate-200 hover:border-slate-300 focus:border-blue-500 rounded-md"
                              />
                            </td>
                            <td className="p-1.5 text-center align-top print:hidden">
                              <button
                                type="button"
                                onClick={() => {
                                  const copy = currentIndividuals.filter((_, i) => i !== idx);
                                  onUpdateWeek(week.id, { individualDevelopment: copy });
                                }}
                                className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                                title="Entfernen"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                        {currentIndividuals.length === 0 && (
                          <tr>
                            <td colSpan={6} className="p-3 text-center text-[11px] text-slate-400 italic">
                              Keine individuellen Maßnahmen hinterlegt.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}

            {/* BOX D: SPEZIALTRAINER */}
            {(viewMode !== "tabs" || isPrintRenderingActive || activeTab === "specialists") && (
              <section className={`border-2 border-[#0b2240] rounded-xl overflow-hidden flex flex-col bg-white shadow-2xs ${!selectedPrintModules.includes("moduleD") ? (isSharedView ? "hidden print:hidden" : "print:hidden") : ""}`}>
                <div className="bg-[#0b2240] text-white p-2.5 px-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-sm bg-white text-[#0b2240] font-black text-xs flex items-center justify-center">D</span>
                    <h3 className="font-black text-xs sm:text-sm tracking-wide uppercase">
                      BEITRAG DER SPEZIALTRAINER ZUR TRAININGSWOCHE
                    </h3>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const newSpec: NLZSpecialistCoach = {
                        id: `spec-${Date.now()}`,
                        role: "Spezialtrainer",
                        weeklyGoal: "",
                        teamGoalReference: ""
                      };
                      const updated = [...currentSpecialists, newSpec];
                      onUpdateWeek(week.id, { specialistCoaches: updated });
                    }}
                    className="text-[10px] font-extrabold h-6 px-2.5 rounded-lg border-white/50 text-white bg-white/10 hover:bg-white/20 gap-1 cursor-pointer print:hidden shadow-2xs"
                  >
                    <Plus className="w-3 h-3" /> Trainer +
                  </Button>
                </div>

                <div className="p-3.5 sm:p-4.5 flex-1">
                  <div className="overflow-x-auto border border-slate-300 rounded-xl">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-black text-[10px] uppercase">
                          <th className="p-2 w-[24%] border-r border-slate-300">Bereich</th>
                          <th className="p-2 w-[38%] border-r border-slate-300">Wochenziel des Bereichs</th>
                          <th className="p-2 w-[38%]">Bezug zum Mannschaftsziel</th>
                          <th className="p-2 w-7 text-center print:hidden"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {currentSpecialists.map((spec, idx) => (
                          <tr key={spec.id || idx} className="hover:bg-slate-50/80">
                            <td className="p-2 border-r border-slate-200 font-bold text-[#0b2240] align-top">
                              <input
                                type="text"
                                value={spec.role}
                                onChange={(e) => {
                                  const copy = [...currentSpecialists];
                                  copy[idx] = { ...copy[idx], role: e.target.value };
                                  onUpdateWeek(week.id, { specialistCoaches: copy });
                                }}
                                className="w-full bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-xs font-black text-[#0b2240]"
                              />
                            </td>
                            <td className="p-1.5 border-r border-slate-200 align-top">
                              <textarea
                                rows={3}
                                value={spec.weeklyGoal}
                                onChange={(e) => {
                                  const copy = [...currentSpecialists];
                                  copy[idx] = { ...copy[idx], weeklyGoal: e.target.value };
                                  onUpdateWeek(week.id, { specialistCoaches: copy });
                                }}
                                placeholder="z. B. Die Spieler bespielen die Tiefe, indem sie hinter die letzte Linie starten, wenn der Ballführende offen nach vorne spielen kann..."
                                className="w-full bg-transparent px-2 py-1.5 text-xs text-slate-800 min-h-[75px] rounded-md border border-slate-200 hover:border-slate-300 focus:border-blue-500 resize-y leading-relaxed"
                              />
                            </td>
                            <td className="p-1.5 align-top">
                              <textarea
                                rows={3}
                                value={spec.teamGoalReference}
                                onChange={(e) => {
                                  const copy = [...currentSpecialists];
                                  copy[idx] = { ...copy[idx], teamGoalReference: e.target.value };
                                  onUpdateWeek(week.id, { specialistCoaches: copy });
                                }}
                                placeholder="Konkreter Bezug zum Mannschaftsziel..."
                                className="w-full bg-transparent px-2 py-1.5 text-xs text-slate-800 min-h-[75px] rounded-md border border-slate-200 hover:border-slate-300 focus:border-blue-500 resize-y leading-relaxed"
                              />
                            </td>
                            <td className="p-1.5 text-center align-top print:hidden">
                              <button
                                type="button"
                                onClick={() => {
                                  const copy = currentSpecialists.filter((_, i) => i !== idx);
                                  onUpdateWeek(week.id, { specialistCoaches: copy });
                                }}
                                className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                                title="Entfernen"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}

          </div>
        )}

        {/* ========================================================================= */}
        {/* ROW 3: BOX E (WOCHENDRAMATURGIE – HORIZONTAL MATRIX & TAGESKARTEN) */}
        {/* ========================================================================= */}
        {(viewMode !== "tabs" || isPrintRenderingActive || activeTab === "dramaturgy") && (
          <section className={`border sm:border-2 border-[#0b2240] rounded-xl overflow-hidden bg-white shadow-2xs ${!selectedPrintModules.includes("moduleE") ? (isSharedView ? "hidden print:hidden" : "print:hidden") : ""}`}>
            <div className="bg-[#0b2240] text-white p-2 sm:p-2.5 px-3 sm:px-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-sm bg-white text-[#0b2240] font-black text-xs flex items-center justify-center">E</span>
                <h3 className="font-black text-xs sm:text-sm tracking-wide uppercase">
                  WOCHENDRAMATURGIE – VERLAUF DER TRAININGSTAGE
                </h3>
              </div>
              <div className="flex items-center gap-1.5 print:hidden">
                {/* Standardwoche laden Button */}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsLoadTemplateDialogOpen(true)}
                  className="text-[10px] sm:text-[11px] font-extrabold h-6.5 px-2.5 rounded-lg border-emerald-400/60 text-emerald-200 bg-emerald-950/60 hover:bg-emerald-900 hover:text-white gap-1.5 cursor-pointer shadow-xs"
                  title="Übersicht aller Vorlagen öffnen und Standardwoche auswählen"
                >
                  <Download className="w-3 h-3 text-emerald-400" />
                  <span>Standardwoche laden</span>
                </Button>

                {/* Als Vorlage speichern Button */}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSaveTemplateName(`Standardwoche KW ${calculatedIsoKw || week.calendarWeek || week.weekNumber}`);
                    setIsSaveCustomTemplateOpen(true);
                  }}
                  className="text-[10px] sm:text-[11px] font-extrabold h-6.5 px-2.5 rounded-lg border-sky-400/60 text-sky-200 bg-sky-950/60 hover:bg-sky-900 hover:text-white gap-1.5 cursor-pointer shadow-xs"
                  title="Aktuelle Wochendramaturgie als Vorlage benennen und speichern"
                >
                  <Bookmark className="w-3 h-3 text-sky-400" />
                  <span>Als Vorlage speichern</span>
                </Button>

                {/* Switcher between Matrix Table and Day Cards for mobile/tablet */}
                <div className="flex items-center bg-white/10 p-0.5 rounded-lg border border-white/20">
                  <button
                    type="button"
                    onClick={() => setDramaturgyDisplay("matrix")}
                    className={`px-2 py-0.5 text-[10px] font-bold rounded transition-all cursor-pointer ${
                      dramaturgyDisplay === "matrix" ? "bg-white text-[#0b2240] shadow-xs" : "text-white/80 hover:text-white"
                    }`}
                  >
                    📊 Matrix
                  </button>
                  <button
                    type="button"
                    onClick={() => setDramaturgyDisplay("cards")}
                    className={`px-2 py-0.5 text-[10px] font-bold rounded transition-all cursor-pointer ${
                      dramaturgyDisplay === "cards" ? "bg-white text-[#0b2240] shadow-xs" : "text-white/80 hover:text-white"
                    }`}
                  >
                    📱 Tages-Karten
                  </button>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const allDays = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
                    const existingNames = currentDays.map(d => d.dayName);
                    const nextAvailableDay = allDays.find(d => !existingNames.includes(d)) || "Zusatz-Einheit";
                    const newDay: WeeklyTrainingDay = {
                      id: `day-${Date.now()}`,
                      dayName: nextAvailableDay,
                      type: nextAvailableDay === "Sonntag" || nextAvailableDay === "Samstag" ? "match" : "training",
                      focus: "Schwerpunkt",
                      learningGoal: "",
                      gamePhase: week.gamePhase || "",
                      principle: week.principle || "",
                      methodology: "Spielform",
                      intensity: "Medium",
                      dayFunction: nextAvailableDay === "Sonntag" ? "Matchday (Wettkampf)" : "Entwickeln (Schwerpunkt)",
                      cognitiveLoad: "Mittel",
                      videoInput: "-",
                      specialistInput: "-",
                      durationMinutes: 90,
                      notes: ""
                    };
                    const updated = [...currentDays, newDay];
                    onUpdateWeek(week.id, { trainingDays: updated });
                  }}
                  className="text-[10px] font-extrabold h-6.5 px-2 rounded border-white/50 text-white bg-white/10 hover:bg-white/20 gap-1 cursor-pointer"
                >
                  <Plus className="w-2.5 h-2.5" /> Tag +
                </Button>
              </div>
            </div>

            {/* Quick Actions Helper Strip */}
            <div className="bg-slate-100/90 border-b border-slate-200 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs print:hidden">
              <div className="flex items-center gap-1.5 text-slate-600">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span className="font-bold text-[10px] sm:text-[11px] text-slate-700">
                  Standardwochen & Vorlagen:
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsLoadTemplateDialogOpen(true)}
                  className="text-[10px] sm:text-[11px] font-bold text-slate-800 hover:text-emerald-800 bg-white px-2.5 py-1 rounded-md border border-slate-300 hover:border-emerald-400 hover:bg-emerald-50 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  title="Übersicht aller Vorlagen öffnen und Standardwoche auswählen"
                >
                  <Download className="w-3 h-3 text-emerald-600" />
                  <span>Standardwoche laden</span>
                  <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[9px] px-1 py-0 h-4">
                    {allAvailableCustomTemplates.length + (defaultWeeklyTemplate && defaultWeeklyTemplate.length > 0 ? 1 : 0)}
                  </Badge>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSaveTemplateName(`Standardwoche KW ${calculatedIsoKw || week.calendarWeek || week.weekNumber}`);
                    setIsSaveCustomTemplateOpen(true);
                  }}
                  className="text-[10px] sm:text-[11px] font-bold text-slate-800 hover:text-sky-800 bg-white px-2.5 py-1 rounded-md border border-slate-300 hover:border-sky-400 hover:bg-sky-50 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  title="Aktuell ausgefüllte Tabelle als eigene Vorlage speichern & benennen"
                >
                  <Bookmark className="w-3 h-3 text-sky-600" />
                  <span>Als Vorlage speichern</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsStandardWeekModalOpen(true)}
                  className="text-[10px] sm:text-[11px] font-extrabold text-emerald-800 hover:text-emerald-950 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-300 hover:bg-emerald-100 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  title="Wochendramaturgie auf Folgewochen übertragen"
                >
                  <ArrowRight className="w-3 h-3 text-emerald-600" />
                  <span>Auf Folgewochen übertragen...</span>
                </button>
              </div>
            </div>

            {/* Template Toast Feedback Banner */}
            {templateToast && (
              <div className="bg-emerald-700 text-white text-xs font-bold px-4 py-2 flex items-center justify-between gap-2 shadow-xs print:hidden animate-in fade-in">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                  <span>{templateToast}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setTemplateToast(null)}
                  className="text-white/80 hover:text-white font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            {/* VIEW MODE 1: DAY-CARDS ACCORDION/TABS (Optimized for Mobile/Tablet) */}
            {dramaturgyDisplay === "cards" && (
              <div className="p-2.5 sm:p-4 space-y-3 print:hidden">
                {/* Day selector pills with Drag & Drop */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 scrollbar-thin">
                  {currentDays.map((day, idx) => {
                    const isDragged = draggedDayIndex === idx;
                    const isDragOver = dragOverDayIndex === idx;
                    return (
                      <div
                        key={day.id || idx}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = "move";
                          e.dataTransfer.setData("text/plain", `${idx}`);
                          setDraggedDayIndex(idx);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = "move";
                        }}
                        onDragEnter={() => {
                          if (draggedDayIndex !== null && draggedDayIndex !== idx) {
                            setDragOverDayIndex(idx);
                          }
                        }}
                        onDragLeave={() => {
                          if (dragOverDayIndex === idx) setDragOverDayIndex(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (draggedDayIndex !== null) {
                            handleReorderDays(draggedDayIndex, idx);
                          }
                          setDraggedDayIndex(null);
                          setDragOverDayIndex(null);
                        }}
                        onDragEnd={() => {
                          setDraggedDayIndex(null);
                          setDragOverDayIndex(null);
                        }}
                        onClick={() => setActiveDayIndex(idx)}
                        className={`group px-2.5 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer whitespace-nowrap border shrink-0 flex items-center gap-1.5 select-none ${
                          isDragged
                            ? "opacity-40 border-dashed border-emerald-500 scale-95"
                            : isDragOver
                            ? "bg-emerald-50 border-emerald-500 ring-2 ring-emerald-400"
                            : activeDayIndex === idx
                            ? "bg-[#0b2240] text-white border-[#0b2240] shadow-sm"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                        title="Klicken zum Auswählen, Greifen zum Verschieben"
                      >
                        <GripVertical className="w-3 h-3 opacity-40 group-hover:opacity-100 cursor-grab active:cursor-grabbing shrink-0" />
                        <span className="font-black text-slate-800">{day.dayName}</span>
                        <button
                          type="button"
                          onClick={(e) => handleCycleDayType(idx, e)}
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-black cursor-pointer transition-all hover:scale-105 border ${
                            day.type === "match"
                              ? "bg-amber-400 text-slate-950 border-amber-300 shadow-2xs"
                              : day.type === "rest"
                              ? "bg-slate-200 text-slate-700 border-slate-300"
                              : "bg-emerald-600 text-white border-emerald-500 shadow-2xs"
                          }`}
                          title="Klicken zum schnellen Wechseln: ⚽ Training ➔ 🏆 Matchday ➔ 🧘 Frei"
                        >
                          {day.type === "match" ? "🏆 MD" : day.type === "rest" ? "🧘 Frei" : "⚽ TE"}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteDay(idx, e)}
                          className="opacity-50 group-hover:opacity-100 hover:text-red-600 hover:bg-red-50 p-1 rounded ml-0.5 cursor-pointer transition-colors"
                          title={`Tag "${day.dayName}" löschen`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Active Day Detail Card */}
                {currentDays[activeDayIndex] && (() => {
                  const day = currentDays[activeDayIndex];
                  const idx = activeDayIndex;
                  const daySessions = getDaySessions(day);
                  return (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 sm:p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                        <div className="flex items-center gap-2">
                          <div className="bg-[#0b2240] text-white px-3 py-1 rounded-lg text-sm font-black tracking-wide uppercase shadow-2xs">
                            {day.dayName}
                          </div>
                          <select
                            value={day.type || "training"}
                            onChange={(e) => handleUpdateDayType(idx, e.target.value as any)}
                            className={`text-xs font-black rounded-lg px-2.5 py-1 cursor-pointer transition-all border shadow-2xs ${
                              day.type === "match"
                                ? "bg-amber-100 text-amber-950 border-amber-300"
                                : day.type === "rest"
                                ? "bg-slate-100 text-slate-800 border-slate-300"
                                : "bg-emerald-50 text-emerald-900 border-emerald-300"
                            }`}
                            title="Tagestyp auswählen: Training, Matchday oder Ruhetag/Frei"
                          >
                            <option value="training">⚽ Trainingstag (TE)</option>
                            <option value="match">🏆 Spieltag / Matchday (MD)</option>
                            <option value="rest">🧘 Ruhetag / Frei (Pause)</option>
                          </select>
                        </div>

                        {/* Reorder Buttons & Delete */}
                        <div className="flex items-center gap-1.5">
                          <div className="flex items-center bg-white border border-slate-300 rounded-lg p-0.5 shadow-2xs">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleReorderDays(idx, idx - 1)}
                              className={`p-1 rounded text-xs font-bold transition-colors ${
                                idx === 0 ? "opacity-30 cursor-not-allowed" : "text-slate-700 hover:bg-slate-100 cursor-pointer"
                              }`}
                              title="Tag nach links verschieben"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-[10px] font-extrabold text-slate-500 px-1.5 select-none">
                              {idx + 1} / {currentDays.length}
                            </span>
                            <button
                              type="button"
                              disabled={idx === currentDays.length - 1}
                              onClick={() => handleReorderDays(idx, idx + 1)}
                              className={`p-1 rounded text-xs font-bold transition-colors ${
                                idx === currentDays.length - 1 ? "opacity-30 cursor-not-allowed" : "text-slate-700 hover:bg-slate-100 cursor-pointer"
                              }`}
                              title="Tag nach rechts verschieben"
                            >
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1 bg-white border border-slate-300 rounded px-2 py-0.5 text-xs font-bold text-slate-700">
                            <Clock className="w-3 h-3 text-slate-500" />
                            <input
                              type="number"
                              value={day.durationMinutes ? day.durationMinutes : (day.type === "rest" ? "" : 90)}
                              placeholder={day.type === "rest" ? "" : "90"}
                              onChange={(e) => {
                                const copy = [...currentDays];
                                copy[idx] = { ...copy[idx], durationMinutes: e.target.value ? Number(e.target.value) : 0 };
                                onUpdateWeek(week.id, { trainingDays: copy });
                              }}
                              className="w-8 bg-transparent text-center font-black"
                            />
                            <span>Min.</span>
                          </div>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={(e) => handleDeleteDay(idx, e)}
                            className="text-red-600 border-red-200 hover:bg-red-50 hover:border-red-300 text-xs font-bold h-7 px-2 gap-1 rounded-lg cursor-pointer"
                            title={`Tag "${day.dayName}" löschen`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Löschen</span>
                          </Button>
                        </div>
                      </div>

                      {day.type === "rest" ? (
                        /* FREIES NOTIZFELD BEI RUHETAG / FREI */
                        <div className="bg-white border border-slate-200/90 rounded-xl p-3.5 sm:p-4 space-y-3.5 shadow-2xs">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                            <div className="flex items-center gap-2.5">
                              <span className="p-2 rounded-xl bg-sky-50 text-sky-700 border border-sky-200">
                                <Coffee className="w-4 h-4" />
                              </span>
                              <div>
                                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                                  <span>Freier Tag / Regeneration & Notizen</span>
                                </h4>
                                <p className="text-[11px] text-slate-500">
                                  Keine taktische Einheit geplant. Nutze dieses Notizfeld für Regenerationshinweise, Hausaufgaben oder Absprachen.
                                </p>
                              </div>
                            </div>
                            <Badge className="bg-slate-100 text-slate-700 border-slate-300 text-[11px] font-bold">
                              🧘 Trainingsfrei
                            </Badge>
                          </div>

                          {/* Quick Chips for Rest Day notes */}
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-slate-500 tracking-wider block">
                              Schnellauswahl & Bausteine hinzufügen:
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                "Voller Ruhetag / Trainingsfrei",
                                "Aktive Regeneration (Auslaufen & Blackroll / Mobility)",
                                "Individuelles Stabi- & Kraftprogramm",
                                "Schule / Hausaufgaben & Klausurvorbereitung",
                                "Physiotherapie / Massage / Reha",
                                "Videoanalyse (Eigenstudium)",
                                "Mentale Pause & Erholung"
                              ].map((preset) => (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => {
                                    const currentNotes = day.notes || "";
                                    const newNotes = currentNotes ? `${currentNotes}\n• ${preset}` : preset;
                                    const copy = [...currentDays];
                                    copy[idx] = {
                                      ...copy[idx],
                                      notes: newNotes,
                                      focus: copy[idx].focus || preset,
                                      learningGoal: copy[idx].learningGoal || preset
                                    };
                                    onUpdateWeek(week.id, { trainingDays: copy });
                                  }}
                                  className="text-[11px] font-medium bg-slate-50 hover:bg-sky-50 hover:text-sky-800 hover:border-sky-300 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                                >
                                  + {preset}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Freies Notizfeld */}
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-black uppercase text-slate-700 tracking-wider flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5 text-sky-600" />
                                Freies Notizfeld für diesen Tag
                              </label>
                              <span className="text-[10px] text-slate-400">Automatisch im Wochenplan hinterlegt</span>
                            </div>
                            <Textarea
                              value={day.notes || day.learningGoal || day.focus || ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                const copy = [...currentDays];
                                copy[idx] = {
                                  ...copy[idx],
                                  notes: val,
                                  focus: val,
                                  learningGoal: val
                                };
                                onUpdateWeek(week.id, { trainingDays: copy });
                              }}
                              placeholder="Freie Notizen zum Ruhetag eingeben (z.B. Hausaufgaben, Erholungsanweisungen, Blackroll-Dauer, Ernährungsempfehlungen, schulische Termine, Reha-Maßnahmen)..."
                              className="text-xs sm:text-[13px] bg-slate-50/60 border-slate-300 rounded-xl p-3 min-h-[140px] leading-relaxed resize-y focus:ring-2 focus:ring-sky-500 focus:bg-white text-slate-900 shadow-2xs"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {/* 1. Schwerpunkttag */}
                          <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider block">Schwerpunkttag</label>
                            <input
                              type="text"
                              list="cockpit-dayfunction-options"
                              value={day.dayFunction || ""}
                              onChange={(e) => {
                                const copy = [...currentDays];
                                copy[idx] = { ...copy[idx], dayFunction: e.target.value };
                                onUpdateWeek(week.id, { trainingDays: copy });
                              }}
                              placeholder="z.B. Entwickeln (Schwerpunkt), Zweikampftag, Aktivieren..."
                              className="w-full bg-white border border-slate-300 text-xs font-bold rounded-lg px-2.5 py-1.5 text-slate-900 focus:ring-2 focus:ring-blue-500 shadow-2xs"
                            />
                          </div>

                          {/* 2. Prinzip */}
                          <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider block">Prinzip</label>
                            <PrincipleSelect
                              value={day.principle || ""}
                              onChange={(val) => {
                                const copy = [...currentDays];
                                copy[idx] = { ...copy[idx], principle: val };
                                onUpdateWeek(week.id, { trainingDays: copy });
                              }}
                              placeholder="z.B. Rest, Linie Brechen, Gierig..."
                              variant="compact"
                              multiple={true}
                            />
                          </div>

                          {/* 3. Methodische Hinweise */}
                          <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider block">Methodische Hinweise</label>
                            <input
                              type="text"
                              list="cockpit-methodology-options"
                              value={day.methodology || ""}
                              onChange={(e) => {
                                const copy = [...currentDays];
                                copy[idx] = { ...copy[idx], methodology: e.target.value };
                                onUpdateWeek(week.id, { trainingDays: copy });
                              }}
                              placeholder="z.B. Spielform, Positionsspiel, Rondo..."
                              className="w-full bg-white border border-slate-300 text-xs font-semibold rounded-lg px-2.5 py-1.5 text-slate-900"
                            />
                          </div>

                          {/* 4. Spielphase & Unterphase */}
                          <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                            <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider block">
                              🔄 Spielphase & Unterphase
                            </label>
                            <GamePhaseSelect
                              value={day.gamePhase || ""}
                              onChange={(val) => {
                                const copy = [...currentDays];
                                copy[idx] = { ...copy[idx], gamePhase: val };
                                onUpdateWeek(week.id, { trainingDays: copy });
                              }}
                              placeholder={week.gamePhase || "Spielphase für diesen Tag wählen..."}
                              variant="compact"
                            />
                          </div>

                          {/* 5. Trainingsziel */}
                          <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                            <label className="text-[11px] font-black text-slate-700 uppercase tracking-wider block">Trainingsziel</label>
                            <Textarea
                              value={day.learningGoal || day.dailyGoal || day.focus || ""}
                              onChange={(e) => {
                                const copy = [...currentDays];
                                const val = e.target.value;
                                copy[idx] = { ...copy[idx], learningGoal: val, dailyGoal: val, focus: val };
                                onUpdateWeek(week.id, { trainingDays: copy });
                              }}
                              placeholder="Trainingsziel und Schwerpunkt formulieren..."
                              className="text-xs sm:text-[13px] bg-white border-slate-300 rounded-lg p-2.5 min-h-[75px] leading-relaxed resize-y focus:ring-2 focus:ring-blue-500 text-slate-900"
                            />
                          </div>

                          {/* 6. Physische Belastung */}
                          <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider block">Physische Belastung</label>
                            <select
                              value={day.intensity}
                              onChange={(e) => {
                                const copy = [...currentDays];
                                copy[idx] = { ...copy[idx], intensity: e.target.value as any };
                                onUpdateWeek(week.id, { trainingDays: copy });
                              }}
                              className={`w-full text-xs font-bold rounded-lg p-2 border ${
                                day.intensity === "High"
                                  ? "bg-red-50 text-red-800 border-red-300"
                                  : day.intensity === "Medium"
                                  ? "bg-amber-50 text-amber-800 border-amber-300"
                                  : day.intensity === "Recovery"
                                  ? "bg-sky-50 text-sky-800 border-sky-300"
                                  : "bg-emerald-50 text-emerald-800 border-emerald-300"
                              }`}
                            >
                              <option value="Low">🟢 Gering (Low)</option>
                              <option value="Medium">🟡 Mittel (Medium)</option>
                              <option value="High">🔴 Hoch (High)</option>
                              <option value="Recovery">🔵 Regenerativ</option>
                            </select>
                          </div>

                          {/* 7. Kognitive Belastung */}
                          <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider block">Kognitive Belastung</label>
                            <select
                              value={day.cognitiveLoad || "Mittel"}
                              onChange={(e) => {
                                const copy = [...currentDays];
                                copy[idx] = { ...copy[idx], cognitiveLoad: e.target.value as any };
                                onUpdateWeek(week.id, { trainingDays: copy });
                              }}
                              className="w-full bg-white border border-slate-300 text-xs font-bold rounded-lg p-2 text-slate-800"
                            >
                              <option value="Niedrig">🟢 Niedrig</option>
                              <option value="Mittel">🟡 Mittel</option>
                              <option value="Hoch">🔴 Hoch</option>
                              <option value="Sehr hoch">🟣 Sehr hoch</option>
                            </select>
                          </div>

                          {/* 8. Videoanalyse */}
                          <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider block">Videoanalyse</label>
                            <input
                              type="text"
                              value={day.videoInput || ""}
                              onChange={(e) => {
                                const copy = [...currentDays];
                                copy[idx] = { ...copy[idx], videoInput: e.target.value };
                                onUpdateWeek(week.id, { trainingDays: copy });
                              }}
                              placeholder="z.B. Clip Gegneranalyse (10 Min.)"
                              className="w-full bg-white border border-slate-300 text-xs rounded-lg px-2.5 py-1.5 text-slate-800"
                            />
                          </div>

                          {/* 9. Trainerteam */}
                          <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider block">Trainerteam</label>
                            <input
                              type="text"
                              value={day.coachTeam || ""}
                              onChange={(e) => {
                                const copy = [...currentDays];
                                copy[idx] = { ...copy[idx], coachTeam: e.target.value };
                                onUpdateWeek(week.id, { trainingDays: copy });
                              }}
                              placeholder="z.B. Cheftrainer + Co-Trainer"
                              className="w-full bg-white border border-slate-300 text-xs rounded-lg px-2.5 py-1.5 text-slate-800"
                            />
                          </div>

                          {/* 10. Athletik */}
                          <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider block">Athletik</label>
                            <input
                              type="text"
                              value={day.athletics || day.specialistInput || ""}
                              onChange={(e) => {
                                const copy = [...currentDays];
                                copy[idx] = { ...copy[idx], athletics: e.target.value, specialistInput: e.target.value };
                                onUpdateWeek(week.id, { trainingDays: copy });
                              }}
                              placeholder="z.B. 15 Min. Schnelligkeit / Warm-up"
                              className="w-full bg-white border border-slate-300 text-xs rounded-lg px-2.5 py-1.5 text-slate-800"
                            />
                          </div>

                          {/* 11. Torwart */}
                          <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider block">Torwart</label>
                            <input
                              type="text"
                              value={day.goalkeeper || ""}
                              onChange={(e) => {
                                const copy = [...currentDays];
                                copy[idx] = { ...copy[idx], goalkeeper: e.target.value };
                                onUpdateWeek(week.id, { trainingDays: copy });
                              }}
                              placeholder="z.B. TW-Trainer 20 Min. / Spieleröffnung"
                              className="w-full bg-white border border-slate-300 text-xs rounded-lg px-2.5 py-1.5 text-slate-800"
                            />
                          </div>

                          {/* 12. Spieleranzahl, Platz, Trainingsdauer */}
                          <div className="space-y-1 sm:col-span-2 lg:col-span-3 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                            <label className="text-[10px] font-black text-slate-700 uppercase tracking-wider block">
                              ⚙️ Spieleranzahl, Platz & Trainingsdauer
                            </label>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <div>
                                <span className="text-[9px] font-bold text-slate-500 block mb-0.5">Spieleranzahl</span>
                                <input
                                  type="text"
                                  value={day.playerCount || ""}
                                  onChange={(e) => {
                                    const copy = [...currentDays];
                                    copy[idx] = { ...copy[idx], playerCount: e.target.value };
                                    onUpdateWeek(week.id, { trainingDays: copy });
                                  }}
                                  placeholder="z.B. 18 Feld + 2 TW"
                                  className="w-full bg-white border border-slate-300 text-xs font-semibold rounded-lg px-2.5 py-1 text-slate-800"
                                />
                              </div>
                              <div>
                                <span className="text-[9px] font-bold text-slate-500 block mb-0.5">Platz / Anlage</span>
                                <input
                                  type="text"
                                  value={day.pitch || ""}
                                  onChange={(e) => {
                                    const copy = [...currentDays];
                                    copy[idx] = { ...copy[idx], pitch: e.target.value };
                                    onUpdateWeek(week.id, { trainingDays: copy });
                                  }}
                                  placeholder="z.B. Platz 1 (Rasen)"
                                  className="w-full bg-white border border-slate-300 text-xs font-semibold rounded-lg px-2.5 py-1 text-slate-800"
                                />
                              </div>
                              <div>
                                <span className="text-[9px] font-bold text-slate-500 block mb-0.5">Trainingsdauer</span>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="number"
                                    value={day.durationMinutes || (day.type === "rest" ? 0 : 90)}
                                    onChange={(e) => {
                                      const copy = [...currentDays];
                                      copy[idx] = { ...copy[idx], durationMinutes: Number(e.target.value) };
                                      onUpdateWeek(week.id, { trainingDays: copy });
                                    }}
                                    className="w-20 bg-white border border-slate-300 text-xs font-black rounded-lg px-2.5 py-1 text-center text-slate-800"
                                  />
                                  <span className="text-xs font-bold text-slate-600">Minuten</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Action Bar for Day */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                        {daySessions.length > 0 ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-slate-700 font-extrabold text-xs flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Verknüpfte Einheit:</span>
                              </span>
                              {daySessions.map((s) => (
                                <div key={s.id} className="flex items-center gap-1.5">
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => handleOpenSession(s)}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs h-8 px-3 rounded-lg gap-1.5 shadow-xs cursor-pointer"
                                    title={`Trainingseinheit ${s.team ? `(${s.team}) ` : ''}als Vorschau öffnen`}
                                  >
                                    <Calendar className="w-3.5 h-3.5 text-emerald-200" />
                                    <span className="truncate max-w-[220px]">{s.team ? `${s.team} Training` : (s.title || "Einheit anzeigen")}</span>
                                    <ExternalLink className="w-3 h-3 ml-0.5 opacity-80" />
                                  </Button>
                                  {onEditSessionDirect && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      onClick={() => onEditSessionDirect(s.id)}
                                      className="border-slate-300 hover:border-emerald-500 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 font-bold text-xs h-8 px-2.5 rounded-lg gap-1 cursor-pointer"
                                      title="Einheit im Trainings-Editor öffnen und bearbeiten"
                                    >
                                      <Pencil className="w-3 h-3 text-emerald-600" />
                                      <span className="hidden sm:inline">Bearbeiten</span>
                                    </Button>
                                  )}
                                </div>
                              ))}
                            </div>
                            {onPlanSessionDirect && day.type !== "rest" && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  onPlanSessionDirect({
                                    title: `${day.dayName} – ${day.learningGoal || day.dailyGoal || day.focus || week.tacticalFocus || "Training"}`,
                                    date: day.date || getCalculatedDateForDayLocal(planStartDate, week.weekNumber, day.dayName) || "",
                                    team: planTeam || "",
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
                                    durationMinutes: day.durationMinutes || 90,
                                    athleticNotes: day.athletics || day.specialistInput || "",
                                    goalkeeperNotes: day.goalkeeper || "",
                                    notes: day.notes || "",
                                    weeklyGoal: week.weeklyGoal?.goalDescription || week.learningGoal || week.tacticalFocus || "",
                                    periodizationLink: {
                                      planId: planId || "",
                                      weekId: week.id,
                                      dayId: day.id,
                                      weekNumber: week.weekNumber,
                                      calendarWeek: calculatedIsoKw ? String(calculatedIsoKw) : (week.calendarWeek ? String(week.calendarWeek) : undefined),
                                      dayName: day.dayName,
                                      weeklyGoal: week.weeklyGoal?.goalDescription || week.learningGoal || week.tacticalFocus || ""
                                    }
                                  });
                                }}
                                className="text-xs text-slate-500 hover:text-slate-900 h-8 px-2.5 cursor-pointer"
                              >
                                + Weitere Einheit planen
                              </Button>
                            )}
                          </div>
                        ) : (
                          onPlanSessionDirect && day.type !== "rest" && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => {
                                onPlanSessionDirect({
                                  title: `${day.dayName} – ${day.learningGoal || day.dailyGoal || day.focus || week.tacticalFocus || "Training"}`,
                                  date: day.date || getCalculatedDateForDayLocal(planStartDate, week.weekNumber, day.dayName) || "",
                                  team: planTeam || "",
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
                                  durationMinutes: day.durationMinutes || 90,
                                  athleticNotes: day.athletics || day.specialistInput || "",
                                  goalkeeperNotes: day.goalkeeper || "",
                                  notes: day.notes || "",
                                  weeklyGoal: week.weeklyGoal?.goalDescription || week.learningGoal || week.tacticalFocus || "",
                                  periodizationLink: {
                                    planId: planId || "",
                                    weekId: week.id,
                                    dayId: day.id,
                                    weekNumber: week.weekNumber,
                                    calendarWeek: calculatedIsoKw ? String(calculatedIsoKw) : (week.calendarWeek ? String(week.calendarWeek) : undefined),
                                    dayName: day.dayName,
                                    weeklyGoal: week.weeklyGoal?.goalDescription || week.learningGoal || week.tacticalFocus || ""
                                  }
                                });
                              }}
                              className="text-xs font-bold bg-[#0b2240] hover:bg-slate-800 text-white rounded-lg h-8 px-3 gap-1.5 cursor-pointer"
                            >
                              <Calendar className="w-3.5 h-3.5" />
                              <span>Einheit im Planer anlegen</span>
                            </Button>
                          )
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* VIEW MODE 2: HORIZONTAL MATRIX TABLE (Original DIN A4 Layout, default & for print) */}
            <div className={`p-2 sm:p-3 overflow-x-auto ${dramaturgyDisplay === "cards" ? "hidden print:block" : "block"}`}>
              {/* Quick Day Focus Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 px-1 print:hidden">
                <div className="flex items-center gap-1.5 text-slate-700">
                  <Eye className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="font-extrabold text-[11px] text-[#0b2240]">
                    Fokus-Tag (breiter dargestellt):
                  </span>
                  <span className="text-[10px] text-slate-500 hidden sm:inline">
                    Klicke auf einen Tag in der Tabelle oder hier in der Leiste, um ihn zu vergrößern.
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {currentDays.map((d, i) => {
                    const isSel = i === activeDayIndex;
                    return (
                      <button
                        key={d.id || i}
                        type="button"
                        onClick={() => setActiveDayIndex(i)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                          isSel
                            ? "bg-[#0b2240] text-white shadow-xs ring-2 ring-emerald-400"
                            : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
                        }`}
                        title={`${d.dayName} vergrößert darstellen`}
                      >
                        <span>{d.dayName}</span>
                        <span className={`text-[9px] px-1.5 py-0.2 rounded font-extrabold ${
                          isSel ? "bg-emerald-400 text-slate-950 font-black" : "bg-slate-100 text-slate-500"
                        }`}>
                          {isSel ? "Breit" : "Schmal"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <table className="w-full text-xs border-collapse border border-[#0b2240] min-w-[750px] table-fixed print:table-auto">
                <thead>
                  <tr className="bg-[#0b2240] text-white divide-x divide-white/30 border-b border-[#0b2240]">
                    <th
                      style={!isPrintRenderingActive ? { width: "135px", minWidth: "125px", maxWidth: "145px" } : undefined}
                      className="p-2 w-36 text-left font-black text-[11px] uppercase tracking-wider bg-[#07162c] print:w-auto"
                    >
                      <div className="flex items-center justify-between">
                        <span>TAG</span>
                        <span className="text-[9px] text-emerald-400/80 font-normal hidden sm:inline print:hidden" title="Tage per Drag & Drop nach links/rechts verschiebbar">
                          (⇄ Ziehen)
                        </span>
                      </div>
                    </th>
                    {currentDays.map((day, idx) => {
                      const isDragged = draggedDayIndex === idx;
                      const isDragOver = dragOverDayIndex === idx;
                      const isSelected = activeDayIndex === idx;
                      const isExpanded = isSelected && !isPrintRenderingActive;
                      return (
                        <th
                          key={day.id || idx}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.effectAllowed = "move";
                            e.dataTransfer.setData("text/plain", `${idx}`);
                            setDraggedDayIndex(idx);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = "move";
                          }}
                          onDragEnter={() => {
                            if (draggedDayIndex !== null && draggedDayIndex !== idx) {
                              setDragOverDayIndex(idx);
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverDayIndex === idx) setDragOverDayIndex(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            if (draggedDayIndex !== null) {
                              handleReorderDays(draggedDayIndex, idx);
                            }
                            setDraggedDayIndex(null);
                            setDragOverDayIndex(null);
                          }}
                          onDragEnd={() => {
                            setDraggedDayIndex(null);
                            setDragOverDayIndex(null);
                          }}
                          onClick={() => setActiveDayIndex(idx)}
                          style={!isPrintRenderingActive ? {
                            width: isExpanded ? "420px" : "125px",
                            minWidth: isExpanded ? "340px" : "110px",
                            maxWidth: isExpanded ? "520px" : "145px",
                          } : undefined}
                          className={`p-1.5 sm:p-2 text-center font-black text-xs transition-all select-none relative group cursor-pointer ${
                            isDragged
                              ? "opacity-40 bg-blue-900 border-dashed border-emerald-400"
                              : isDragOver
                              ? "bg-[#184680] ring-2 ring-emerald-400 ring-inset"
                              : isExpanded
                              ? "bg-[#10335e] ring-2 ring-emerald-400 ring-inset shadow-md"
                              : "bg-[#0b2240] hover:bg-[#143764] opacity-95 hover:opacity-100"
                          } print:w-auto print:min-w-0 print:max-w-none print:bg-[#0b2240] print:ring-0`}
                          title={isExpanded ? `${day.dayName} (Fokus-Tag aktiv)` : `Klicken, um ${day.dayName} vergrößert darzustellen`}
                        >
                          <div className="flex flex-col items-center gap-1">
                            {/* Drag handle & action row */}
                            <div className="w-full flex items-center justify-between gap-1 text-[10px] print:hidden">
                              {/* Move Left */}
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleReorderDays(idx, idx - 1);
                                }}
                                className={`p-0.5 rounded transition-colors ${
                                  idx === 0 ? "opacity-20 cursor-not-allowed" : "text-white/70 hover:text-white hover:bg-white/20 cursor-pointer"
                                }`}
                                title="Tag nach links verschieben"
                              >
                                <ChevronLeft className="w-3 h-3" />
                              </button>

                              {/* Grip Handle / Active Badge */}
                              {isExpanded ? (
                                <div
                                  className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 font-black text-[9px] shadow-xs"
                                  title="Dieser Tag ist aktuell vergrößert dargestellt"
                                >
                                  <Eye className="w-2.5 h-2.5" />
                                  <span>BREIT (FOKUS)</span>
                                </div>
                              ) : (
                                <div
                                  className="flex items-center gap-0.5 px-1 py-0.5 rounded bg-white/10 hover:bg-white/20 cursor-grab active:cursor-grabbing text-white/80"
                                  title="Tag greifen und nach links/rechts ziehen (Drag & Drop)"
                                >
                                  <GripVertical className="w-3 h-3 text-white/70" />
                                </div>
                              )}

                              {/* Move Right & Delete */}
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  disabled={idx === currentDays.length - 1}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleReorderDays(idx, idx + 1);
                                  }}
                                  className={`p-0.5 rounded transition-colors ${
                                    idx === currentDays.length - 1 ? "opacity-20 cursor-not-allowed" : "text-white/70 hover:text-white hover:bg-white/20 cursor-pointer"
                                  }`}
                                  title="Tag nach rechts verschieben"
                                >
                                  <ChevronRight className="w-3 h-3" />
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteDay(idx, e);
                                  }}
                                  className="p-0.5 rounded text-red-300 hover:text-white hover:bg-red-600/80 cursor-pointer transition-colors"
                                  title={`Tag "${day.dayName}" löschen`}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            {/* Fixed Wochentag Row */}
                            <div className="w-full text-center pt-0.5">
                              <span className={`${isExpanded ? "text-sm sm:text-base font-black" : "text-xs font-bold"} text-white uppercase tracking-wider block truncate`}>
                                {day.dayName}
                              </span>
                              {(() => {
                                const calcDate = getCalculatedDateForDayLocal(planStartDate, week.weekNumber, day.dayName);
                                if (!calcDate) return null;
                                const parts = calcDate.split("-");
                                const dateFormatted = parts.length === 3 ? `${parts[2]}.${parts[1]}.` : calcDate;
                                return (
                                  <span className="text-[10px] text-emerald-300/90 font-mono font-bold block mt-0.5">
                                    {dateFormatted}
                                  </span>
                                );
                              })()}
                            </div>

                            {/* Editable Tagestyp & Icon Selector */}
                            <div className="w-full flex items-center justify-center mt-1">
                              <div className="print:hidden w-full">
                                {isExpanded ? (
                                  <select
                                    value={day.type || "training"}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={(e) => handleUpdateDayType(idx, e.target.value as any)}
                                    className={`w-full text-[11px] font-black rounded-lg px-2 py-1 cursor-pointer transition-all border shadow-xs text-center ${
                                      day.type === "match"
                                        ? "bg-amber-400 text-slate-950 border-amber-300 hover:bg-amber-300"
                                        : day.type === "rest"
                                        ? "bg-slate-700 text-sky-200 border-slate-600 hover:bg-slate-600"
                                        : "bg-emerald-600 text-white border-emerald-500 hover:bg-emerald-500"
                                    }`}
                                    title="Tagestyp bearbeiten: ⚽ Training, 🏆 Matchday, 🧘 Frei"
                                  >
                                    <option value="training" className="text-slate-900 bg-white">⚽ Training</option>
                                    <option value="match" className="text-slate-900 bg-white">🏆 Matchday</option>
                                    <option value="rest" className="text-slate-900 bg-white">🧘 Frei</option>
                                  </select>
                                ) : (
                                  <div className="flex flex-col items-center gap-0.5">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleCycleDayType(idx, e);
                                      }}
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-black border truncate w-full ${
                                        day.type === "match"
                                          ? "bg-amber-400 text-slate-950 border-amber-300"
                                          : day.type === "rest"
                                          ? "bg-slate-700 text-sky-200 border-slate-600"
                                          : "bg-emerald-600 text-white border-emerald-500"
                                      }`}
                                      title="Klicken zum schnellen Tagestyp-Wechsel"
                                    >
                                      {day.type === "match" ? "🏆 MD" : day.type === "rest" ? "🧘 Frei" : "⚽ TE"}
                                    </button>
                                    <span className="text-[9px] text-emerald-300/80 font-bold group-hover:text-white flex items-center gap-0.5">
                                      <Maximize2 className="w-2.5 h-2.5" /> Breit
                                    </span>
                                  </div>
                                )}
                              </div>
                              <div className="hidden print:block text-[11px] font-black text-white">
                                {day.type === "match" ? "🏆 Matchday" : day.type === "rest" ? "🧘 Frei / Pause" : "⚽ Training"}
                              </div>
                            </div>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300">
                  {/* ROW 1: SCHWERPUNKTTAG */}
                  <tr className="divide-x divide-slate-300 hover:bg-slate-50/50">
                    <td
                      style={!isPrintRenderingActive ? { width: "135px", minWidth: "125px", maxWidth: "145px" } : undefined}
                      className="p-2 bg-slate-100 font-black text-slate-800 text-[10px] uppercase print:w-auto"
                    >
                      Schwerpunkttag
                    </td>
                    {currentDays.map((day, idx) => {
                      const isExpanded = activeDayIndex === idx && !isPrintRenderingActive;
                      return (
                        <td
                          key={day.id || idx}
                          onClick={() => setActiveDayIndex(idx)}
                          style={!isPrintRenderingActive ? {
                            width: isExpanded ? "420px" : "125px",
                            minWidth: isExpanded ? "340px" : "110px",
                            maxWidth: isExpanded ? "520px" : "145px",
                          } : undefined}
                          className={`${isExpanded ? "p-2 bg-emerald-50/15 border-x-2 border-emerald-500/40" : "p-1 sm:p-1.5 hover:bg-slate-100/60 cursor-pointer"} transition-all print:w-auto print:p-1.5 print:bg-transparent print:border-0`}
                        >
                          <input
                            type="text"
                            list="cockpit-dayfunction-options"
                            value={day.dayFunction || ""}
                            onFocus={() => setActiveDayIndex(idx)}
                            onChange={(e) => {
                              handleUpdateDay(idx, { dayFunction: e.target.value });
                            }}
                            placeholder={day.type === "rest" ? "" : isExpanded ? "z.B. Entwickeln / Zweikampf" : "Schwerpunkt..."}
                            className={`w-full bg-white border border-slate-200 font-bold rounded text-slate-900 focus:ring-1 focus:ring-blue-500 shadow-2xs ${
                              isExpanded ? "text-xs px-2 py-1.5" : "text-[10px] px-1 py-1 truncate"
                            }`}
                          />
                        </td>
                      );
                    })}
                  </tr>

                  {/* ROW 2: TRAININGSZIEL */}
                  <tr className="divide-x divide-slate-300 hover:bg-slate-50/50">
                    <td
                      style={!isPrintRenderingActive ? { width: "135px", minWidth: "125px", maxWidth: "145px" } : undefined}
                      className="p-2 bg-slate-100 font-black text-slate-800 text-[10px] uppercase print:w-auto"
                    >
                      Trainingsziel
                    </td>
                    {currentDays.map((day, idx) => {
                      const isExpanded = activeDayIndex === idx && !isPrintRenderingActive;
                      return (
                        <td
                          key={day.id || idx}
                          onClick={() => setActiveDayIndex(idx)}
                          style={!isPrintRenderingActive ? {
                            width: isExpanded ? "420px" : "125px",
                            minWidth: isExpanded ? "340px" : "110px",
                            maxWidth: isExpanded ? "520px" : "145px",
                          } : undefined}
                          className={`${isExpanded ? "p-2 bg-emerald-50/15 border-x-2 border-emerald-500/40" : "p-1 sm:p-1.5 hover:bg-slate-100/60 cursor-pointer"} transition-all print:w-auto print:p-1.5 print:bg-transparent print:border-0`}
                        >
                          <Textarea
                            value={day.learningGoal || day.dailyGoal || day.focus || day.notes || ""}
                            onFocus={() => setActiveDayIndex(idx)}
                            onChange={(e) => {
                              const val = e.target.value;
                              handleUpdateDay(idx, { notes: val, learningGoal: val, dailyGoal: val, focus: val });
                            }}
                            placeholder={day.type === "rest" ? "" : "Trainingsziel..."}
                            className={`rounded leading-tight w-full ${
                              isExpanded ? "text-xs min-h-[75px] p-2" : "text-[10px] min-h-[46px] p-1.5"
                            } ${
                              day.type === "rest" ? "bg-white border-slate-200 text-slate-900 placeholder:text-slate-400" : "bg-white border-slate-200 text-slate-900"
                            }`}
                          />
                        </td>
                      );
                    })}
                  </tr>

                  {/* ROW 3: SPIELPHASE & UNTERPHASE (Dropdown) */}
                  <tr className="divide-x divide-slate-300 hover:bg-slate-50/50 bg-emerald-50/20">
                    <td
                      style={!isPrintRenderingActive ? { width: "135px", minWidth: "125px", maxWidth: "145px" } : undefined}
                      className="p-2 bg-emerald-50/80 font-black text-emerald-900 text-[10px] uppercase print:w-auto"
                    >
                      <div className="flex items-center gap-1">
                        <span>🔄</span>
                        <span>Spielphase</span>
                      </div>
                    </td>
                    {currentDays.map((day, idx) => {
                      const isExpanded = activeDayIndex === idx && !isPrintRenderingActive;
                      return (
                        <td
                          key={day.id || idx}
                          onClick={() => setActiveDayIndex(idx)}
                          style={!isPrintRenderingActive ? {
                            width: isExpanded ? "420px" : "125px",
                            minWidth: isExpanded ? "340px" : "110px",
                            maxWidth: isExpanded ? "520px" : "145px",
                          } : undefined}
                          className={`${isExpanded ? "p-2 bg-emerald-50/20 border-x-2 border-emerald-500/40" : "p-1 sm:p-1.5 hover:bg-slate-100/60 cursor-pointer"} transition-all print:w-auto print:p-1.5 print:bg-transparent print:border-0`}
                        >
                          {day.type === "rest" ? (
                            <div className="text-center text-[10px] font-semibold text-slate-400 py-1 bg-slate-50/60 border border-slate-200/80 rounded-md truncate">
                              –
                            </div>
                          ) : (
                            <GamePhaseSelect
                              value={day.gamePhase || ""}
                              onChange={(val) => {
                                handleUpdateDay(idx, { gamePhase: val });
                              }}
                              placeholder={week.gamePhase || "Spielphase..."}
                              variant="table-inline"
                            />
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* ROW 4: PRINZIP */}
                  <tr className="divide-x divide-slate-300 hover:bg-slate-50/50">
                    <td
                      style={!isPrintRenderingActive ? { width: "135px", minWidth: "125px", maxWidth: "145px" } : undefined}
                      className="p-2 bg-slate-100 font-black text-slate-800 text-[10px] uppercase print:w-auto"
                    >
                      Prinzip
                    </td>
                    {currentDays.map((day, idx) => {
                      const isExpanded = activeDayIndex === idx && !isPrintRenderingActive;
                      return (
                        <td
                          key={day.id || idx}
                          onClick={() => setActiveDayIndex(idx)}
                          style={!isPrintRenderingActive ? {
                            width: isExpanded ? "420px" : "125px",
                            minWidth: isExpanded ? "340px" : "110px",
                            maxWidth: isExpanded ? "520px" : "145px",
                          } : undefined}
                          className={`${isExpanded ? "p-2 bg-emerald-50/15 border-x-2 border-emerald-500/40" : "p-1 hover:bg-slate-100/60 cursor-pointer"} transition-all print:w-auto print:p-1 print:bg-transparent print:border-0`}
                        >
                          <PrincipleSelect
                            value={day.principle || ""}
                            onChange={(val) => {
                              handleUpdateDay(idx, { principle: val });
                            }}
                            placeholder={day.type === "rest" ? "" : "Prinzip..."}
                            variant="table-inline"
                            disabled={day.type === "rest"}
                            multiple={true}
                          />
                        </td>
                      );
                    })}
                  </tr>

                  {/* ROW 5: METHODISCHE HINWEISE */}
                  <tr className="divide-x divide-slate-300 hover:bg-slate-50/50">
                    <td
                      style={!isPrintRenderingActive ? { width: "135px", minWidth: "125px", maxWidth: "145px" } : undefined}
                      className="p-2 bg-slate-100 font-black text-slate-800 text-[10px] uppercase print:w-auto"
                    >
                      Methodische Hinweise
                    </td>
                    {currentDays.map((day, idx) => {
                      const isExpanded = activeDayIndex === idx && !isPrintRenderingActive;
                      return (
                        <td
                          key={day.id || idx}
                          onClick={() => setActiveDayIndex(idx)}
                          style={!isPrintRenderingActive ? {
                            width: isExpanded ? "420px" : "125px",
                            minWidth: isExpanded ? "340px" : "110px",
                            maxWidth: isExpanded ? "520px" : "145px",
                          } : undefined}
                          className={`${isExpanded ? "p-2 bg-emerald-50/15 border-x-2 border-emerald-500/40" : "p-1 sm:p-1.5 hover:bg-slate-100/60 cursor-pointer"} transition-all print:w-auto print:p-1.5 print:bg-transparent print:border-0`}
                        >
                          <input
                            type="text"
                            list="cockpit-methodology-options"
                            value={day.methodology || ""}
                            onFocus={() => setActiveDayIndex(idx)}
                            onChange={(e) => {
                              handleUpdateDay(idx, { methodology: e.target.value });
                            }}
                            placeholder={day.type === "rest" ? "" : isExpanded ? "z.B. Spielform / Rondo / 11v11..." : "Methodik..."}
                            className={`w-full bg-white border border-slate-200 rounded text-slate-900 ${
                              isExpanded ? "text-xs font-semibold px-2 py-1.5" : "text-[10px] font-medium px-1 py-1 truncate"
                            }`}
                          />
                        </td>
                      );
                    })}
                  </tr>

                  {/* ROW 6: PHYSISCHE BELASTUNG */}
                  <tr className="divide-x divide-slate-300 hover:bg-slate-50/50">
                    <td
                      style={!isPrintRenderingActive ? { width: "135px", minWidth: "125px", maxWidth: "145px" } : undefined}
                      className="p-2 bg-slate-100 font-black text-slate-800 text-[10px] uppercase print:w-auto"
                    >
                      Physische Belastung
                    </td>
                    {currentDays.map((day, idx) => {
                      const isExpanded = activeDayIndex === idx && !isPrintRenderingActive;
                      return (
                        <td
                          key={day.id || idx}
                          onClick={() => setActiveDayIndex(idx)}
                          style={!isPrintRenderingActive ? {
                            width: isExpanded ? "420px" : "125px",
                            minWidth: isExpanded ? "340px" : "110px",
                            maxWidth: isExpanded ? "520px" : "145px",
                          } : undefined}
                          className={`${isExpanded ? "p-2 bg-emerald-50/15 border-x-2 border-emerald-500/40" : "p-1 sm:p-1.5 hover:bg-slate-100/60 cursor-pointer"} text-center transition-all print:w-auto print:p-1.5 print:bg-transparent print:border-0`}
                        >
                          <select
                            value={day.intensity || ""}
                            onFocus={() => setActiveDayIndex(idx)}
                            onChange={(e) => {
                              handleUpdateDay(idx, { intensity: e.target.value as any });
                            }}
                            className={`w-full font-extrabold rounded border ${
                              isExpanded ? "text-[11px] p-1.5" : "text-[10px] p-1"
                            } ${
                              day.intensity === "High"
                                ? "bg-red-50 text-red-800 border-red-300"
                                : day.intensity === "Medium"
                                ? "bg-amber-50 text-amber-800 border-amber-300"
                                : day.intensity === "Recovery"
                                ? "bg-sky-50 text-sky-800 border-sky-300"
                                : day.intensity === "Low"
                                ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                                : "bg-white text-slate-400 border-slate-200"
                            }`}
                          >
                            <option value="">–</option>
                            <option value="Low">🟢 Gering{isExpanded ? " (Low)" : ""}</option>
                            <option value="Medium">🟡 Mittel{isExpanded ? " (Medium)" : ""}</option>
                            <option value="High">🔴 Hoch{isExpanded ? " (High)" : ""}</option>
                            <option value="Recovery">🔵 Regenerativ</option>
                          </select>
                        </td>
                      );
                    })}
                  </tr>

                  {/* ROW 7: KOGNITIVE BELASTUNG */}
                  <tr className="divide-x divide-slate-300 hover:bg-slate-50/50">
                    <td
                      style={!isPrintRenderingActive ? { width: "135px", minWidth: "125px", maxWidth: "145px" } : undefined}
                      className="p-2 bg-slate-100 font-black text-slate-800 text-[10px] uppercase print:w-auto"
                    >
                      Kognitive Belastung
                    </td>
                    {currentDays.map((day, idx) => {
                      const isExpanded = activeDayIndex === idx && !isPrintRenderingActive;
                      return (
                        <td
                          key={day.id || idx}
                          onClick={() => setActiveDayIndex(idx)}
                          style={!isPrintRenderingActive ? {
                            width: isExpanded ? "420px" : "125px",
                            minWidth: isExpanded ? "340px" : "110px",
                            maxWidth: isExpanded ? "520px" : "145px",
                          } : undefined}
                          className={`${isExpanded ? "p-2 bg-emerald-50/15 border-x-2 border-emerald-500/40" : "p-1 sm:p-1.5 hover:bg-slate-100/60 cursor-pointer"} text-center transition-all print:w-auto print:p-1.5 print:bg-transparent print:border-0`}
                        >
                          <select
                            value={day.cognitiveLoad || ""}
                            onFocus={() => setActiveDayIndex(idx)}
                            onChange={(e) => {
                              handleUpdateDay(idx, { cognitiveLoad: e.target.value as any });
                            }}
                            className={`w-full bg-white border border-slate-200 font-bold rounded text-slate-800 ${
                              isExpanded ? "text-[11px] p-1.5" : "text-[10px] p-1"
                            }`}
                          >
                            <option value="">–</option>
                            <option value="Niedrig">🟢 Niedrig</option>
                            <option value="Mittel">🟡 Mittel</option>
                            <option value="Hoch">🔴 Hoch</option>
                            <option value="Sehr hoch">🟣 Sehr hoch</option>
                          </select>
                        </td>
                      );
                    })}
                  </tr>

                  {/* ROW 8: VIDEOANALYSE */}
                  <tr className="divide-x divide-slate-300 hover:bg-slate-50/50">
                    <td
                      style={!isPrintRenderingActive ? { width: "135px", minWidth: "125px", maxWidth: "145px" } : undefined}
                      className="p-2 bg-slate-100 font-black text-slate-800 text-[10px] uppercase print:w-auto"
                    >
                      Videoanalyse
                    </td>
                    {currentDays.map((day, idx) => {
                      const isExpanded = activeDayIndex === idx && !isPrintRenderingActive;
                      return (
                        <td
                          key={day.id || idx}
                          onClick={() => setActiveDayIndex(idx)}
                          style={!isPrintRenderingActive ? {
                            width: isExpanded ? "420px" : "125px",
                            minWidth: isExpanded ? "340px" : "110px",
                            maxWidth: isExpanded ? "520px" : "145px",
                          } : undefined}
                          className={`${isExpanded ? "p-2 bg-emerald-50/15 border-x-2 border-emerald-500/40" : "p-1 sm:p-1.5 hover:bg-slate-100/60 cursor-pointer"} transition-all print:w-auto print:p-1.5 print:bg-transparent print:border-0`}
                        >
                          <input
                            type="text"
                            value={day.videoInput || ""}
                            onFocus={() => setActiveDayIndex(idx)}
                            onChange={(e) => {
                              handleUpdateDay(idx, { videoInput: e.target.value });
                            }}
                            placeholder={day.type === "rest" ? "" : isExpanded ? "z.B. Gegneranalyse 10 Min." : "Video..."}
                            className={`w-full bg-white border border-slate-200 rounded text-slate-800 ${
                              isExpanded ? "text-xs font-medium px-2 py-1.5" : "text-[10px] font-medium px-1 py-1 truncate"
                            }`}
                          />
                        </td>
                      );
                    })}
                  </tr>

                  {/* ROW 9: TRAINERTEAM */}
                  <tr className="divide-x divide-slate-300 hover:bg-slate-50/50">
                    <td
                      style={!isPrintRenderingActive ? { width: "135px", minWidth: "125px", maxWidth: "145px" } : undefined}
                      className="p-2 bg-slate-100 font-black text-slate-800 text-[10px] uppercase print:w-auto"
                    >
                      Trainerteam
                    </td>
                    {currentDays.map((day, idx) => {
                      const isExpanded = activeDayIndex === idx && !isPrintRenderingActive;
                      return (
                        <td
                          key={day.id || idx}
                          onClick={() => setActiveDayIndex(idx)}
                          style={!isPrintRenderingActive ? {
                            width: isExpanded ? "420px" : "125px",
                            minWidth: isExpanded ? "340px" : "110px",
                            maxWidth: isExpanded ? "520px" : "145px",
                          } : undefined}
                          className={`${isExpanded ? "p-2 bg-emerald-50/15 border-x-2 border-emerald-500/40" : "p-1 sm:p-1.5 hover:bg-slate-100/60 cursor-pointer"} transition-all print:w-auto print:p-1.5 print:bg-transparent print:border-0`}
                        >
                          <input
                            type="text"
                            value={day.coachTeam || ""}
                            onFocus={() => setActiveDayIndex(idx)}
                            onChange={(e) => {
                              handleUpdateDay(idx, { coachTeam: e.target.value });
                            }}
                            placeholder={day.type === "rest" ? "" : isExpanded ? "z.B. Cheftrainer + Co-Trainer" : "Trainer..."}
                            className={`w-full bg-white border border-slate-200 rounded text-slate-800 ${
                              isExpanded ? "text-xs font-medium px-2 py-1.5" : "text-[10px] font-medium px-1 py-1 truncate"
                            }`}
                          />
                        </td>
                      );
                    })}
                  </tr>

                  {/* ROW 10: ATHLETIK */}
                  <tr className="divide-x divide-slate-300 hover:bg-slate-50/50">
                    <td
                      style={!isPrintRenderingActive ? { width: "135px", minWidth: "125px", maxWidth: "145px" } : undefined}
                      className="p-2 bg-slate-100 font-black text-slate-800 text-[10px] uppercase print:w-auto"
                    >
                      Athletik
                    </td>
                    {currentDays.map((day, idx) => {
                      const isExpanded = activeDayIndex === idx && !isPrintRenderingActive;
                      return (
                        <td
                          key={day.id || idx}
                          onClick={() => setActiveDayIndex(idx)}
                          style={!isPrintRenderingActive ? {
                            width: isExpanded ? "420px" : "125px",
                            minWidth: isExpanded ? "340px" : "110px",
                            maxWidth: isExpanded ? "520px" : "145px",
                          } : undefined}
                          className={`${isExpanded ? "p-2 bg-emerald-50/15 border-x-2 border-emerald-500/40" : "p-1 sm:p-1.5 hover:bg-slate-100/60 cursor-pointer"} transition-all print:w-auto print:p-1.5 print:bg-transparent print:border-0`}
                        >
                          <input
                            type="text"
                            value={day.athletics || day.specialistInput || ""}
                            onFocus={() => setActiveDayIndex(idx)}
                            onChange={(e) => {
                              handleUpdateDay(idx, { athletics: e.target.value, specialistInput: e.target.value });
                            }}
                            placeholder={day.type === "rest" ? "" : isExpanded ? "z.B. 15 Min. Schnelligkeit / Warm-up" : "Athletik..."}
                            className={`w-full bg-white border border-slate-200 rounded text-slate-800 ${
                              isExpanded ? "text-xs font-medium px-2 py-1.5" : "text-[10px] font-medium px-1 py-1 truncate"
                            }`}
                          />
                        </td>
                      );
                    })}
                  </tr>

                  {/* ROW 11: TORWART */}
                  <tr className="divide-x divide-slate-300 hover:bg-slate-50/50">
                    <td
                      style={!isPrintRenderingActive ? { width: "135px", minWidth: "125px", maxWidth: "145px" } : undefined}
                      className="p-2 bg-slate-100 font-black text-slate-800 text-[10px] uppercase print:w-auto"
                    >
                      Torwart
                    </td>
                    {currentDays.map((day, idx) => {
                      const isExpanded = activeDayIndex === idx && !isPrintRenderingActive;
                      return (
                        <td
                          key={day.id || idx}
                          onClick={() => setActiveDayIndex(idx)}
                          style={!isPrintRenderingActive ? {
                            width: isExpanded ? "420px" : "125px",
                            minWidth: isExpanded ? "340px" : "110px",
                            maxWidth: isExpanded ? "520px" : "145px",
                          } : undefined}
                          className={`${isExpanded ? "p-2 bg-emerald-50/15 border-x-2 border-emerald-500/40" : "p-1 sm:p-1.5 hover:bg-slate-100/60 cursor-pointer"} transition-all print:w-auto print:p-1.5 print:bg-transparent print:border-0`}
                        >
                          <input
                            type="text"
                            value={day.goalkeeper || ""}
                            onFocus={() => setActiveDayIndex(idx)}
                            onChange={(e) => {
                              handleUpdateDay(idx, { goalkeeper: e.target.value });
                            }}
                            placeholder={day.type === "rest" ? "" : isExpanded ? "z.B. TW-Trainer 20 Min. / Spieleröffnung" : "Torwart..."}
                            className={`w-full bg-white border border-slate-200 rounded text-slate-800 ${
                              isExpanded ? "text-xs font-medium px-2 py-1.5" : "text-[10px] font-medium px-1 py-1 truncate"
                            }`}
                          />
                        </td>
                      );
                    })}
                  </tr>

                  {/* ROW 12: SPIELERANZAHL, PLATZ, TRAININGSDAUER */}
                  <tr className="divide-x divide-slate-300 bg-slate-50/90">
                    <td
                      style={!isPrintRenderingActive ? { width: "135px", minWidth: "125px", maxWidth: "145px" } : undefined}
                      className="p-2 bg-slate-200 font-black text-slate-900 text-[10px] uppercase print:w-auto"
                    >
                      Spieleranzahl, Platz, Trainingsdauer
                    </td>
                    {currentDays.map((day, idx) => {
                      const isExpanded = activeDayIndex === idx && !isPrintRenderingActive;
                      const daySessions = getDaySessions(day);
                      return (
                        <td
                          key={day.id || idx}
                          onClick={() => setActiveDayIndex(idx)}
                          style={!isPrintRenderingActive ? {
                            width: isExpanded ? "420px" : "125px",
                            minWidth: isExpanded ? "340px" : "110px",
                            maxWidth: isExpanded ? "520px" : "145px",
                          } : undefined}
                          className={`${isExpanded ? "p-2 bg-emerald-50/15 border-x-2 border-emerald-500/40" : "p-1.5 hover:bg-slate-100/60 cursor-pointer"} text-left align-top transition-all print:w-auto print:p-2 print:bg-transparent print:border-0`}
                        >
                          <div className="space-y-1.5">
                            {isExpanded ? (
                              <>
                                <div className="flex items-center gap-1">
                                  <span className="text-[9px] font-extrabold text-slate-500 w-11 shrink-0">Spieler:</span>
                                  <input
                                    type="text"
                                    value={day.playerCount || ""}
                                    onFocus={() => setActiveDayIndex(idx)}
                                    onChange={(e) => {
                                      handleUpdateDay(idx, { playerCount: e.target.value });
                                    }}
                                    placeholder={day.type === "rest" ? "" : "z.B. 18+2"}
                                    className="w-full bg-white border border-slate-200 text-[10px] font-bold rounded px-1.5 py-0.5 text-slate-800"
                                  />
                                </div>

                                <div className="flex items-center gap-1">
                                  <span className="text-[9px] font-extrabold text-slate-500 w-11 shrink-0">Platz:</span>
                                  <input
                                    type="text"
                                    value={day.pitch || ""}
                                    onFocus={() => setActiveDayIndex(idx)}
                                    onChange={(e) => {
                                      handleUpdateDay(idx, { pitch: e.target.value });
                                    }}
                                    placeholder={day.type === "rest" ? "" : "z.B. Platz 1"}
                                    className="w-full bg-white border border-slate-200 text-[10px] font-bold rounded px-1.5 py-0.5 text-slate-800"
                                  />
                                </div>

                                <div className="flex items-center gap-1">
                                  <span className="text-[9px] font-extrabold text-slate-500 w-11 shrink-0">Dauer:</span>
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="number"
                                      value={day.durationMinutes ? day.durationMinutes : (day.type === "rest" ? "" : 90)}
                                      placeholder={day.type === "rest" ? "" : "90"}
                                      onFocus={() => setActiveDayIndex(idx)}
                                      onChange={(e) => {
                                        handleUpdateDay(idx, { durationMinutes: e.target.value ? Number(e.target.value) : 0 });
                                      }}
                                      className="w-14 bg-white border border-slate-200 text-[10px] font-black rounded px-1.5 py-0.5 text-center text-slate-800"
                                    />
                                    <span className="text-[9px] text-slate-500 font-bold">Min.</span>
                                  </div>
                                </div>
                              </>
                            ) : (
                              <div className="space-y-1">
                                <div className="grid grid-cols-3 gap-0.5 text-[9px]">
                                  <input
                                    type="text"
                                    value={day.playerCount || ""}
                                    onFocus={() => setActiveDayIndex(idx)}
                                    onChange={(e) => handleUpdateDay(idx, { playerCount: e.target.value })}
                                    placeholder={day.type === "rest" ? "" : "Sp."}
                                    title="Spieleranzahl"
                                    className="w-full bg-white border border-slate-200 rounded px-0.5 py-0.5 text-center text-slate-800 text-[9px] font-bold"
                                  />
                                  <input
                                    type="text"
                                    value={day.pitch || ""}
                                    onFocus={() => setActiveDayIndex(idx)}
                                    onChange={(e) => handleUpdateDay(idx, { pitch: e.target.value })}
                                    placeholder={day.type === "rest" ? "" : "Pl."}
                                    title="Platz"
                                    className="w-full bg-white border border-slate-200 rounded px-0.5 py-0.5 text-center text-slate-800 text-[9px]"
                                  />
                                  <div className="flex items-center">
                                    <input
                                      type="number"
                                      value={day.durationMinutes ? day.durationMinutes : (day.type === "rest" ? "" : 90)}
                                      placeholder={day.type === "rest" ? "" : "90"}
                                      onFocus={() => setActiveDayIndex(idx)}
                                      onChange={(e) => handleUpdateDay(idx, { durationMinutes: e.target.value ? Number(e.target.value) : 0 })}
                                      title="Dauer in Minuten"
                                      className="w-full bg-white border border-slate-200 rounded px-0.5 py-0.5 text-center text-slate-800 text-[9px] font-bold"
                                    />
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Plan direct session or open planned session */}
                            {daySessions.length > 0 ? (
                              <div className="pt-1 flex flex-col gap-1 w-full print:hidden">
                                {daySessions.map((s) => (
                                  <div key={s.id} className="flex items-center gap-0.5 w-full">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenSession(s);
                                      }}
                                      className="flex-1 inline-flex items-center justify-center gap-1 text-[9px] font-black bg-emerald-600 hover:bg-emerald-700 text-white px-1.5 py-1 rounded shadow-2xs cursor-pointer transition-all truncate group"
                                      title={`Geplante Einheit ${s.team ? `(${s.team}) ` : ''}als Vorschau-Pop-Up öffnen`}
                                    >
                                      <Calendar className="w-2.5 h-2.5 shrink-0 text-emerald-200" />
                                      <span className="truncate">{s.team ? `${s.team} Training` : (s.title || "Einheit aufrufen")}</span>
                                      <ExternalLink className="w-2 h-2 shrink-0 opacity-70 group-hover:opacity-100" />
                                    </button>
                                    {onEditSessionDirect && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onEditSessionDirect(s.id);
                                        }}
                                        className="p-1 text-slate-600 hover:text-emerald-700 bg-slate-100 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded text-[9px] cursor-pointer transition-colors shrink-0"
                                        title="Im Einheiten-Editor bearbeiten"
                                      >
                                        <Pencil className="w-2.5 h-2.5" />
                                      </button>
                                    )}
                                  </div>
                                ))}
                                {onPlanSessionDirect && day.type !== "rest" && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onPlanSessionDirect({
                                        title: `${day.dayName} – ${day.learningGoal || day.dailyGoal || day.focus || week.tacticalFocus || "Training"}`,
                                        date: day.date || getCalculatedDateForDayLocal(planStartDate, week.weekNumber, day.dayName) || "",
                                        team: planTeam || "",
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
                                        durationMinutes: day.durationMinutes || 90,
                                        athleticNotes: day.athletics || day.specialistInput || "",
                                        goalkeeperNotes: day.goalkeeper || "",
                                        notes: day.notes || "",
                                        weeklyGoal: week.weeklyGoal?.goalDescription || week.learningGoal || week.tacticalFocus || "",
                                        periodizationLink: {
                                          planId: planId || "",
                                          weekId: week.id,
                                          dayId: day.id,
                                          weekNumber: week.weekNumber,
                                          calendarWeek: calculatedIsoKw ? String(calculatedIsoKw) : (week.calendarWeek ? String(week.calendarWeek) : undefined),
                                          dayName: day.dayName,
                                          weeklyGoal: week.weeklyGoal?.goalDescription || week.learningGoal || week.tacticalFocus || ""
                                        }
                                      });
                                    }}
                                    className="text-[8px] text-slate-400 hover:text-slate-700 underline text-center cursor-pointer"
                                  >
                                    + Weitere Einheit
                                  </button>
                                )}
                              </div>
                            ) : (
                              onPlanSessionDirect && day.type !== "rest" && (
                                <div className="pt-0.5 flex justify-center">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onPlanSessionDirect({
                                        title: `${day.dayName} – ${day.learningGoal || day.dailyGoal || day.focus || week.tacticalFocus || "Training"}`,
                                        date: day.date || getCalculatedDateForDayLocal(planStartDate, week.weekNumber, day.dayName) || "",
                                        team: planTeam || "",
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
                                        durationMinutes: day.durationMinutes || 90,
                                        athleticNotes: day.athletics || day.specialistInput || "",
                                        goalkeeperNotes: day.goalkeeper || "",
                                        notes: day.notes || "",
                                        weeklyGoal: week.weeklyGoal?.goalDescription || week.learningGoal || week.tacticalFocus || "",
                                        periodizationLink: {
                                          planId: planId || "",
                                          weekId: week.id,
                                          dayId: day.id,
                                          weekNumber: week.weekNumber,
                                          calendarWeek: calculatedIsoKw ? String(calculatedIsoKw) : (week.calendarWeek ? String(week.calendarWeek) : undefined),
                                          dayName: day.dayName,
                                          weeklyGoal: week.weeklyGoal?.goalDescription || week.learningGoal || week.tacticalFocus || ""
                                        }
                                      });
                                    }}
                                    className="text-[9px] font-bold bg-[#0b2240] text-white px-2 py-0.5 rounded hover:bg-slate-800 transition-all cursor-pointer print:hidden w-full text-center"
                                  >
                                    + Einheit planen
                                  </button>
                                </div>
                              )
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ========================================================================= */}
        {/* ROW 4: BOX F (TRANSFER NÄCHSTER MD) */}
        {/* ========================================================================= */}
        {(viewMode !== "tabs" || isPrintRenderingActive || activeTab === "transfer") && (
          <div className={`${!selectedPrintModules.includes("moduleF") ? (isSharedView ? "hidden print:hidden" : "print:hidden") : ""}`}>
            {/* BOX F: TRANSFER ZUM NÄCHSTEN MATCHDAY */}
            <section className="border-2 border-[#0b2240] rounded-xl overflow-hidden flex flex-col bg-white shadow-2xs">
              <div className="bg-[#0b2240] text-white p-2.5 px-3.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-sm bg-white text-[#0b2240] font-black text-xs flex items-center justify-center">F</span>
                  <h3 className="font-black text-xs sm:text-sm tracking-wide uppercase">
                    TRANSFER ZUM NÄCHSTEN MATCHDAY
                  </h3>
                </div>
              </div>

              <div className="p-3.5 sm:p-5 space-y-4 flex-1">
                <div className="space-y-2 bg-slate-50/80 p-3.5 sm:p-4 rounded-xl border border-slate-200">
                  <label className="text-xs font-black text-[#0b2240] uppercase tracking-wider flex items-center gap-1.5">
                    <Target className="w-4 h-4 text-indigo-700" />
                    TRANSFERZIEL MATCHDAY
                  </label>
                  <p className="text-[11px] text-slate-500">
                    Was wollen wir aus unserem Wochenziel im Spiel wiedererkennen?
                  </p>
                  <Textarea
                    value={currentTransfer.transferGoal || ""}
                    onChange={(e) => onUpdateWeek(week.id, {
                      nextMatchdayTransfer: { ...currentTransfer, transferGoal: e.target.value }
                    })}
                    placeholder="z.B. Wir erkennen mindestens 5 Pressingauslöser im Spiel und erobern 2 Bälle im vorderen Drittel..."
                    className="text-xs sm:text-[13px] bg-white rounded-lg border-slate-300 min-h-[115px] p-2.5 leading-relaxed text-slate-900 focus:ring-2 focus:ring-indigo-500 resize-y"
                  />
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ========================================================================= */}
        {/* ROW 5: BOX H (EVALUATION NACH DEM MATCHDAY) */}
        {/* ========================================================================= */}
        {(viewMode !== "tabs" || isPrintRenderingActive || activeTab === "evaluation") && (
          <section className={`border-2 border-[#0b2240] rounded-xl overflow-hidden bg-white shadow-2xs ${!selectedPrintModules.includes("moduleH") ? (isSharedView ? "hidden print:hidden" : "print:hidden") : ""}`}>
            <div className="bg-[#0b2240] text-white p-2.5 px-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-sm bg-white text-[#0b2240] font-black text-xs flex items-center justify-center">H</span>
                <h3 className="font-black text-xs sm:text-sm tracking-wide uppercase">
                  EVALUATION NACH DEM MATCHDAY (Kurzreflexion)
                </h3>
              </div>
            </div>

            <div className="p-3.5 sm:p-5 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200 space-y-1.5 flex flex-col justify-between">
                <span className="text-[11px] font-black text-emerald-800 uppercase flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  Was haben wir entwickelt? (Erfolge)
                </span>
                <Textarea
                  value={currentEvaluation.developedSuccesses || ""}
                  onChange={(e) => onUpdateWeek(week.id, {
                    matchdayEvaluation: { ...currentEvaluation, developedSuccesses: e.target.value }
                  })}
                  placeholder="z.B. Deutliche Steigerung bei der Pressingauslöser-Erkennung im Wettkampf..."
                  className="text-xs sm:text-[13px] bg-white rounded-lg border-slate-300 min-h-[115px] p-2.5 leading-relaxed text-slate-900 focus:ring-2 focus:ring-emerald-500 resize-y"
                />
              </div>

              <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200 space-y-1.5 flex flex-col justify-between">
                <span className="text-[11px] font-black text-blue-800 uppercase flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  Was konnten wir wiedererkennen?
                </span>
                <Textarea
                  value={currentEvaluation.matchdayRecognition || ""}
                  onChange={(e) => onUpdateWeek(week.id, {
                    matchdayEvaluation: { ...currentEvaluation, matchdayRecognition: e.target.value }
                  })}
                  placeholder="z.B. 4 direkte Balleroberungen aus dem hohen Anlaufen..."
                  className="text-xs sm:text-[13px] bg-white rounded-lg border-slate-300 min-h-[115px] p-2.5 leading-relaxed text-slate-900 focus:ring-2 focus:ring-blue-500 resize-y"
                />
              </div>

              <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-200 space-y-1.5 flex flex-col justify-between">
                <span className="text-[11px] font-black text-amber-800 uppercase flex items-center gap-1.5">
                  <ArrowRight className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  Was bleibt offen / nächste Woche?
                </span>
                <Textarea
                  value={currentEvaluation.openTopics || ""}
                  onChange={(e) => onUpdateWeek(week.id, {
                    matchdayEvaluation: { ...currentEvaluation, openTopics: e.target.value }
                  })}
                  placeholder="z.B. Restabsicherung bei eigenem Ballbesitz vertiefen..."
                  className="text-xs sm:text-[13px] bg-white rounded-lg border-slate-300 min-h-[115px] p-2.5 leading-relaxed text-slate-900 focus:ring-2 focus:ring-amber-500 resize-y"
                />
              </div>
            </div>
          </section>
        )}

      </main>

      {/* FOOTER ACTIONS */}
      <footer className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-300 shadow-sm print:hidden">
        <div className="text-xs text-slate-500 font-semibold flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#0b2240]" />
          <span>NLZ Emsland Ausbildungsdokument – Alle Änderungen werden synchronisiert.</span>
        </div>

        <div className="flex items-center gap-2">
          {onClose && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="text-xs font-bold rounded-xl h-8.5 px-4 cursor-pointer"
            >
              Schließen
            </Button>
          )}

          {onSavePlan && (
            <Button
              type="button"
              onClick={handleTriggerSave}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl h-8.5 px-5 gap-1.5 shadow-md shadow-emerald-600/20 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Wochenplan speichern
            </Button>
          )}
        </div>
      </footer>

      {/* SESSION PREVIEW DIALOG POPUP */}
      <SessionDetailModal
        session={viewingSession}
        isOpen={!!viewingSession}
        onClose={() => setViewingSession(null)}
        onEditSession={(session) => {
          if (onEditSessionDirect) {
            onEditSessionDirect(session.id);
          }
          setViewingSession(null);
        }}
        exercises={allExercises}
      />

      {/* MODULAR PRINT & EXPORT MODAL */}
      <CockpitPrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        selectedModules={selectedPrintModules}
        onToggleModule={handleTogglePrintModule}
        onSelectAll={handleSelectAllPrintModules}
        onDeselectAll={handleDeselectAllPrintModules}
        onApplyPreset={handleApplyPrintPreset}
        onStartPrint={handleStartPrint}
        onExportPdf={handleExportSelectedModulesPdf}
        onOpenInNewTab={handleOpenInNewTab}
        onCopyShareLink={handleCopyShareLink}
        isExportingPdf={isExportingPdf}
        weekNumber={week.weekNumber}
        planTeam={planTeam}
      />

      {/* EXERCISE PREVIEW SHEET MODAL */}
      <ExercisePreviewDialog
        exercise={previewExerciseForDialog}
        isOpen={!!previewExerciseForDialog}
        onClose={() => setPreviewExerciseForDialog(null)}
      />

      {/* ENLARGED SKETCH IMAGE MODAL */}
      <Dialog open={!!enlargedSketchImage} onOpenChange={(open) => !open && setEnlargedSketchImage(null)}>
        <DialogContent className="sm:max-w-[90vw] md:max-w-[80vw] lg:max-w-[70vw] w-[95vw] max-h-[90vh] p-4 flex flex-col bg-slate-900 border border-slate-700 text-white rounded-3xl shadow-2xl z-50">
          {enlargedSketchImage && (
            <div className="space-y-3 flex flex-col items-center">
              <div className="w-full flex items-center justify-between border-b border-slate-700 pb-2.5">
                <span className="text-sm font-black text-emerald-400 flex items-center gap-2">
                  <ImageIcon className="w-4 h-4" />
                  {enlargedSketchImage.title}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEnlargedSketchImage(null)}
                  className="text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer h-8 px-2"
                >
                  <X className="w-4 h-4 mr-1" />
                  Schließen
                </Button>
              </div>
              <div className="w-full flex items-center justify-center p-2 bg-slate-950 rounded-2xl overflow-hidden max-h-[70vh]">
                <img
                  src={enlargedSketchImage.src}
                  alt={enlargedSketchImage.title}
                  className="max-h-[68vh] w-auto object-contain rounded-lg shadow-xl select-none"
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* STANDARD WEEK & TEMPLATES MANAGER MODAL */}
      <StandardWeekModal
        isOpen={isStandardWeekModalOpen}
        onClose={() => setIsStandardWeekModalOpen(false)}
        currentWeek={week}
        allWeeks={allWeeks}
        defaultWeeklyTemplate={defaultWeeklyTemplate}
        customWeeklyTemplates={customWeeklyTemplates}
        planTitle={planTitle}
        planTeam={planTeam}
        onSaveAsDefaultTemplate={(templateDays) => {
          if (onSaveAsDefaultTemplate) {
            onSaveAsDefaultTemplate(templateDays);
          }
        }}
        onApplyToCurrentWeek={(templateDays) => {
          const templated = templateDays.map((d, i) => ({
            ...d,
            id: `day-${Date.now()}-${i}`,
            sessionIds: []
          }));
          onUpdateWeek(week.id, { trainingDays: templated });
        }}
        onApplyToSubsequentWeeks={(templateDays) => {
          const subsequentWeeks = allWeeks.filter((w) => w.weekNumber > week.weekNumber);
          const targetIds = subsequentWeeks.map((w) => w.id);
          if (onApplyToWeeks) {
            onApplyToWeeks(targetIds, templateDays);
          } else {
            subsequentWeeks.forEach((sw) => {
              const templated = templateDays.map((d, i) => ({
                ...d,
                id: `day-${Date.now()}-${sw.weekNumber}-${i}`,
                sessionIds: []
              }));
              onUpdateWeek(sw.id, { trainingDays: templated });
            });
          }
        }}
        onApplyToSelectedWeeks={(targetWeekIds, templateDays) => {
          if (onApplyToWeeks) {
            onApplyToWeeks(targetWeekIds, templateDays);
          } else {
            targetWeekIds.forEach((targetId) => {
              const templated = templateDays.map((d, i) => ({
                ...d,
                id: `day-${Date.now()}-${i}`,
                sessionIds: []
              }));
              onUpdateWeek(targetId, { trainingDays: templated });
            });
          }
        }}
        onSaveNamedTemplate={onSaveNamedTemplate}
        onDeleteNamedTemplate={onDeleteNamedTemplate}
      />

      {/* DIALOG 1: ALS VORLAGE SPEICHERN & BENENNEN */}
      <Dialog open={isSaveCustomTemplateOpen} onOpenChange={setIsSaveCustomTemplateOpen}>
        <DialogContent className="max-w-xl bg-white p-0 rounded-2xl overflow-hidden shadow-2xl border border-slate-200">
          <div className="bg-[#0b2240] text-white p-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-300">
                <Bookmark className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-black tracking-wide uppercase">Woche als Vorlage speichern</h3>
                <p className="text-xs text-sky-200">Speichere die aktuelle Wochendramaturgie als benannte Vorlage ab</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsSaveCustomTemplateOpen(false)}
              className="text-white/70 hover:text-white text-lg font-bold p-1 rounded-md hover:bg-white/10"
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleExecuteSaveCustomTemplate} className="p-5 space-y-4">
            {/* Template Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-800 uppercase tracking-wider block">
                Name der Vorlage <span className="text-red-500">*</span>
              </label>
              <Input
                type="text"
                value={saveTemplateName}
                onChange={(e) => setSaveTemplateName(e.target.value)}
                placeholder="z.B. Standardwoche 4-Tage U17, Belastungswoche, Spielverlegungswoche..."
                required
                className="font-bold text-sm bg-slate-50 border-slate-300 focus:bg-white"
                autoFocus
              />
            </div>

            {/* Template Description */}
            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-800 uppercase tracking-wider block">
                Beschreibung / Notiz (optional)
              </label>
              <Textarea
                value={saveTemplateDesc}
                onChange={(e) => setSaveTemplateDesc(e.target.value)}
                placeholder="z.B. Für reguläre Ligawochen mit Spiel am Sonntag und Ruhetag am Montag..."
                className="text-xs bg-slate-50 border-slate-300 focus:bg-white min-h-[60px]"
              />
            </div>

            {/* Included Days Summary */}
            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200">
              <span className="text-[11px] font-black text-slate-600 uppercase tracking-wider block mb-2">
                Enthaltene Wochentage ({currentDays.length} Tage)
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {currentDays.map((d, i) => (
                  <div key={i} className="bg-white border border-slate-200 rounded-lg p-1.5 text-[11px] shadow-2xs">
                    <div className="font-bold text-slate-800 flex items-center justify-between">
                      <span>{d.dayName}</span>
                      <span className={`w-2 h-2 rounded-full ${d.type === 'match' ? 'bg-red-500' : d.type === 'rest' ? 'bg-slate-400' : 'bg-emerald-500'}`} />
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">{d.dayFunction || d.focus || "-"}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Option to set as default */}
            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-blue-50/70 border border-blue-200 cursor-pointer">
              <input
                type="checkbox"
                checked={saveAsPlanDefault}
                onChange={(e) => setSaveAsPlanDefault(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
              />
              <span className="text-xs font-bold text-slate-800">
                Diese Vorlage auch als primäre Standardwoche des Plans festlegen
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsSaveCustomTemplateOpen(false)}
                className="text-xs font-bold"
              >
                Abbrechen
              </Button>
              <Button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs gap-1.5 shadow-sm"
              >
                <Bookmark className="w-3.5 h-3.5" />
                Vorlage speichern
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* DIALOG 2: STANDARDWOCHE / VORLAGE LADEN (ÜBERSICHT DER VORLAGEN) */}
      <Dialog open={isLoadTemplateDialogOpen} onOpenChange={setIsLoadTemplateDialogOpen}>
        <DialogContent className="max-w-3xl bg-white p-0 rounded-2xl overflow-hidden shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col">
          <div className="bg-[#0b2240] text-white p-4 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
                <Download className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-black tracking-wide uppercase">Standardwoche / Vorlage laden</h3>
                <p className="text-xs text-emerald-200">Wähle eine gespeicherte Vorlage für die Wochendramaturgie von KW {calculatedIsoKw || week.calendarWeek || week.weekNumber}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsLoadTemplateDialogOpen(false)}
              className="text-white/70 hover:text-white text-lg font-bold p-1 rounded-md hover:bg-white/10"
            >
              ✕
            </button>
          </div>

          {/* Search & Action Bar */}
          <div className="p-3.5 bg-slate-50 border-b border-slate-200 space-y-2.5 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <Input
                  type="text"
                  value={templateSearchQuery}
                  onChange={(e) => setTemplateSearchQuery(e.target.value)}
                  placeholder="Vorlage nach Name, Spieltag (z. B. Sa – Sa) oder Merkmal durchsuchen..."
                  className="pl-8 text-xs bg-white h-8 font-medium"
                />
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setIsLoadTemplateDialogOpen(false);
                    setIsStandardWeekModalOpen(true);
                  }}
                  className="text-xs font-bold text-slate-700 bg-white border-slate-300 hover:bg-slate-100 h-8 gap-1 cursor-pointer"
                  title="Wochenvorlagen im Detail anpassen"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-slate-600" />
                  Vorlagen-Manager
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setIsLoadTemplateDialogOpen(false);
                    setSaveTemplateName(`Standardwoche KW ${calculatedIsoKw || week.calendarWeek || week.weekNumber}`);
                    setIsSaveCustomTemplateOpen(true);
                  }}
                  className="text-xs font-bold text-sky-800 bg-sky-50 border-sky-300 hover:bg-sky-100 h-8 gap-1 cursor-pointer"
                >
                  <Bookmark className="w-3.5 h-3.5 text-sky-600" />
                  Aktuelle Woche als Vorlage speichern
                </Button>
              </div>
            </div>

            {/* Category Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setLoadTemplateFilterTab("all")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer border ${
                  loadTemplateFilterTab === "all"
                    ? "bg-[#0b2240] text-white border-[#0b2240] shadow-2xs"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                }`}
              >
                Alle ({NLZ_LEISTUNGSBEREICH_PRESETS.length + allAvailableCustomTemplates.length + (defaultWeeklyTemplate && defaultWeeklyTemplate.length > 0 ? 1 : 0)})
              </button>
              <button
                type="button"
                onClick={() => setLoadTemplateFilterTab("builtin")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 border ${
                  loadTemplateFilterTab === "builtin"
                    ? "bg-amber-500 text-slate-950 border-amber-500 shadow-2xs"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-amber-50"
                }`}
              >
                <Sparkles className="w-3 h-3 text-amber-600" />
                <span>NLZ Leistungsbereich ({NLZ_LEISTUNGSBEREICH_PRESETS.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setLoadTemplateFilterTab("custom")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 border ${
                  loadTemplateFilterTab === "custom"
                    ? "bg-purple-700 text-white border-purple-700 shadow-2xs"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-purple-50"
                }`}
              >
                <Bookmark className="w-3 h-3 text-purple-600" />
                <span>Eigene Vorlagen ({allAvailableCustomTemplates.length})</span>
              </button>
            </div>
          </div>

          {/* Template List Body */}
          <div className="p-4 space-y-5 overflow-y-auto flex-1 scrollbar-thin">
            {/* Winterplatz-Hinweis Banner */}
            <div className="p-3 bg-sky-50/80 border border-sky-200 rounded-xl flex items-start gap-2.5 text-xs text-sky-900 shadow-2xs">
              <Info className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-black text-sky-950">Hinweis Winterbetrieb (begrenzte Platzverhältnisse): </span>
                <span className="text-sky-900 leading-relaxed">{NLZ_WINTERPLATZ_HINWEIS}</span>
              </div>
            </div>

            {/* 1. Plan Standardwoche (falls hinterlegt) */}
            {(loadTemplateFilterTab === "all" || loadTemplateFilterTab === "custom") && defaultWeeklyTemplate && defaultWeeklyTemplate.length > 0 && (
              <div className="bg-emerald-50/70 border-2 border-emerald-300/90 rounded-xl p-3.5 shadow-2xs space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-sm text-emerald-950">Plan-Standardwoche</span>
                      <Badge className="bg-emerald-600 text-white text-[9px] px-1.5 py-0 font-black uppercase">
                        Aktiv als Plan-Standard
                      </Badge>
                    </div>
                    <p className="text-xs text-emerald-800 mt-0.5">
                      Die für diesen Periodisierungsplan hinterlegte Standard-Wochendramaturgie ({defaultWeeklyTemplate.length} Tage).
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => handleApplyTemplateDirectly(defaultWeeklyTemplate, "Plan-Standardwoche")}
                      className="bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs gap-1 h-7.5 shadow-2xs cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      In KW {calculatedIsoKw || week.calendarWeek || week.weekNumber} laden
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleApplyTemplateToSubsequentWeeks(defaultWeeklyTemplate, "Plan-Standardwoche")}
                      className="border-emerald-300 text-emerald-900 hover:bg-emerald-100 font-bold text-xs h-7.5 cursor-pointer"
                      title="Auf Folgewochen übertragen"
                    >
                      <ArrowRight className="w-3 h-3" />
                      <span>Folgewochen</span>
                    </Button>
                  </div>
                </div>

                {/* Day tags preview */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {defaultWeeklyTemplate.map((d, i) => (
                    <span key={i} className="text-[10px] bg-white border border-emerald-200 text-emerald-900 rounded-md px-2 py-0.5 font-bold shadow-2xs">
                      {d.dayName}: {d.focus || d.dayFunction || (d.type === 'rest' ? 'Ruhetag' : 'Training')}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* 2. NLZ Leistungsbereich Vorlagen (Offizielle Vorlagen) */}
            {(loadTemplateFilterTab === "all" || loadTemplateFilterTab === "builtin") && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      NLZ Leistungsbereich Vorlagen ({NLZ_LEISTUNGSBEREICH_PRESETS.length})
                    </span>
                    <Badge className="bg-amber-100 text-amber-900 border-amber-200 text-[10px] font-bold">
                      Standardstrukturen
                    </Badge>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    6 Standardwochen (Sa–Sa, Sa–So, So–So, So–Sa, Sa–Mi, Mi–Sa)
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {NLZ_LEISTUNGSBEREICH_PRESETS
                    .filter((preset) => {
                      if (!templateSearchQuery.trim()) return true;
                      const q = templateSearchQuery.toLowerCase();
                      return (
                        preset.name.toLowerCase().includes(q) ||
                        preset.badge.toLowerCase().includes(q) ||
                        preset.description.toLowerCase().includes(q) ||
                        preset.matchdayRhythm.toLowerCase().includes(q)
                      );
                    })
                    .map((preset) => (
                      <div
                        key={preset.id}
                        className="bg-white border-2 border-slate-200 hover:border-amber-400/80 rounded-xl p-3.5 shadow-2xs space-y-2.5 transition-all hover:shadow-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <Badge className="bg-amber-400 text-slate-950 font-black text-[10px] px-2 py-0.5 uppercase tracking-wide">
                                {preset.badge}
                              </Badge>
                              <h4 className="font-black text-sm text-slate-900">{preset.name}</h4>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed max-w-2xl">
                              {preset.description}
                            </p>
                            <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded inline-block">
                              Spieltags-Rhythmus: {preset.matchdayRhythm}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleApplyTemplateDirectly(preset.days, preset.name)}
                              className="bg-[#0b2240] hover:bg-[#123866] text-white font-black text-xs gap-1 h-7.5 shadow-2xs cursor-pointer"
                            >
                              <Download className="w-3 h-3" />
                              In KW {calculatedIsoKw || week.calendarWeek || week.weekNumber} laden
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleApplyTemplateToSubsequentWeeks(preset.days, preset.name)}
                              className="border-slate-300 text-slate-700 hover:bg-slate-100 font-bold text-xs h-7.5 cursor-pointer"
                              title="Auf Folgewochen übertragen"
                            >
                              <ArrowRight className="w-3 h-3" />
                              <span>Folgewochen</span>
                            </Button>
                          </div>
                        </div>

                        {/* Visual 7-day strip with focus and load */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1.5 pt-1.5 border-t border-slate-100">
                          {preset.days.map((day, idx) => (
                            <div
                              key={idx}
                              className={`p-1.5 rounded-lg border text-[10px] space-y-0.5 ${
                                day.type === 'match'
                                  ? 'bg-red-50/80 border-red-200 text-red-950'
                                  : day.type === 'rest'
                                  ? 'bg-slate-50 border-slate-200 text-slate-500'
                                  : 'bg-amber-50/40 border-amber-200/70 text-slate-900'
                              }`}
                            >
                              <div className="flex items-center justify-between font-black">
                                <span>{day.dayName.substring(0, 2)}</span>
                                <span className="uppercase text-[9px] opacity-75">
                                  {day.type === 'match' ? 'Spiel' : day.type === 'rest' ? 'Frei' : `${day.durationMinutes || 90}m`}
                                </span>
                              </div>
                              <p className="font-bold line-clamp-1 text-slate-800">
                                {day.focus || (day.type === 'rest' ? 'Ruhetag' : 'Training')}
                              </p>
                              {day.type === 'training' && (
                                <div className="text-[9px] text-slate-500 truncate">
                                  {day.methodology || ''}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* 3. Eigene gespeicherte Vorlagen */}
            {(loadTemplateFilterTab === "all" || loadTemplateFilterTab === "custom") && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-700 uppercase tracking-wider">
                    Gespeicherte Vorlagen ({allAvailableCustomTemplates.length})
                  </span>
                </div>

                {allAvailableCustomTemplates.length === 0 && (!defaultWeeklyTemplate || defaultWeeklyTemplate.length === 0) ? (
                  <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl p-8 text-center space-y-3 my-4">
                    <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                      <Bookmark className="w-6 h-6" />
                    </div>
                    <div className="max-w-md mx-auto space-y-1">
                      <h4 className="text-sm font-black text-slate-900">Noch keine Vorlagen hinterlegt</h4>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        Fülle die Tabelle der Wochendramaturgie nach deinen Wünschen aus und klicke auf{" "}
                        <span className="font-bold text-slate-700">„Als Vorlage speichern“</span>, um deine eigene Standardwoche abzuspeichern und hier jederzeit wiederzuverwenden.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setIsLoadTemplateDialogOpen(false);
                        setSaveTemplateName(`Standardwoche KW ${calculatedIsoKw || week.calendarWeek || week.weekNumber}`);
                        setIsSaveCustomTemplateOpen(true);
                      }}
                      className="bg-[#0b2240] hover:bg-[#123866] text-white font-bold text-xs gap-1.5 h-8 mt-2 cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      Aktuelle Woche als Vorlage speichern
                    </Button>
                  </div>
                ) : allAvailableCustomTemplates.length === 0 ? (
                  <div className="bg-slate-50 border border-dashed border-slate-300 rounded-xl p-4 text-center text-xs text-slate-500">
                    Noch keine weiteren eigenen Vorlagen abgespeichert. Du kannst die aktuelle Woche jederzeit über „Als Vorlage speichern“ sichern.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5">
                    {allAvailableCustomTemplates
                      .filter((tmpl) => {
                        if (!templateSearchQuery.trim()) return true;
                        const q = templateSearchQuery.toLowerCase();
                        return tmpl.name.toLowerCase().includes(q) || (tmpl.description && tmpl.description.toLowerCase().includes(q));
                      })
                      .map((tmpl) => (
                        <div
                          key={tmpl.id}
                          className="bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-3.5 shadow-2xs space-y-2.5 transition-all hover:shadow-xs"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="font-black text-sm text-slate-900">{tmpl.name}</h4>
                                <Badge className="bg-sky-50 text-sky-800 border-sky-200 text-[9px] px-1.5 py-0 font-bold">
                                  {tmpl.days.length} Tage
                                </Badge>
                                {tmpl.createdAt && (
                                  <span className="text-[10px] text-slate-400 font-medium">
                                    {new Date(tmpl.createdAt).toLocaleDateString("de-DE")}
                                  </span>
                                )}
                              </div>
                              {tmpl.description && (
                                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{tmpl.description}</p>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => handleApplyTemplateDirectly(tmpl.days, tmpl.name)}
                                className="bg-[#0b2240] hover:bg-[#123866] text-white font-black text-xs gap-1 h-7.5 shadow-2xs cursor-pointer"
                              >
                                <Download className="w-3 h-3" />
                                In KW {calculatedIsoKw || week.calendarWeek || week.weekNumber} laden
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => handleApplyTemplateToSubsequentWeeks(tmpl.days, tmpl.name)}
                                className="border-slate-300 text-slate-700 hover:bg-slate-100 font-bold text-xs h-7.5 cursor-pointer"
                                title="Auf Folgewochen übertragen"
                              >
                                <ArrowRight className="w-3 h-3" />
                                <span>Folgewochen</span>
                              </Button>
                              <button
                                type="button"
                                onClick={(e) => handleDeleteCustomTemplateDirectly(tmpl.id, tmpl.name, e)}
                                className="text-slate-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded-md border border-transparent hover:border-red-200 transition-colors cursor-pointer"
                                title={`Vorlage "${tmpl.name}" löschen`}
                                aria-label={`Vorlage ${tmpl.name} löschen`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Mini Day Chips */}
                          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100">
                            {tmpl.days.map((d, i) => (
                              <span
                                key={i}
                                className={`text-[10px] rounded-md px-2 py-0.5 font-bold border shadow-2xs ${
                                  d.type === 'match'
                                    ? 'bg-red-50 text-red-800 border-red-200'
                                    : d.type === 'rest'
                                    ? 'bg-slate-100 text-slate-600 border-slate-200'
                                    : 'bg-slate-50 text-slate-800 border-slate-200'
                                }`}
                              >
                                {d.dayName}: {d.focus || d.dayFunction || (d.type === 'rest' ? 'Ruhetag' : 'Training')}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
            <span className="text-xs text-slate-500 font-medium">
              Ausgewählte Vorlage wird für die Wochendramaturgie von KW {calculatedIsoKw || week.calendarWeek || week.weekNumber} angewendet.
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsLoadTemplateDialogOpen(false)}
              className="text-xs font-bold"
            >
              Schließen
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Datalist for Schwerpunkttag Options */}
      <datalist id="cockpit-dayfunction-options">
        {DAY_FUNCTION_OPTIONS.map((df) => (
          <option key={df} value={df} />
        ))}
      </datalist>

      {/* Datalist for Methodology Options */}
      <datalist id="cockpit-methodology-options">
        {METHODOLOGY_OPTIONS.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>

      {/* Datalist for Principles Options */}
      <datalist id="cockpit-principles-options">
        {PRINCIPLES_OPTIONS.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
    </div>
  );
};
