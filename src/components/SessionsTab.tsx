import { ExercisePicture } from "./ExercisePicture";
import { hasPicture } from "../lib/exercisePictures";
import React, { useState, useEffect, useRef, useMemo } from "react";
import { planStatus } from "../lib/plans";
import { saveSessionWithPlans, deleteSessionWithPlans, subscribeToSessions, subscribeToExercises, subscribeToTeams, saveTeam, subscribeToUsers, subscribeToPeriodizationPlans, getSessionByIdAsync } from "@/lib/db";
import { compareUnitWithDay, fillUnitFromDay, UnitDifference } from "@/src/lib/sharedUnit";
import { formatDateGerman, getISOWeekNumber, getGermanWeekdayName, getTodayIsoDate } from "../lib/dateUtils";
import { readDraft } from "../lib/sessionDraft";
import { MobileAgendaCalendar } from "./MobileAgendaCalendar";
import { LoadingState } from "./EmptyState";
import { PageHeader } from "./PageHeader";
import { Exercise, TrainingSession, Team, UserProfile, CategoryDurations, PeriodizationPlan } from "@/types";
import { getSessionShareLink, generateSessionHtml, downloadStandaloneHtml } from "../lib/shareUtils";
import { calculateCategoryDurationsFromExercises, getCategoryDurations, getCategoryLabel, createNewFreetextId, parseFreetextExercise, isFreetextExercise, updateFreetextTitle, isPdfDocument, getFreetextAttachmentKind, isPdfFile, isSupportedImageFile, compressAttachmentImage } from "../lib/sessionUtils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Trash2, Calendar, FileText, ImageOff, Search, X, Edit, Download, Target, Activity, Shield, Users, RefreshCcw, Lightbulb, ClipboardList, Megaphone, Share2, Clock, ChevronLeft, ChevronRight, Grid, ChevronDown, ChevronUp, PenTool, Image as ImageIcon, Zap, Brain, Video, MapPin, Gauge, Eye, Sparkles, Check, CheckCircle2, SlidersHorizontal, Flame, Compass, FileUp, AlertTriangle, Loader2, ZoomIn, Clipboard, Paperclip } from "lucide-react";
import { Popup } from "@/components/ui/Popup";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ComboboxInput } from "@/components/ui/combobox-input";
import { useAuth } from "./AuthProvider";
import { SketchModal } from "./designer/SketchModal";
import { GamePhaseSelect, resolvePhaseInfo } from "./GamePhaseSelect";
import { NeedsKeepers, PlayerCountFilter } from "./PlayerCountFilter";
import { ANY_PLAYERS, matchPlayers, playersText, type PlayerSearch } from "../lib/playerCount";
import { PrincipleSelect } from "./PrincipleSelect";
import { parseGamePhase, GAME_PHASES_DATA, matchesExerciseGamePhase } from "../lib/gamePhases";
import { matchesExercisePrinciple, getPrincipleGroup } from "../lib/principles";
import { CategoryDot, CategoryMinutes } from "./CategoryMinutes";
import { SessionDetailModal } from "./SessionDetailModal";
import { ExercisePreviewDialog } from "./ExercisePreviewDialog";
import { PdfViewerEmbed } from "./PdfViewerEmbed";
import { HoldToDeleteButton } from "@/components/ui/hold-to-delete-button";

export const getTeamColors = (teamName?: string) => {
  if (!teamName) {
    return {
      bg: "bg-emerald-50 hover:bg-emerald-100",
      border: "border-emerald-200 hover:border-emerald-300",
      text: "text-emerald-800",
      dot: "bg-emerald-500",
      badge: "bg-emerald-100 text-emerald-800"
    };
  }

  let hash = 0;
  for (let i = 0; i < teamName.length; i++) {
    hash = teamName.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % 7;

  const tailwindColors = [
    { bg: "bg-blue-50 hover:bg-blue-100", border: "border-blue-200 hover:border-blue-300", text: "text-blue-800", dot: "bg-blue-500", badge: "bg-blue-100 text-blue-800" },
    { bg: "bg-purple-50 hover:bg-purple-100", border: "border-purple-200 hover:border-purple-300", text: "text-purple-800", dot: "bg-purple-500", badge: "bg-purple-100 text-purple-800" },
    { bg: "bg-amber-50 hover:bg-amber-100", border: "border-amber-200 hover:border-amber-300", text: "text-amber-800", dot: "bg-amber-500", badge: "bg-amber-100 text-amber-800" },
    { bg: "bg-rose-50 hover:bg-rose-100", border: "border-rose-200 hover:border-rose-300", text: "text-rose-800", dot: "bg-rose-500", badge: "bg-rose-100 text-rose-800" },
    { bg: "bg-cyan-50 hover:bg-cyan-100", border: "border-cyan-200 hover:border-cyan-300", text: "text-cyan-800", dot: "bg-cyan-500", badge: "bg-cyan-100 text-cyan-800" },
    { bg: "bg-emerald-50 hover:bg-emerald-100", border: "border-emerald-200 hover:border-emerald-300", text: "text-emerald-800", dot: "bg-emerald-500", badge: "bg-emerald-100 text-emerald-800" },
    { bg: "bg-orange-50 hover:bg-orange-100", border: "border-orange-200 hover:border-orange-300", text: "text-orange-800", dot: "bg-orange-500", badge: "bg-orange-100 text-orange-800" },
  ];

  return tailwindColors[index];
};

export const getTeamQuestions = (teamName?: string): string[] => {
  const name = (teamName || "").toLowerCase();

  if (name.includes("sieg") || name.includes("herren") || name.includes("damen") || name.includes("1.") || name.includes("senioren") || name.includes("profi") || name.includes("akademie")) {
    return [
      "Wie hoch war die physische Belastung (RPE) der Einheit von 1 bis 10?",
      "Wurden die taktischen Vorgaben erfolgreich umgesetzt und verstanden?",
      "Wie bewertest du das Spieltempo, die Zweikampfhärte und die Dynamik?",
      "Welche strategischen oder mannschaftstaktischen Erkenntnisse wurden gewonnen?",
      "Wer fehlte oder konnte nicht voll mitmachen?"
    ];
  } else if (name.includes("jugend") || name.includes("u1") || name.includes("u2") || name.includes("u9") || name.includes("bambini") || name.includes("youth") || name.includes("kinder")) {
    return [
      "Hatten die Spieler Spaß und hochmotivierten Einsatz?",
      "Wurde die Lern- und Ausbildungsstufe der heutigen Übungen erreicht?",
      "Wie schätzt du das Sozialverhalten, die Disziplin und den Teamgeist heute ein?",
      "Welche individuellen Talente oder Fortschritte sind besonders aufgefallen?",
      "Gibt es pädagogische oder organisatorische Herausforderungen für das nächste Mal?"
    ];
  } else if (name.includes("torwart") || name.includes("tw") || name.includes("keeper")) {
    return [
      "Fokusbereich: Wie war das Stellungsspiel und die Strafraumbeherrschung?",
      "Wie bewertest du die Reaktionsschnelligkeit und 1-gegen-1 Situationen?",
      "Wie sicher war der Spielaufbau und die fußballerische Einbindung?",
      "Physischer Zustand der Torhüter nach intensiven Sprung-/Hechtserien?",
      "Anmerkungen zur Kommunikation und Dirigieren der Abwehrkette?"
    ];
  } else {
    return [
      "Wie beurteilst du die Gesamtleistung und den Fokus der Mannschaft heute?",
      "Welche Übung oder welcher Spielform-Schwerpunkt hat heute am besten funktioniert?",
      "Was lief heute weniger gut und erfordert im nächsten Training Korrekturen?",
      "Gab es nennenswerte Vorkommnisse, Verletzungen oder Abwesenheiten?",
      "Was ist die Hauptaufgabe für die Trainer bis zur nächsten Einheit?"
    ];
  }
};

export const getWeekDays = (focusDate: Date) => {
  const startOfWeek = new Date(focusDate);
  const day = startOfWeek.getDay();
  const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
  startOfWeek.setDate(diff);

  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    days.push(d);
  }
  return days;
};

export interface SessionPrefillData {
  title?: string;
  date?: string;
  team?: string;
  weeklyGoal?: string;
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
  notes?: string;
  athleticNotes?: string;
  goalkeeperNotes?: string;
  exerciseIds?: string[];
  periodizationLink?: {
    planId: string;
    weekId: string;
    dayId: string;
    weekNumber: number;
    calendarWeek?: string;
    dayName: string;
    weeklyGoal?: string;
  };
}

export function SessionsTab({
  initialPrefill,
  onClearPrefill,
  sessionToEditId,
  onClearEditSessionId,
  onNavigateToPeriodization
}: {
  initialPrefill?: SessionPrefillData | null;
  onClearPrefill?: () => void;
  sessionToEditId?: string | null;
  onClearEditSessionId?: () => void;
  onNavigateToPeriodization?: (target?: { planId?: string; weekId?: string }) => void;
} = {}) {
  const { user, profile, isSuperuser, isAdmin, isCheftrainer } = useAuth();
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [exercisesLoaded, setExercisesLoaded] = useState(false);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);
  const [teams, setTeams] = useState<Team[]>([]);
  const [periodizationPlans, setPeriodizationPlans] = useState<PeriodizationPlan[]>([]);
  const [openedFromPeriodization, setOpenedFromPeriodization] = useState(false);
  const [periodizationLink, setPeriodizationLink] = useState<{
    planId: string;
    weekId: string;
    dayId?: string;
    weekNumber: number;
    calendarWeek?: string;
    dayName?: string;
    weeklyGoal?: string;
  } | null>(null);

  useEffect(() => {
    const unsub = subscribeToPeriodizationPlans((plans) => {
      setPeriodizationPlans(plans);
    });
    return () => {
      if (typeof unsub === "function") unsub();
    };
  }, []);

  const [isCreating, setIsCreating] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).isCreating || false;
      }
    } catch (e) {}
    return false;
  });
  // Abo abgelaufen: gar nicht erst schreiben lassen, was sich nicht speichern lässt
  const planExpired = planStatus(profile) === "expired";
  useEffect(() => {
    if (!planExpired || !isCreating) return;
    setIsCreating(false);
    setPopupConfig({ isOpen: true, title: "Abo abgelaufen", message: "Neue Einheiten und Änderungen gehen wieder nach der Verlängerung. Unter „Mein Abo“ kannst du sie anfragen.", type: 'error' });
  }, [planExpired, isCreating]);
  // Handy (wie die untere Leiste: unter 768 px) startet mit der Terminliste, Computer mit dem Monat
  const [isMobile, setIsMobile] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const onChange = () => setIsMobile(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);
  const [viewType, setViewType] = useState<"grid" | "calendar" | "week" | "agenda">(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches ? "agenda" : "calendar"
  );
  const [agendaDate, setAgendaDate] = useState<string | undefined>(undefined);
  /** Im Handy-Kalender angetippter Tag, den „+“ übernimmt */
  const selectedDayRef = useRef("");
  /** Handy: „Mehr Angaben“ aufgeklappt */
  const [showMoreFields, setShowMoreFields] = useState(false);
  useEffect(() => {
    if (!isCreating) setShowMoreFields(false);
  }, [isCreating]);
  /** Handy: Filter beim Hinzufügen einer Übung */
  const [showPickerFilters, setShowPickerFilters] = useState(false);
  const [showMobileDateFilter, setShowMobileDateFilter] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Form state
  const [title, setTitle] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).title || "";
      }
    } catch (e) {}
    return "";
  });
  const [date, setDate] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).date || "";
      }
    } catch (e) {}
    return "";
  });
  const [team, setTeam] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).team || "";
      }
    } catch (e) {}
    return "";
  });
  const [gamePhase, setGamePhase] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).gamePhase || "";
      }
    } catch (e) {}
    return "";
  });
  const [weeklyGoal, setWeeklyGoal] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).weeklyGoal || "";
      }
    } catch (e) {}
    return "";
  });
  const [learningGoal, setLearningGoal] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).learningGoal || "";
      }
    } catch (e) {}
    return "";
  });
  const [principle, setPrinciple] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).principle || "";
      }
    } catch (e) {}
    return "";
  });
  const [dayFunction, setDayFunction] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).dayFunction || "";
      }
    } catch (e) {}
    return "";
  });
  const [methodology, setMethodology] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).methodology || "";
      }
    } catch (e) {}
    return "";
  });
  const [intensity, setIntensity] = useState<"Low" | "Medium" | "High" | "Recovery" | string>(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).intensity || "Medium";
      }
    } catch (e) {}
    return "Medium";
  });
  const [cognitiveLoad, setCognitiveLoad] = useState<string>(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).cognitiveLoad || "Mittel";
      }
    } catch (e) {}
    return "Mittel";
  });
  const [videoInput, setVideoInput] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).videoInput || "";
      }
    } catch (e) {}
    return "";
  });
  const [coachTeam, setCoachTeam] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).coachTeam || "";
      }
    } catch (e) {}
    return "";
  });
  const [playerCount, setPlayerCount] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).playerCount || "";
      }
    } catch (e) {}
    return "";
  });
  const [pitch, setPitch] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).pitch || "";
      }
    } catch (e) {}
    return "";
  });
  const [durationMinutes, setDurationMinutes] = useState<number | string>(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).durationMinutes || 90;
      }
    } catch (e) {}
    return 90;
  });
  const [startTime, setStartTime] = useState<string>(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).startTime || "";
      }
    } catch (e) {}
    return "";
  });
  const [notes, setNotes] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).notes || "";
      }
    } catch (e) {}
    return "";
  });
  const [athleticNotes, setAthleticNotes] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).athleticNotes || "";
      }
    } catch (e) {}
    return "";
  });
  const [goalkeeperNotes, setGoalkeeperNotes] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).goalkeeperNotes || "";
      }
    } catch (e) {}
    return "";
  });
  const [selectedExerciseIds, setSelectedExerciseIds] = useState<(string | string[])[]>(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).selectedExerciseIds || [];
      }
    } catch (e) {}
    return [];
  });
  const [exerciseNotes, setExerciseNotes] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).exerciseNotes || {};
      }
    } catch (e) {}
    return {};
  });
  const [exerciseDurations, setExerciseDurations] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).exerciseDurations || {};
      }
    } catch (e) {}
    return {};
  });
  const [exerciseSelectedFrames, setExerciseSelectedFrames] = useState<Record<string, number | 'all'>>(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).exerciseSelectedFrames || {};
      }
    } catch (e) {}
    return {};
  });
  const [exerciseCategories, setExerciseCategories] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).exerciseCategories || {};
      }
    } catch (e) {}
    return {};
  });
  const [exerciseSketches, setExerciseSketches] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).exerciseSketches || {};
      }
    } catch (e) {}
    return {};
  });
  const [exerciseCanvasStates, setExerciseCanvasStates] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).exerciseCanvasStates || {};
      }
    } catch (e) {}
    return {};
  });
  const [exerciseCoaching, setExerciseCoaching] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).exerciseCoaching || {};
      }
    } catch (e) {}
    return {};
  });
  const [exerciseProcedure, setExerciseProcedure] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).exerciseProcedure || {};
      }
    } catch (e) {}
    return {};
  });
  const [expandedExerciseCustomization, setExpandedExerciseCustomization] = useState<Record<string, boolean>>({});
  const [activeSketchTarget, setActiveSketchTarget] = useState<{ id: string; title?: string } | null>(null);
  const [initialAiImportImage, setInitialAiImportImage] = useState<string | null>(null);
  const [categoryDurations, setCategoryDurations] = useState<CategoryDurations>(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved && JSON.parse(saved).categoryDurations) {
        return JSON.parse(saved).categoryDurations;
      }
    } catch (e) {}
    return {};
  });
  const [isManualCategoryTimes, setIsManualCategoryTimes] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved && JSON.parse(saved).isManualCategoryTimes !== undefined) {
        return JSON.parse(saved).isManualCategoryTimes;
      }
    } catch (e) {}
    return false;
  });

  // Planning Conflict Modal State (Planungsabgleich Wochendramaturgie & Einheitenplanung)
  const [conflictState, setConflictState] = useState<{
    plan: PeriodizationPlan;
    week: any;
    day: any;
    conflicts: { field: string; label: string; sessionValue: string; periodizationValue: string }[];
    targetEditIdOverride?: string | null;
  } | null>(null);
  const [isConflictModalOpen, setIsConflictModalOpen] = useState(false);

  // Duplicate Team+Date Session Confirmation State
  const [duplicateSessionState, setDuplicateSessionState] = useState<{
    existingSession: TrainingSession;
    matchCount: number;
  } | null>(null);
  const [isDuplicateSessionModalOpen, setIsDuplicateSessionModalOpen] = useState(false);
  const [pendingTargetEditId, setPendingTargetEditId] = useState<string | null>(null);

  // Save lock & idempotency guards against double-clicks / duplicate writes
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);
  const submittedDraftKeysRef = useRef<Set<string>>(new Set());

  // Rückfrage vor dem Anlegen einer neuen Mannschaft (schützt vor Tippfehlern im Namen)
  const [isNewTeamModalOpen, setIsNewTeamModalOpen] = useState(false);

  // Exercise selection state
  const [isExerciseModalOpen, setIsExerciseModalOpen] = useState(false);
  const [previewExerciseForDialog, setPreviewExerciseForDialog] = useState<Exercise | null>(null);
  const [modalActiveTab, setModalActiveTab] = useState<"recommended" | "all">("recommended");
  const [recommendedQuickFilter, setRecommendedQuickFilter] = useState<string | null>(null);
  const [splitTarget, setSplitTarget] = useState<{ index: number, splitIdx: number } | null>(null);
  const [exerciseSearch, setExerciseSearch] = useState("");
  const [exerciseFilterGamePhases, setExerciseFilterGamePhases] = useState<string[]>([]);
  const [exerciseFilterCategory, setExerciseFilterCategory] = useState<string>("all");
  const [exerciseFilterPhase, setExerciseFilterPhase] = useState<string>("all");
  const [exerciseFilterGoal, setExerciseFilterGoal] = useState<string>("all");
  const [exerciseFilterType, setExerciseFilterType] = useState<string>("all");
  const [exerciseFilterPlayers, setExerciseFilterPlayers] = useState<PlayerSearch>(ANY_PLAYERS);
  const [exerciseFilterPrinciples, setExerciseFilterPrinciples] = useState<string[]>([]);

  const [editId, setEditId] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).editId || null;
      }
    } catch (e) {}
    return null;
  });
  const [tempSessionId, setTempSessionId] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).tempSessionId || "";
      }
    } catch (e) {}
    return "";
  });

  // Hat der Trainer etwas eingegeben? Verglichen wird mit dem Stand beim Öffnen. Beim Zurückkehren
  // aus einem anderen Bereich sagt das der Entwurf; ältere Entwürfe ohne Angabe gelten als geändert.
  const [restoredDraft] = useState(readDraft);
  const baselineRef = useRef<{ content: string; changed: boolean } | null>(null);
  const hasChangesRef = useRef(!!restoredDraft && restoredDraft.changed !== false);
  const startFreshForm = () => {
    baselineRef.current = null;
    hasChangesRef.current = false;
  };
  const [askDiscard, setAskDiscard] = useState(false);
  /** Neue oder andere Einheit, die eine angefangene überschreiben würde: erst nachfragen */
  const [pendingStart, setPendingStart] = useState<{ prefill: SessionPrefillData } | { session: TrainingSession } | null>(null);

  // Save changes to draft on change
  useEffect(() => {
    if (isCreating) {
      const content = JSON.stringify([date, team, weeklyGoal, gamePhase, learningGoal, principle, dayFunction, methodology, intensity, cognitiveLoad, videoInput, coachTeam, playerCount, pitch, durationMinutes, startTime, notes, athleticNotes, goalkeeperNotes, isManualCategoryTimes && categoryDurations, selectedExerciseIds, exerciseNotes, exerciseDurations, exerciseSelectedFrames, exerciseCategories, exerciseSketches, exerciseCanvasStates, exerciseCoaching, exerciseProcedure]);
      baselineRef.current ??= { content, changed: hasChangesRef.current };
      hasChangesRef.current = baselineRef.current.changed || content !== baselineRef.current.content;
      const draft = {
        isCreating,
        changed: hasChangesRef.current,
        editId,
        title,
        date,
        team,
        weeklyGoal,
        gamePhase,
        learningGoal,
        principle,
        dayFunction,
        methodology,
        intensity,
        cognitiveLoad,
        videoInput,
        coachTeam,
        playerCount,
        pitch,
        durationMinutes,
        startTime,
        notes,
        athleticNotes,
        goalkeeperNotes,
        categoryDurations,
        isManualCategoryTimes,
        selectedExerciseIds,
        exerciseNotes,
        exerciseDurations,
        exerciseSelectedFrames,
        exerciseCategories,
        exerciseSketches,
        exerciseCanvasStates,
        exerciseCoaching,
        exerciseProcedure,
        tempSessionId,
        periodizationLink
      };
      try {
        localStorage.setItem("training_unit_draft", JSON.stringify(draft));
      } catch (err) {
        console.warn("Draft could not be saved to localStorage:", err);
      }
    } else {
      startFreshForm();
      localStorage.removeItem("training_unit_draft");
    }
  }, [isCreating, editId, title, date, team, weeklyGoal, gamePhase, learningGoal, principle, dayFunction, methodology, intensity, cognitiveLoad, videoInput, coachTeam, playerCount, pitch, durationMinutes, startTime, notes, athleticNotes, goalkeeperNotes, categoryDurations, isManualCategoryTimes, selectedExerciseIds, exerciseNotes, exerciseDurations, exerciseSelectedFrames, exerciseCategories, exerciseSketches, exerciseCanvasStates, exerciseCoaching, exerciseProcedure, tempSessionId, periodizationLink]);

  // Auto-calculate category durations from selected exercises if not manually overridden
  useEffect(() => {
    if (isCreating && !isManualCategoryTimes && exercises.length > 0) {
      const computed = calculateCategoryDurationsFromExercises(selectedExerciseIds, exerciseDurations, exercises, exerciseCategories);
      setCategoryDurations(computed);
    }
  }, [isCreating, isManualCategoryTimes, selectedExerciseIds, exerciseDurations, exercises, exerciseCategories]);

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteErrorMsg, setDeleteErrorMsg] = useState("");

  // Detail Modal State
  const [selectedSession, setSelectedSession] = useState<TrainingSession | null>(null);
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);
  const [sessionDetailTab, setSessionDetailTab] = useState<"exercises" | "questions">("exercises");

  // Team Questions States
  const [customQuestions, setCustomQuestions] = useState<string[]>([]);
  const [isEditingQs, setIsEditingQs] = useState(false);
  const [tempQs, setTempQs] = useState<string[]>([]);

  // Active linked periodization plan & week for the session currently being created/edited
  const activeLinkedPlan = useMemo(() => {
    if (!periodizationLink?.planId) return null;
    return periodizationPlans.find(p => p.id === periodizationLink.planId) || null;
  }, [periodizationLink?.planId, periodizationPlans]);

  const activeLinkedWeek = useMemo(() => {
    if (!activeLinkedPlan) return null;
    return (
      (activeLinkedPlan.weeks || []).find(
        w => w.id === periodizationLink?.weekId || w.weekNumber === periodizationLink?.weekNumber
      ) || null
    );
  }, [activeLinkedPlan, periodizationLink?.weekId, periodizationLink?.weekNumber]);

  // Derived weekly goal from linked plan or stored weekly goal
  const resolvedLinkedWeeklyGoal = useMemo(() => {
    return (
      activeLinkedWeek?.weeklyGoal?.goalDescription ||
      activeLinkedWeek?.learningGoal ||
      activeLinkedWeek?.tacticalFocus ||
      periodizationLink?.weeklyGoal ||
      ""
    );
  }, [activeLinkedWeek, periodizationLink?.weeklyGoal]);

  // Auto-fill weeklyGoal if empty when linked to a periodization week
  useEffect(() => {
    if (!weeklyGoal && resolvedLinkedWeeklyGoal) {
      setWeeklyGoal(resolvedLinkedWeeklyGoal);
    }
  }, [resolvedLinkedWeeklyGoal]);

  // For viewing selectedSession
  const selectedSessionLinkedPlan = useMemo(() => {
    if (!selectedSession?.periodizationLink?.planId) return null;
    return periodizationPlans.find(p => p.id === selectedSession.periodizationLink?.planId) || null;
  }, [selectedSession?.periodizationLink?.planId, periodizationPlans]);

  const selectedSessionLinkedWeek = useMemo(() => {
    if (!selectedSessionLinkedPlan) return null;
    return (
      (selectedSessionLinkedPlan.weeks || []).find(
        w => w.id === selectedSession?.periodizationLink?.weekId || w.weekNumber === selectedSession?.periodizationLink?.weekNumber
      ) || null
    );
  }, [selectedSessionLinkedPlan, selectedSession?.periodizationLink?.weekId, selectedSession?.periodizationLink?.weekNumber]);

  const selectedSessionWeeklyGoal = useMemo(() => {
    return (
      selectedSession?.weeklyGoal ||
      selectedSession?.periodizationLink?.weeklyGoal ||
      selectedSessionLinkedWeek?.weeklyGoal?.goalDescription ||
      selectedSessionLinkedWeek?.learningGoal ||
      selectedSessionLinkedWeek?.tacticalFocus ||
      ""
    );
  }, [selectedSession, selectedSessionLinkedWeek]);

  useEffect(() => {
    if (selectedSession) {
      const teamName = selectedSession.team || "Allgemein";
      const defaultQs = getTeamQuestions(teamName);
      const storageKey = `team_questions_${teamName}`;
      try {
        const saved = localStorage.getItem(storageKey);
        const qs = saved ? JSON.parse(saved) : defaultQs;
        setCustomQuestions(qs);
        setTempQs(qs);
      } catch {
        setCustomQuestions(defaultQs);
        setTempQs(defaultQs);
      }
      setIsEditingQs(false);
    }
  }, [selectedSession]);

  // Ensure tempSessionId is populated once per new-session draft
  useEffect(() => {
    if (isCreating && !editId && !tempSessionId) {
      setTempSessionId("temp_s_" + Date.now().toString());
    }
  }, [isCreating, editId, tempSessionId]);


  const [popupConfig, setPopupConfig] = useState<{isOpen: boolean, title: string, message: string, type: 'success' | 'error' | 'info'}>({
    isOpen: false, title: '', message: '', type: 'info'
  });

  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);

  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;

    const newIds = [...selectedExerciseIds];
    const [draggedId] = newIds.splice(draggedIndex, 1);
    newIds.splice(index, 0, draggedId);

    setSelectedExerciseIds(newIds);
    setDraggedIndex(null);
  };

  const moveExercise = (fromIndex: number, direction: 'up' | 'down') => {
    const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1;
    if (toIndex < 0 || toIndex >= selectedExerciseIds.length) return;
    const newIds = [...selectedExerciseIds];
    const [movedId] = newIds.splice(fromIndex, 1);
    newIds.splice(toIndex, 0, movedId);
    setSelectedExerciseIds(newIds);
  };

  // PDF & Image/Screenshot upload + paste for freetext exercises
  const pdfTargetIdRef = useRef<string | null>(null);
  const hiddenPdfInputRef = useRef<HTMLInputElement>(null);
  const activeFreetextTargetIdRef = useRef<string | null>(null);
  const [zoomedAttachment, setZoomedAttachment] = useState<{ src: string; title: string } | null>(null);

  const triggerPdfUpload = (id: string) => {
    pdfTargetIdRef.current = id;
    activeFreetextTargetIdRef.current = id;
    if (hiddenPdfInputRef.current) {
      hiddenPdfInputRef.current.value = "";
      hiddenPdfInputRef.current.click();
    }
  };

  const processAttachmentFile = async (
    file: File,
    targetId: string,
    source: "upload" | "paste" = "upload"
  ) => {
    if (isPdfFile(file)) {
      if (file.size > 8 * 1024 * 1024) {
        setPopupConfig({
          isOpen: true,
          title: "PDF-Datei zu groß",
          message: "Die PDF-Datei darf maximal 8 MB groß sein.",
          type: "error",
        });
        return;
      }

      const reader = new FileReader();
      reader.onload = (uploadEvent) => {
        const dataUrl = uploadEvent.target?.result as string;
        if (dataUrl) {
          setExerciseSketches((prev) => ({ ...prev, [targetId]: dataUrl }));
          setExerciseCanvasStates((prev) => {
            const updated = { ...prev };
            delete updated[targetId];
            return updated;
          });
          setPopupConfig({
            isOpen: true,
            title: "PDF erfolgreich hinzugefügt",
            message: `Das Dokument "${file.name}" wurde für das Freitext-Element hinterlegt.`,
            type: "success",
          });
        }
      };
      reader.readAsDataURL(file);
      return;
    }

    if (isSupportedImageFile(file)) {
      if (file.size > 15 * 1024 * 1024) {
        setPopupConfig({
          isOpen: true,
          title: "Bilddatei zu groß",
          message: "Das Bild darf maximal 15 MB groß sein.",
          type: "error",
        });
        return;
      }

      try {
        const compressedDataUrl = await compressAttachmentImage(file);
        setExerciseSketches((prev) => ({ ...prev, [targetId]: compressedDataUrl }));
        setExerciseCanvasStates((prev) => {
          const updated = { ...prev };
          delete updated[targetId];
          return updated;
        });
        setPopupConfig({
          isOpen: true,
          title: source === "paste" ? "Screenshot eingefügt" : "Bild erfolgreich hinzugefügt",
          message:
            source === "paste"
              ? "Der Screenshot aus der Zwischenablage wurde optimiert und am Freitext-Element angehängt."
              : `Das Bild "${file.name || "Screenshot"}" wurde optimiert und am Freitext-Element angehängt.`,
          type: "success",
        });
      } catch (err) {
        console.error("Error compressing freetext image attachment:", err);
        setPopupConfig({
          isOpen: true,
          title: "Fehler beim Bild-Import",
          message: "Das Bild konnte nicht verarbeitet werden. Bitte versuche es mit JPG, PNG oder WebP erneut.",
          type: "error",
        });
      }
      return;
    }

    setPopupConfig({
      isOpen: true,
      title: "Ungültiges Dateiformat",
      message: "Bitte wähle eine PDF-Datei oder ein Bild (JPG, PNG, WebP) aus.",
      type: "error",
    });
  };

  const onPdfFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = pdfTargetIdRef.current;
    if (!file || !targetId) return;
    void processAttachmentFile(file, targetId, "upload");
  };

  const extractImageFileFromClipboard = (clipboardData: DataTransfer | null): File | null => {
    if (!clipboardData) return null;
    if (clipboardData.items) {
      for (let i = 0; i < clipboardData.items.length; i++) {
        const item = clipboardData.items[i];
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) return file;
        }
      }
    }
    if (clipboardData.files) {
      for (let i = 0; i < clipboardData.files.length; i++) {
        const file = clipboardData.files[i];
        if (file.type.startsWith("image/")) return file;
      }
    }
    return null;
  };

  const handlePasteIntoFreetext = (e: React.ClipboardEvent, targetId: string) => {
    const imageFile = extractImageFileFromClipboard(e.clipboardData);
    if (!imageFile) return; // Let normal text paste work unhindered
    e.preventDefault();
    e.stopPropagation();
    activeFreetextTargetIdRef.current = targetId;
    void processAttachmentFile(imageFile, targetId, "paste");
  };

  const handleClipboardButtonPaste = async (targetId: string) => {
    activeFreetextTargetIdRef.current = targetId;
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.read !== "function") {
        setPopupConfig({
          isOpen: true,
          title: "Direktes Einfügen per Tastatur",
          message: "Klicke kurz in dieses Freitext-Feld und drücke Strg+V (bzw. Cmd+V), um einen Screenshot einzufügen.",
          type: "info",
        });
        return;
      }
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith("image/"));
        if (imgType) {
          const blob = await item.getType(imgType);
          const ext = imgType.split("/")[1] || "png";
          const file = new File([blob], `screenshot.${ext}`, { type: imgType });
          await processAttachmentFile(file, targetId, "paste");
          return;
        }
      }
      setPopupConfig({
        isOpen: true,
        title: "Kein Bild in der Zwischenablage",
        message: "Kopiere zuerst ein Bild oder erstelle einen Screenshot und füge ihn dann per Button oder Strg+V ein.",
        type: "info",
      });
    } catch {
      setPopupConfig({
        isOpen: true,
        title: "Einfügen per Strg+V / Cmd+V",
        message: "Der Browser hat den direkten Zugriff auf die Zwischenablage blockiert. Klicke einfach in das Freitext-Feld und drücke Strg+V (bzw. Cmd+V).",
        type: "info",
      });
    }
  };

  useEffect(() => {
    if (!isCreating || activeSketchTarget) return;

    const onWindowPaste = (e: ClipboardEvent) => {
      if (e.defaultPrevented) return;
      const imageFile = extractImageFileFromClipboard(e.clipboardData);
      if (!imageFile) return;

      const freetextIds: string[] = [];
      selectedExerciseIds.forEach((item) => {
        if (Array.isArray(item)) {
          item.forEach((subId) => {
            if (typeof subId === "string" && subId.startsWith("text:")) {
              freetextIds.push(subId);
            }
          });
        } else if (typeof item === "string" && item.startsWith("text:")) {
          freetextIds.push(item);
        }
      });

      if (freetextIds.length === 0) return;

      let targetId: string | null = null;
      if (activeFreetextTargetIdRef.current && freetextIds.includes(activeFreetextTargetIdRef.current)) {
        targetId = activeFreetextTargetIdRef.current;
      } else if (freetextIds.length === 1) {
        targetId = freetextIds[0];
      }

      if (!targetId) {
        e.preventDefault();
        setPopupConfig({
          isOpen: true,
          title: "Freitext-Element auswählen",
          message: "Du hast mehrere Freitext-Elemente. Bitte klicke zuerst in das gewünschte Freitext-Feld und drücke dann Strg+V (bzw. Cmd+V).",
          type: "info",
        });
        return;
      }

      e.preventDefault();
      void processAttachmentFile(imageFile, targetId, "paste");
    };

    window.addEventListener("paste", onWindowPaste);
    return () => window.removeEventListener("paste", onWindowPaste);
  }, [isCreating, activeSketchTarget, selectedExerciseIds]);

  const applyPrefill = (initialPrefill: SessionPrefillData) => {
      startFreshForm();
      setIsCreating(true);
      setEditId(null);
      setSelectedSession(null);
      setTitle(initialPrefill.title || "");
      setDate(initialPrefill.date || "");
      setTeam(initialPrefill.team || "");
      setWeeklyGoal(initialPrefill.weeklyGoal || initialPrefill.periodizationLink?.weeklyGoal || "");
      setGamePhase(initialPrefill.gamePhase || "");
      setLearningGoal(initialPrefill.learningGoal || "");
      setPrinciple(initialPrefill.principle || "");
      setDayFunction(initialPrefill.dayFunction || "");
      setMethodology(initialPrefill.methodology || "");
      setIntensity(initialPrefill.intensity || "Medium");
      setCognitiveLoad(initialPrefill.cognitiveLoad || "Mittel");
      setVideoInput(initialPrefill.videoInput || "");
      setCoachTeam(initialPrefill.coachTeam || "");
      setPlayerCount(initialPrefill.playerCount || "");
      setPitch(initialPrefill.pitch || "");
      setDurationMinutes(initialPrefill.durationMinutes || 90);
      setStartTime("");
      setNotes(initialPrefill.notes || "");
      setAthleticNotes(initialPrefill.athleticNotes || initialPrefill.athletics || "");
      setGoalkeeperNotes(initialPrefill.goalkeeperNotes || initialPrefill.goalkeeper || "");
      setSelectedExerciseIds(initialPrefill.exerciseIds || []);
      setExerciseNotes({});
      setExerciseDurations({});
      setExerciseSelectedFrames({});
      setExerciseCategories({});
      setExerciseSketches({});
      setExerciseCanvasStates({});
      setExerciseCoaching({});
      setExerciseProcedure({});
      setCategoryDurations({});
      setIsManualCategoryTimes(false);
      setTempSessionId("");
      setExpandedExerciseCustomization({});
      setPeriodizationLink(initialPrefill.periodizationLink || null);
      if (initialPrefill.periodizationLink) {
        setOpenedFromPeriodization(true);
      }
  };

  useEffect(() => {
    if (!initialPrefill) return;
    if (isCreating && hasChangesRef.current) setPendingStart({ prefill: initialPrefill });
    else applyPrefill(initialPrefill);
    onClearPrefill?.();
  }, [initialPrefill]);

  const handleBackToDramaturgy = () => {
    if (onNavigateToPeriodization) {
      onNavigateToPeriodization({
        planId: periodizationLink?.planId,
        weekId: periodizationLink?.weekId
      });
    }
  };

  // Tag im Wochenplan, der zu dieser Einheit gehört
  const findUnitDay = (sessionId: string) => {
    for (const plan of periodizationPlans) {
      for (const w of plan.weeks || []) {
        const day = w.trainingDays?.find(d => d.unitId === sessionId);
        if (day) return day;
      }
    }
    return null;
  };

  const loadSessionIntoEditor = (stored: TrainingSession) => {
    // Texte, die bei älteren Einheiten nur im Wochenplan stehen, mit anzeigen – sonst gingen sie beim Speichern verloren
    const unitDay = findUnitDay(stored.id);
    const session: TrainingSession = unitDay ? { ...stored, ...fillUnitFromDay(stored, unitDay) } : stored;
    startFreshForm();
    setEditId(session.id);
    setTitle(session.title || "");
    setDate(session.date || "");
    setTeam(session.team || "");
    setWeeklyGoal(session.weeklyGoal || session.periodizationLink?.weeklyGoal || "");
    setGamePhase(session.gamePhase || "");
    setLearningGoal(session.learningGoal || "");
    setPrinciple(session.principle || "");
    setDayFunction(session.dayFunction || "");
    setMethodology(session.methodology || "");
    setIntensity(session.intensity || "Medium");
    setCognitiveLoad(session.cognitiveLoad || "Mittel");
    setVideoInput(session.videoInput || "");
    setCoachTeam(session.coachTeam || "");
    setPlayerCount(session.playerCount || "");
    setPitch(session.pitch || "");
    setDurationMinutes(session.durationMinutes || 90);
    setStartTime(session.startTime || "");
    setNotes(session.notes || "");
    setAthleticNotes(session.athleticNotes || session.athletics || "");
    setGoalkeeperNotes(session.goalkeeperNotes || session.goalkeeper || "");

    // Check for existing link or look up link across available periodization plans
    let resolvedLink = session.periodizationLink || null;
    if (!resolvedLink && periodizationPlans.length > 0) {
      for (const p of periodizationPlans) {
        for (const w of p.weeks || []) {
          const matchedDay = w.trainingDays?.find(d => d.sessionIds?.includes(session.id));
          if (matchedDay) {
            resolvedLink = {
              planId: p.id,
              weekId: w.id,
              dayId: matchedDay.id,
              weekNumber: w.weekNumber,
              calendarWeek: w.calendarWeek ? String(w.calendarWeek) : String(w.weekNumber),
              dayName: matchedDay.dayName,
              weeklyGoal: w.learningGoal || w.weeklyGoalDetails?.goalDescription || w.tacticalFocus || ""
            };
            break;
          }
        }
        if (resolvedLink) break;
      }
    }

    setPeriodizationLink(resolvedLink);
    if (resolvedLink) {
      setOpenedFromPeriodization(true);
    }
    setSelectedExerciseIds(session.exerciseIds || []);
    setExerciseNotes(session.exerciseNotes || {});
    setExerciseDurations(session.exerciseDurations || {});
    setExerciseSelectedFrames(session.exerciseSelectedFrames || {});
    setExerciseCategories(session.exerciseCategories || {});
    setExerciseSketches(session.exerciseSketches || {});
    setExerciseCanvasStates(session.exerciseCanvasStates || {});
    setExerciseCoaching(session.exerciseCoaching || {});
    setExerciseProcedure(session.exerciseProcedure || {});
    setExpandedExerciseCustomization({});
    if (session.categoryDurations) {
      setCategoryDurations(session.categoryDurations);
      setIsManualCategoryTimes(true);
    } else {
      setCategoryDurations(calculateCategoryDurationsFromExercises(session.exerciseIds || [], session.exerciseDurations, exercises, session.exerciseCategories || {}));
      setIsManualCategoryTimes(false);
    }
    setIsCreating(true);
    setSelectedSession(null);
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }, 50);
  };

  // Eine angefangene Einheit nicht stillschweigend überschreiben. Ist es dieselbe, geht es dort einfach weiter.
  const openSessionInEditor = (session: TrainingSession) => {
    if (!isCreating || !hasChangesRef.current) loadSessionIntoEditor(session);
    else if (session.id !== editId) setPendingStart({ session });
  };

  useEffect(() => {
    if (!sessionToEditId) return;

    const session = sessions.find(s => s.id === sessionToEditId);
    if (session) {
      openSessionInEditor(session);
      if (onClearEditSessionId) {
        onClearEditSessionId();
      }
      return;
    }

    // Fallback: Fetch directly from database by id if not yet loaded in local state
    getSessionByIdAsync(sessionToEditId).then((fetched) => {
      if (fetched) {
        openSessionInEditor(fetched);
        if (onClearEditSessionId) {
          onClearEditSessionId();
        }
      }
    }).catch(err => console.error("Error loading session to edit:", err));
  }, [sessionToEditId, sessions, exercises]);

  useEffect(() => {
    const unsubscribeSessions = subscribeToSessions((data) => {
      setSessions(data);
      setSessionsLoaded(true);
    });
    const unsubscribeTeams = subscribeToTeams((data) => {
      setTeams(data);
    });
    // Nutzerliste nur für Admins (Trainernamen sonst aus den Übungen)
    const unsubscribeUsers = isAdmin ? subscribeToUsers(setAllUsers) : () => {};

    const unsubscribeEx = subscribeToExercises((data) => {
      setExercises(data);
      setExercisesLoaded(true);
    });

    return () => {
      unsubscribeSessions();
      unsubscribeTeams();
      unsubscribeUsers();
      unsubscribeEx();
    };
  }, []);

  const getTrainerName = (ex: Exercise) => {
    const user = allUsers.find(u => u.uid === ex.trainerId);
    return user ? (user.displayName || user.email) : (ex.trainer || "Unbekannt");
  };

  const findMatchingPeriodizationDay = (targetDate = date, targetTeam = team) => {
    if (!targetDate || !targetTeam) return null;
    const normTeam = targetTeam.trim().toLowerCase();
    
    // 1. Try periodizationLink if present
    const linkedPlan = periodizationPlans.find(p => p.id === periodizationLink?.planId);
    if (periodizationLink?.planId && (linkedPlan?.team || '').trim().toLowerCase() === normTeam) {
      const plan = periodizationPlans.find(p => p.id === periodizationLink.planId);
      if (plan) {
        for (const w of plan.weeks || []) {
          // Es zählt nur das Datum: Wurde die Einheit verschoben, ist der alte Tag nicht mehr gemeint
          const day = (w.trainingDays || []).find(d => d.date === targetDate);
          if (day) return { plan, week: w, day };
        }
      }
    }

    // 2. Search in all periodization plans for this team
    for (const plan of periodizationPlans) {
      if ((plan.team || '').trim().toLowerCase() !== normTeam) continue;
      for (const w of plan.weeks || []) {
        const day = (w.trainingDays || []).find(d => d.date === targetDate);
        if (day) return { plan, week: w, day };
      }
    }

    return null;
  };

  // Nach dem Speichern den Tag der Einheit zeigen, auch wenn ein Filter sie sonst ausblendet
  const [savedNote, setSavedNote] = useState("");
  useEffect(() => {
    if (!savedNote) return;
    const timer = setTimeout(() => setSavedNote(""), 6000);
    return () => clearTimeout(timer);
  }, [savedNote]);
  const showDay = (iso: string, teamName: string) => {
    setAgendaDate(iso);
    selectedDayRef.current = iso;
    setCurrentMonth(new Date(`${iso}T12:00:00`));
    setFilterTeams((prev) => (prev.length === 0 || prev.includes(teamName) ? prev : [...prev, teamName]));
    if (filterStartDate && iso < filterStartDate) setFilterStartDate("");
    if (filterEndDate && iso > filterEndDate) setFilterEndDate("");
  };

  const performSave = async (
    conflictMode?: 'sync_from_session' | 'sync_from_periodization' | 'skip_sync',
    conflictOverrideState = conflictState,
    targetEditIdOverride?: string | null
  ) => {
    if (isSavingRef.current) return;

    const effectiveEditId = targetEditIdOverride ?? editId ?? null;
    const activeDraftKey = !effectiveEditId && tempSessionId ? tempSessionId : null;
    if (activeDraftKey && submittedDraftKeysRef.current.has(activeDraftKey)) {
      return;
    }

    isSavingRef.current = true;
    setIsSaving(true);
    let createdSessionId: string | null = null;

    try {
      if (!effectiveEditId && team && !teams.find(t => t.name.trim().toLowerCase() === team.trim().toLowerCase())) {
        await saveTeam({ name: team });
      }

      // Automatischen Titel aus Mannschaft & Datum bilden
      const formattedDateForTitle = date
        ? new Date(date + (date.includes("T") ? "" : "T00:00:00")).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
        : "";
      const effectiveTitle = team
        ? `${team} (${formattedDateForTitle || date})`
        : (date ? `Training (${formattedDateForTitle || date})` : "Trainingseinheit");

      const existingSession = effectiveEditId ? sessions.find(s => s.id === effectiveEditId) : null;
      const effectiveLink = periodizationLink || existingSession?.periodizationLink;

      const sessionPayload: Partial<TrainingSession> = {
        title: effectiveTitle,
        date,
        team,
        weeklyGoal,
        gamePhase,
        learningGoal,
        principle,
        dayFunction,
        methodology,
        intensity: (intensity as any) || "Medium",
        cognitiveLoad,
        videoInput,
        coachTeam,
        athletics: athleticNotes,
        goalkeeper: goalkeeperNotes,
        playerCount,
        pitch,
        durationMinutes: typeof durationMinutes === "string" ? parseInt(durationMinutes) || 90 : durationMinutes,
        startTime,
        notes,
        athleticNotes,
        goalkeeperNotes,
        categoryDurations,
        exerciseIds: selectedExerciseIds,
        exerciseNotes,
        exerciseDurations,
        exerciseSelectedFrames,
        exerciseCategories,
        exerciseSketches,
        exerciseCanvasStates,
        exerciseCoaching,
        exerciseProcedure,
        lastEditedBy: user?.uid,
        lastEditedByName: user?.displayName || user?.email || "Trainer",
        updatedAt: Date.now(),
        ...(effectiveLink ? { periodizationLink: { ...effectiveLink, weeklyGoal: weeklyGoal || effectiveLink.weeklyGoal || "" } } : {})
      };

      // If user chose to let Session lead in conflict resolution:
      if (conflictMode === 'sync_from_session') {
        sessionPayload.type = "training";
      }

      // If user chose to let Week Dramaturgy lead, apply the periodization day values to the session:
      if (conflictMode === 'sync_from_periodization' && conflictOverrideState) {
        const d = conflictOverrideState.day;
        if (d.dayFunction) sessionPayload.dayFunction = d.dayFunction;
        if (d.learningGoal || d.dailyGoal || d.focus) sessionPayload.learningGoal = d.learningGoal || d.dailyGoal || d.focus;
        if (d.gamePhase) sessionPayload.gamePhase = d.gamePhase;
        if (d.principle) sessionPayload.principle = d.principle;
        if (d.methodology) sessionPayload.methodology = d.methodology;
        if (d.cognitiveLoad) sessionPayload.cognitiveLoad = d.cognitiveLoad;
        if (d.videoInput) sessionPayload.videoInput = d.videoInput;
        if (d.coachTeam) sessionPayload.coachTeam = d.coachTeam;
        if (d.intensity) sessionPayload.intensity = d.intensity as any;
        if (d.durationMinutes !== undefined) sessionPayload.durationMinutes = Number(d.durationMinutes) || 90;
        if (d.notes) sessionPayload.notes = d.notes;
        if (d.type) sessionPayload.type = d.type;
        if (d.individualization) sessionPayload.individualization = d.individualization;
        if (d.athletics || d.specialistInput) {
          sessionPayload.athletics = d.athletics || d.specialistInput;
          sessionPayload.athleticNotes = d.athletics || d.specialistInput;
        }
        if (d.goalkeeper) {
          sessionPayload.goalkeeper = d.goalkeeper;
          sessionPayload.goalkeeperNotes = d.goalkeeper;
        }
        if (d.pitch) sessionPayload.pitch = d.pitch;
        if (d.playerCount) sessionPayload.playerCount = d.playerCount;
      }

      // Einheit und Wochenplan werden in einem Schritt gespeichert
      if (!effectiveEditId && activeDraftKey) {
        submittedDraftKeysRef.current.add(activeDraftKey);
      }
      const savedSessionId = await saveSessionWithPlans(sessionPayload, {
        id: effectiveEditId,
        previous: existingSession,
        updateContent: conflictMode !== 'skip_sync',
        keepFilled: !effectiveEditId && !openedFromPeriodization
      });
      if (!effectiveEditId) {
        createdSessionId = savedSessionId;
        setEditId(savedSessionId);
      }
      setSavedNote(`Gespeichert: ${[team, date && `${getGermanWeekdayName(date)}, ${formatDateGerman(date)}`].filter(Boolean).join(", ")}`);
      showDay(date, team);

      try {
        localStorage.removeItem("training_unit_draft");
      } catch (e) {}

      setTitle("");
      setDate("");
      setTeam("");
      setWeeklyGoal("");
      setGamePhase("");
      setLearningGoal("");
      setPrinciple("");
      setDayFunction("");
      setMethodology("");
      setIntensity("Medium");
      setCognitiveLoad("Mittel");
      setVideoInput("");
      setCoachTeam("");
      setPlayerCount("");
      setPitch("");
      setDurationMinutes(90);
      setStartTime("");
      setNotes("");
      setAthleticNotes("");
      setGoalkeeperNotes("");
      setCategoryDurations({});
      setIsManualCategoryTimes(false);
      setSelectedExerciseIds([]);
      setExerciseNotes({});
      setExerciseDurations({});
      setExerciseSelectedFrames({});
      setExerciseCategories({});
      setExerciseSketches({});
      setExerciseCanvasStates({});
      setExerciseCoaching({});
      setExerciseProcedure({});
      setExpandedExerciseCustomization({});
      setPeriodizationLink(null);
      setOpenedFromPeriodization(false);
      setIsCreating(false);
      setEditId(null);
      setTempSessionId("");
      setPendingTargetEditId(null);
      setDuplicateSessionState(null);
      setIsDuplicateSessionModalOpen(false);
    } catch (error) {
      if (activeDraftKey && !createdSessionId) {
        submittedDraftKeysRef.current.delete(activeDraftKey);
      }
      console.error("Fehler beim Speichern:", error);
      setPopupConfig({
        isOpen: true,
        title: "Fehler",
        message: "Es gab einen Fehler beim Speichern der Einheit.",
        type: 'error'
      });
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  const handleSave = async (
    optionsOrForce?: boolean | {
      forceBypassConflictCheck?: boolean;
      forceBypassDuplicateCheck?: boolean;
      bypassNewTeamCheck?: boolean;
      targetEditIdOverride?: string | null;
    } | React.MouseEvent
  ) => {
    if (isSavingRef.current) return;

    const opts = typeof optionsOrForce === "boolean"
      ? { forceBypassConflictCheck: optionsOrForce }
      : (optionsOrForce && typeof optionsOrForce === "object" && !("nativeEvent" in optionsOrForce))
      ? optionsOrForce
      : {};

    if (!date) {
      setPopupConfig({
        isOpen: true,
        title: "Fehlendes Datum",
        message: "Bitte wähle ein Datum für die Trainingseinheit aus.",
        type: 'error'
      });
      return;
    }

    const effectiveEditId = opts.targetEditIdOverride ?? editId ?? null;

    // Duplicate check: when creating a new session, check if another session already exists for same team & date
    if (!effectiveEditId && !opts.forceBypassDuplicateCheck) {
      const normDate = date.trim();
      const normTeam = (team || "").trim().toLowerCase();
      const matchingExisting = sessions
        .filter((s) => (s.date || "").trim() === normDate && (s.team || "").trim().toLowerCase() === normTeam)
        .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));

      if (matchingExisting.length > 0) {
        setDuplicateSessionState({
          existingSession: matchingExisting[0],
          matchCount: matchingExisting.length
        });
        setIsDuplicateSessionModalOpen(true);
        return;
      }
    }

    if (!effectiveEditId && !opts.bypassNewTeamCheck && team && !teams.find(t => t.name.trim().toLowerCase() === team.trim().toLowerCase())) {
      setPendingTargetEditId(effectiveEditId);
      setIsNewTeamModalOpen(true);
      return;
    }

    // Check for conflicts with Wochendramaturgie
    if (!opts.forceBypassConflictCheck) {
      const matched = findMatchingPeriodizationDay();
      // Gehört der Tag schon zu einer Einheit, gibt es nichts abzugleichen: Die Einheit ist die Quelle.
      // Dasselbe gilt für eine neue Einheit, die gerade aus genau diesem Plantag heraus geplant wird.
      const plannedFromThisDay = !effectiveEditId && openedFromPeriodization && periodizationLink?.dayId === matched?.day.id;
      if (matched && !matched.day.unitId && !plannedFromThisDay) {
        const detectedConflicts: UnitDifference[] = compareUnitWithDay(matched.day, {
          learningGoal, dayFunction, gamePhase, principle, methodology, intensity, cognitiveLoad,
          durationMinutes, videoInput, coachTeam, playerCount, pitch, notes,
          athletics: athleticNotes,
          goalkeeper: goalkeeperNotes
        });

        // Eine gemeinsame Einheit auf einen freien Tag zu verschieben, ist kein Widerspruch
        const dayIsFree = matched.day.type === "rest" && !(matched.day.learningGoal || matched.day.dailyGoal || matched.day.focus || matched.day.notes);
        const movesToFreeDay = dayIsFree && !!effectiveEditId && !!findUnitDay(effectiveEditId);

        if (detectedConflicts.length > 0 && !movesToFreeDay) {
          setConflictState({
            plan: matched.plan,
            week: matched.week,
            day: matched.day,
            conflicts: detectedConflicts,
            targetEditIdOverride: effectiveEditId
          });
          setIsConflictModalOpen(true);
          return;
        }
      }
    }

    await performSave(undefined, undefined, effectiveEditId);
  };

  const requestCancel = () => (hasChangesRef.current ? setAskDiscard(true) : handleCancel());

  const handleCancel = () => {
    try {
      localStorage.removeItem("training_unit_draft");
    } catch (e) {}
    setTitle("");
    setDate("");
    setTeam("");
    setWeeklyGoal("");
    setGamePhase("");
    setLearningGoal("");
    setPrinciple("");
    setDayFunction("");
    setMethodology("");
    setIntensity("Medium");
    setCognitiveLoad("Mittel");
    setVideoInput("");
    setCoachTeam("");
    setPlayerCount("");
    setPitch("");
    setDurationMinutes(90);
    setStartTime("");
    setNotes("");
    setAthleticNotes("");
    setGoalkeeperNotes("");
    setCategoryDurations({});
    setIsManualCategoryTimes(false);
    setSelectedExerciseIds([]);
    setExerciseNotes({});
    setExerciseDurations({});
    setExerciseSelectedFrames({});
    setExerciseCategories({});
    setExerciseSketches({});
    setExerciseCanvasStates({});
    setExerciseCoaching({});
    setExerciseProcedure({});
    setExpandedExerciseCustomization({});
    setPeriodizationLink(null);
    setOpenedFromPeriodization(false);
    setIsCreating(false);
    setEditId(null);
    setTempSessionId("");
    setPendingTargetEditId(null);
    setDuplicateSessionState(null);
    setIsDuplicateSessionModalOpen(false);
  };

  const confirmNewTeam = async () => {
    if (isSavingRef.current) return;
    setIsNewTeamModalOpen(false);
    await handleSave({
      bypassNewTeamCheck: true,
      forceBypassDuplicateCheck: true,
      targetEditIdOverride: pendingTargetEditId
    });
  };

  const confirmDelete = async () => {
    const session = sessions.find(s => s.id === deleteId);
    if (!session || !deleteId) return;

    const canDelete = isSuperuser || (user?.uid && session.createdBy === user.uid);
    if (!canDelete) {
      setDeleteErrorMsg("Nur der Ersteller dieser Einheit und der Superuser dürfen sie löschen.");
      return;
    }

    try {
      await deleteSessionWithPlans(session);
      setDeleteId(null);
      setDeleteErrorMsg("");
    } catch (error: any) {
      console.error("Error deleting session:", error);
      setDeleteErrorMsg("Fehler beim Löschen der Einheit.");
    }
  };

  const handleEditClick = (session: TrainingSession) => {
    loadSessionIntoEditor(session);
  };

  const filteredExercises = exercises.filter(ex => {
    const searchLower = exerciseSearch.toLowerCase();
    const matchesSearch = (
      ex.name.toLowerCase().includes(searchLower) ||
      (Array.isArray(ex.goal) ? ex.goal.join(" ") : ex.goal).toLowerCase().includes(searchLower) ||
      ex.phase.toLowerCase().includes(searchLower) ||
      (ex.gamePhase || "").toLowerCase().includes(searchLower) ||
      ex.type.toLowerCase().includes(searchLower) ||
      (Array.isArray(ex.principle) ? ex.principle.join(" ") : ex.principle).toLowerCase().includes(searchLower) ||
      (getTrainerName(ex).toLowerCase().includes(searchLower))
    );
    const matchesGamePhase = matchesExerciseGamePhase(ex, exerciseFilterGamePhases);
    const matchesCategory = exerciseFilterCategory && exerciseFilterCategory !== "all" ? (ex as any).category?.trim() === exerciseFilterCategory : true;
    const matchesPhase = exerciseFilterPhase && exerciseFilterPhase !== "all" ? ex.phase?.trim() === exerciseFilterPhase : true;
    const matchesGoal = exerciseFilterGoal && exerciseFilterGoal !== "all" ? (Array.isArray(ex.goal) ? ex.goal.includes(exerciseFilterGoal) : ex.goal?.trim() === exerciseFilterGoal) : true;
    const matchesType = exerciseFilterType && exerciseFilterType !== "all" ? ex.type?.trim() === exerciseFilterType : true;
    const matchesPlayers = matchPlayers(ex, exerciseFilterPlayers) !== null;
    const matchesPrinciple = matchesExercisePrinciple(ex.principle, exerciseFilterPrinciples);

    return matchesSearch && matchesGamePhase && matchesCategory && matchesPhase && matchesGoal && matchesType && matchesPlayers && matchesPrinciple;
  });

  const uniqueCategories = Array.from(new Set(exercises.map(e => (e as any).category?.trim()).filter(Boolean))) as string[];
  const uniquePhases = Array.from(new Set(exercises.map(e => e.phase?.trim()).filter(Boolean))) as string[];
  const uniqueGoals = Array.from(new Set(exercises.flatMap(e => Array.isArray(e.goal) ? e.goal : (e.goal ? [e.goal] : [])))).filter(Boolean) as string[];
  const uniqueTypes = Array.from(new Set(exercises.map(e => e.type?.trim()).filter(Boolean))) as string[];
  const uniquePrinciples = Array.from(new Set(exercises.flatMap(e => Array.isArray(e.principle) ? e.principle : (e.principle ? [e.principle] : [])))).filter(Boolean) as string[];

  const isExerciseSelected = (id: string) => {
    return selectedExerciseIds.some(item => Array.isArray(item) ? item.includes(id) : item === id);
  };

  const handleToggleExercise = (ex: Exercise) => {
    if (splitTarget) {
      setSelectedExerciseIds(prev => {
        const newIds = [...prev];
        const split = [...(newIds[splitTarget.index] as string[])];
        split[splitTarget.splitIdx] = ex.id;
        newIds[splitTarget.index] = split;
        return newIds;
      });
      setSplitTarget(null);
      setIsExerciseModalOpen(false);
    } else {
      const alreadySelected = isExerciseSelected(ex.id);
      if (alreadySelected) {
        setSelectedExerciseIds(prev => prev.map(item => {
          if (Array.isArray(item)) return item.map(id => id === ex.id ? "" : id);
          return item;
        }).filter(item => item !== ex.id));
      } else {
        setSelectedExerciseIds(prev => [...prev, ex.id]);
      }
    }
  };

  interface ScoredExerciseMatch {
    exercise: Exercise;
    score: number;
    reasons: { label: string; text: string; color: string }[];
  }

  const { scoredRecommendedExercises, hasActiveSessionCriteria } = useMemo(() => {
    const rawGamePhase = (gamePhase || "").trim().toLowerCase();
    const rawPrinciple = (principle || "").trim().toLowerCase();
    const rawGoal = (learningGoal || weeklyGoal || "").trim().toLowerCase();
    const rawDay = (dayFunction || "").trim().toLowerCase();
    const quick = (recommendedQuickFilter || "").trim().toLowerCase();

    const hasCriteria = Boolean(rawGamePhase || rawPrinciple || rawGoal || rawDay || exerciseFilterGamePhases.length > 0 || exerciseFilterPrinciples.length > 0);

    const parsedSessionPhase = gamePhase ? parseGamePhase(gamePhase) : null;
    const sessionMainPhase = (parsedSessionPhase?.mainPhase || "").toLowerCase();
    const sessionSubPhases = (parsedSessionPhase?.subPhases || []).map(s => s.toLowerCase());

    const scoredList: ScoredExerciseMatch[] = [];

    exercises.forEach(ex => {
      if (exerciseFilterGamePhases.length > 0 && !matchesExerciseGamePhase(ex, exerciseFilterGamePhases)) {
        return;
      }
      if (exerciseFilterPrinciples.length > 0 && !matchesExercisePrinciple(ex.principle, exerciseFilterPrinciples)) {
        return;
      }
      let score = 0;
      const reasons: { label: string; text: string; color: string }[] = [];

      const exName = (ex.name || "").toLowerCase();
      const exPhase = (ex.phase || "").toLowerCase();
      const exGamePhase = (ex.gamePhase || "").toLowerCase();
      const exGoals = (Array.isArray(ex.goal) ? ex.goal.join(" ") : (ex.goal || "")).toLowerCase();
      const exPrinciples = (Array.isArray(ex.principle) ? ex.principle.join(" ") : (ex.principle || "")).toLowerCase();
      const exType = (ex.type || "").toLowerCase();

      // Quick filter
      if (quick) {
        if (quick.includes("offensiv") && (exGamePhase.includes("offensiv") || exGoals.includes("angriff") || exGoals.includes("tor") || exGoals.includes("aufbau") || exPhase.includes("hauptteil"))) {
          score += 45;
          reasons.push({ label: "Schwerpunkt", text: "Offensiv / Ballbesitz", color: "bg-emerald-100 text-emerald-800 border-emerald-300" });
        } else if (quick.includes("defensiv") && (exGamePhase.includes("defensiv") || exGoals.includes("verteidig") || exGoals.includes("press") || exGoals.includes("kompakt"))) {
          score += 45;
          reasons.push({ label: "Schwerpunkt", text: "Defensiv / Gegen den Ball", color: "bg-blue-100 text-blue-800 border-blue-300" });
        } else if (quick.includes("umschalt") && (exGamePhase.includes("umschalt") || exGoals.includes("konter") || exGoals.includes("gegenpress") || exName.includes("umschalt"))) {
          score += 45;
          reasons.push({ label: "Schwerpunkt", text: "Umschaltspiel", color: "bg-amber-100 text-amber-800 border-amber-300" });
        } else if (quick.includes("torschuss") && (exType.includes("torschuss") || exGoals.includes("torschuss") || exGoals.includes("abschluss") || exName.includes("torschuss"))) {
          score += 45;
          reasons.push({ label: "Schwerpunkt", text: "Torschuss & Abschluss", color: "bg-rose-100 text-rose-800 border-rose-300" });
        } else if (quick.includes("pass") && (exType.includes("pass") || exGoals.includes("pass") || exGoals.includes("kombination") || exName.includes("pass"))) {
          score += 45;
          reasons.push({ label: "Schwerpunkt", text: "Passspiel & Kombination", color: "bg-teal-100 text-teal-800 border-teal-300" });
        } else if (quick.includes("spielform") && (exType.includes("spielform") || exName.includes("spiel") || exPhase.includes("hauptteil") || (ex as any).category === "spielen")) {
          score += 45;
          reasons.push({ label: "Schwerpunkt", text: "Spielform", color: "bg-purple-100 text-purple-800 border-purple-300" });
        }
      }

      // 1. Game Phase Match
      if (rawGamePhase) {
        if (exGamePhase && (exGamePhase.includes(rawGamePhase) || rawGamePhase.includes(exGamePhase))) {
          score += 50;
          reasons.push({ label: "Spielphase", text: ex.gamePhase || gamePhase, color: "bg-emerald-100 text-emerald-800 border-emerald-200" });
        } else if (sessionMainPhase && exGamePhase.includes(sessionMainPhase)) {
          score += 35;
          reasons.push({ label: "Spielphase", text: parsedSessionPhase?.mainPhase || "Phase", color: "bg-emerald-50 text-emerald-800 border-emerald-200" });
        } else {
          const matchedSub = sessionSubPhases.find(sub => sub.length > 3 && (exGamePhase.includes(sub) || exGoals.includes(sub) || exPrinciples.includes(sub)));
          if (matchedSub) {
            score += 25;
            reasons.push({ label: "Unterphase", text: matchedSub, color: "bg-emerald-50 text-emerald-800 border-emerald-200" });
          }
        }
      }

      // 2. Principle Match
      if (rawPrinciple) {
        const principleKeywords = rawPrinciple.split(/[,;\n/]+/).map(p => p.trim()).filter(p => p.length > 2);
        const matched = principleKeywords.find(pk => exPrinciples.includes(pk) || exGoals.includes(pk) || exName.includes(pk));
        if (matched) {
          score += 35;
          reasons.push({ label: "Prinzip", text: matched, color: "bg-amber-100 text-amber-800 border-amber-200" });
        }
      }

      // 3. Goal Match
      if (rawGoal) {
        const goalWords = rawGoal.split(/\s+/).map(w => w.replace(/[^\w]/g, "")).filter(w => w.length > 3);
        const matchedWord = goalWords.find(w => exGoals.includes(w) || exName.includes(w));
        if (matchedWord) {
          score += 25;
          reasons.push({ label: "Ziel", text: matchedWord, color: "bg-blue-100 text-blue-800 border-blue-200" });
        }
      }

      // 4. Periodization Day Match
      if (rawDay) {
        if (rawDay.includes("md-4") || rawDay.includes("kraft")) {
          if (exType.includes("1v1") || exType.includes("zweikampf") || exName.includes("1v1") || exGoals.includes("zweikampf")) {
            score += 25;
            reasons.push({ label: "Periodisierung", text: `${dayFunction} (Kraft / 1v1)`, color: "bg-purple-100 text-purple-800 border-purple-200" });
          }
        } else if (rawDay.includes("md-3") || rawDay.includes("ausdauer") || rawDay.includes("groß")) {
          if (exType.includes("spielform") || exPhase.includes("hauptteil") || (ex as any).category === "spielen") {
            score += 25;
            reasons.push({ label: "Periodisierung", text: `${dayFunction} (Belastung / Spielform)`, color: "bg-purple-100 text-purple-800 border-purple-200" });
          }
        } else if (rawDay.includes("md-2") || rawDay.includes("schnelligkeit") || rawDay.includes("taktik")) {
          if (exGamePhase.includes("umschalt") || exGoals.includes("konter") || exGoals.includes("schnelligkeit") || exType.includes("umschalt")) {
            score += 25;
            reasons.push({ label: "Periodisierung", text: `${dayFunction} (Schnelligkeit / Taktik)`, color: "bg-purple-100 text-purple-800 border-purple-200" });
          }
        } else if (rawDay.includes("md-1") || rawDay.includes("aktivierung") || rawDay.includes("standard")) {
          if (exType.includes("torschuss") || exGoals.includes("standard") || exName.includes("torschuss") || exName.includes("rondo") || exPhase.includes("aufwärmen")) {
            score += 25;
            reasons.push({ label: "Periodisierung", text: `${dayFunction} (Abschluss & Spritzigkeit)`, color: "bg-purple-100 text-purple-800 border-purple-200" });
          }
        }
      }

      // Search filter within recommendations
      if (exerciseSearch.trim()) {
        const s = exerciseSearch.toLowerCase();
        const matchesSearch = exName.includes(s) || exGoals.includes(s) || exPrinciples.includes(s) || exPhase.includes(s);
        if (matchesSearch) {
          score += 15;
        } else {
          score = 0; // Filtered out
        }
      }

      if (score > 0) {
        scoredList.push({ exercise: ex, score, reasons });
      }
    });

    scoredList.sort((a, b) => b.score - a.score);

    return {
      scoredRecommendedExercises: scoredList,
      hasActiveSessionCriteria: hasCriteria
    };
  }, [exercises, gamePhase, principle, learningGoal, weeklyGoal, dayFunction, recommendedQuickFilter, exerciseSearch, exerciseFilterGamePhases, exerciseFilterPrinciples]);

  const [filterTeams, setFilterTeams] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("sessions_filter_teams");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [filterStartDate, setFilterStartDate] = useState<string>("");
  const [filterEndDate, setFilterEndDate] = useState<string>("");

  const [isTeamDropdownOpen, setIsTeamDropdownOpen] = useState(false);
  const teamDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem("sessions_filter_teams", JSON.stringify(filterTeams));
    } catch (e) {
      console.error("Error saving teams filter:", e);
    }
  }, [filterTeams]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (teamDropdownRef.current && !teamDropdownRef.current.contains(event.target as Node)) {
        setIsTeamDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredSessions = useMemo(() => {
    const list = sessions.filter(session => {
      // Role-based visibility logic
      const isCreator = session.createdBy === user?.uid;
      const isVisibleViaPermissions = profile?.visibleTrainers?.includes(session.createdBy || "") ||
        profile?.visibleSessionCreators?.includes(session.createdBy || "") ||
        (!!session.team && (
          profile?.visibleSessionTeams?.includes(session.team) || 
          session.team === profile?.team ||
          profile?.assignedTeams?.includes(session.team)
        ));
      const canSeeAll = isSuperuser || (
        profile?.canSeeAllSessions !== undefined
          ? profile.canSeeAllSessions
          : (profile?.role === 'admin' || profile?.role === 'vereinsadmin' || profile?.role === 'cheftrainer')
      );

      const canSee = canSeeAll || isCreator || isVisibleViaPermissions;

      if (!canSee) return false;

      if (filterTeams.length > 0 && (!session.team || !filterTeams.includes(session.team))) return false;
      if (filterStartDate && session.date < filterStartDate) return false;
      if (filterEndDate && session.date > filterEndDate) return false;
      return true;
    });

    // Sort so user's team sessions appear first, then by date descending
    return list.sort((a, b) => {
      if (profile?.team) {
        const aIsMyTeam = a.team === profile.team ? 1 : 0;
        const bIsMyTeam = b.team === profile.team ? 1 : 0;
        if (aIsMyTeam !== bIsMyTeam) {
          return bIsMyTeam - aIsMyTeam;
        }
      }
      return (b.date || "").localeCompare(a.date || "");
    });
  }, [sessions, user?.uid, profile, isSuperuser, isAdmin, isCheftrainer, filterTeams, filterStartDate, filterEndDate]);

  const renderSingleExerciseContent = (item: string | string[], idx: number, totalCount: number) => {
    if (!item) {
      return <div className="text-center text-slate-600 py-8 font-bold italic">Übung nicht gefunden.</div>;
    }

    if (Array.isArray(item)) {
      return (
        <div className="w-full mx-auto space-y-6">
          <div className="flex items-center justify-between border-b pb-2">
            <h2 className="text-lg md:text-xl font-bold text-emerald-900 flex items-center gap-2">
              <Users className="w-5 h-5" /> {idx + 1}. Gruppen-Split
            </h2>
          </div>
          <div className="flex flex-col md:flex-row gap-6">
            {item.map((splitId, splitIdx) => {
              if (typeof splitId !== 'string') return null;
              const specificNote = selectedSession?.exerciseNotes?.[splitId];
              if (splitId.startsWith('text:')) {
                const customText = parseFreetextExercise(splitId).title;
                const sketchOrPdf = selectedSession?.exerciseSketches?.[splitId];
                return (
                  <div key={splitIdx} className="md:w-1/2 flex flex-col space-y-4 border border-blue-200 rounded-xl p-4 bg-blue-50/10">
                    <div className="text-xs font-bold text-blue-600">Gruppe {splitIdx + 1} (Freitext)</div>
                    {specificNote && (
                      <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 shadow-sm">
                        <h3 className="font-bold text-blue-900 mb-1 flex items-center gap-2 text-xs">
                          <FileText className="w-3 h-3" /> Notizen
                        </h3>
                        <p className="text-blue-800 whitespace-pre-wrap text-xs leading-relaxed">{specificNote}</p>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-bold text-slate-900">{customText}</h3>
                      <div className="flex items-center gap-1.5">
                        {selectedSession?.exerciseCategories?.[splitId] ? (
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-full text-2xs font-medium border border-slate-200">
                            {getCategoryLabel(selectedSession.exerciseCategories[splitId])}
                          </span>
                        ) : null}
                        <span className="px-2 py-0.5 bg-blue-100 text-blue-600 rounded-full text-2xs font-medium">Freitext</span>
                      </div>
                    </div>
                    {sketchOrPdf && (
                      isPdfDocument(sketchOrPdf) ? (
                        <div className="rounded-xl overflow-hidden border border-blue-200 bg-white shadow-2xs">
                          <PdfViewerEmbed
                            pdfUrl={sketchOrPdf}
                            title={customText ? `PDF: ${customText}` : `Gruppe ${splitIdx + 1}`}
                            isCompact={true}
                            heightClass="h-56 sm:h-64"
                          />
                        </div>
                      ) : (
                        <div className="rounded-lg overflow-hidden border border-slate-200 bg-white p-2 flex justify-center relative group">
                          <img
                            src={sketchOrPdf}
                            alt={customText ? `Anhang: ${customText}` : `Gruppe ${splitIdx + 1}`}
                            referrerPolicy="no-referrer"
                            onClick={() => setZoomedAttachment({ src: sketchOrPdf, title: customText || `Gruppe ${splitIdx + 1}` })}
                            className="max-h-40 object-contain rounded-lg cursor-zoom-in"
                          />
                        </div>
                      )
                    )}
                    <div className="grid grid-cols-2 gap-4 text-xs tabular-nums mt-auto">
                      {selectedSession?.exerciseDurations?.[splitId] ? (
                        <div>
                          <span className="text-slate-600 block text-xs font-semibold">Dauer</span>
                          <span className="font-medium">{selectedSession.exerciseDurations[splitId]} Min.</span>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              }
              const ex = exercises.find(e => e.id === splitId);
              if (!ex) return (
                <div key={splitIdx} className="md:w-1/2 p-6 flex items-center justify-center text-slate-500 italic border rounded-xl border-dashed">
                  Gruppe {splitIdx + 1}: Keine Übung zugewiesen
                </div>
              );
              return (
                <div key={splitIdx} className="md:w-1/2 flex flex-col space-y-4 border border-slate-200 rounded-xl p-4 bg-white">
                  <div className="text-xs font-bold text-emerald-700">Gruppe {splitIdx + 1}</div>
                  {specificNote && (
                    <div className="bg-emerald-50 p-3 rounded-lg border border-emerald-100 shadow-sm">
                      <h3 className="font-bold text-emerald-900 mb-1 flex items-center gap-2 text-xs">
                        <FileText className="w-3 h-3" /> Notizen
                      </h3>
                      <p className="text-emerald-800 whitespace-pre-wrap text-xs leading-relaxed">{specificNote}</p>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-slate-900">{ex.name}</h3>
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full text-2xs font-medium">{ex.phase}</span>
                  </div>
                  {selectedSession?.exerciseSketches?.[splitId] ? (
                    <div className="flex justify-center">
                      <div className="rounded-lg overflow-hidden border border-blue-200 bg-blue-50/50 p-2 inline-flex flex-col items-center">
                        <span className="text-2xs font-bold text-blue-600 mb-1 flex items-center gap-1">
                          <PenTool size={11} /> Abgewandelte Skizze (Einheit)
                        </span>
                        <img src={selectedSession.exerciseSketches[splitId]} alt={ex.name} className="max-w-full max-h-[150px] object-contain rounded-lg" />
                      </div>
                    </div>
                  ) : ex.frames && ex.frames.length > 0 ? (
                    <div className="flex gap-2 overflow-x-auto pb-2 snap-x">
                      {ex.frames.map((frame, fIdx) => (
                        <div key={fIdx} className="flex-shrink-0 w-full flex justify-center snap-center relative">
                          <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex relative">
                            <span className="absolute top-1 left-2 text-2xs font-bold text-slate-500">Bild {fIdx + 1}</span>
                            <ExercisePicture of={frame} alt={`${ex.name} - Bild ${fIdx + 1}`} className="max-w-full max-h-[150px] object-contain" referrerPolicy="no-referrer" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : hasPicture(ex) ? (
                    <div className="flex justify-center">
                      <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex">
                        <ExercisePicture of={ex} alt={ex.name} className="max-w-full max-h-[150px] object-contain" referrerPolicy="no-referrer" />
                      </div>
                    </div>
                  ) : null}
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    {ex.players && (
                      <div>
                        <span className="text-slate-600 block text-xs font-semibold">Spieler</span>
                        <span className="font-medium">{playersText(ex)}</span>
                      </div>
                    )}
                    {ex.type && (
                      <div>
                        <span className="text-slate-600 block text-xs font-semibold">Typ</span>
                        <span className="font-medium">{ex.type}</span>
                      </div>
                    )}
                  </div>
                  {(() => {
                    const effectiveProcedure = selectedSession?.exerciseProcedure?.[splitId] !== undefined
                      ? selectedSession.exerciseProcedure[splitId]
                      : ex.procedure;
                    const isCustomProcedure = selectedSession?.exerciseProcedure?.[splitId] !== undefined && selectedSession.exerciseProcedure[splitId] !== ex.procedure;
                    const effectiveCoaching = selectedSession?.exerciseCoaching?.[splitId] !== undefined
                      ? selectedSession.exerciseCoaching[splitId]
                      : ex.coaching;
                    const isCustomCoaching = selectedSession?.exerciseCoaching?.[splitId] !== undefined && selectedSession.exerciseCoaching[splitId] !== ex.coaching;

                    return (
                      <div className="space-y-2 mt-2">
                        {effectiveProcedure && (
                          <div>
                            <div className="flex items-center justify-between mb-0.5">
                              <span className="text-slate-600 block text-xs font-semibold">Ablauf</span>
                              {isCustomProcedure && (
                                <span className="text-2xs font-bold text-purple-700 bg-purple-100 px-1.5 py-0.5 rounded-lg">Angepasst</span>
                              )}
                            </div>
                            <p className="whitespace-pre-wrap text-slate-700 text-xs leading-relaxed">{effectiveProcedure}</p>
                          </div>
                        )}
                        {effectiveCoaching && (
                          <div>
                            <div className="flex items-center justify-between mb-0.5">
                              <span className="text-slate-600 block text-xs font-semibold">Coachingpunkte</span>
                              {isCustomCoaching && (
                                <span className="text-2xs font-bold text-purple-700 bg-purple-100 px-1.5 py-0.5 rounded-lg">Angepasst</span>
                              )}
                            </div>
                            <p className="whitespace-pre-wrap text-slate-700 text-xs leading-relaxed">{effectiveCoaching}</p>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    const exId = item as string;
    if (typeof exId !== 'string') return null;
    const specificNote = selectedSession?.exerciseNotes?.[exId];
    if (exId.startsWith('text:')) {
      const customText = parseFreetextExercise(exId).title;
      const sketchOrPdf = selectedSession?.exerciseSketches?.[exId];
      return (
        <div className="w-full mx-auto space-y-4">
          {specificNote && (
            <div className="bg-slate-100 p-4 rounded-xl border border-slate-200 shadow-sm animate-in fade-in-50 duration-200">
              <h3 className="font-bold text-slate-800 mb-2 flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-500" /> Notizen für diese Übung
              </h3>
              <p className="text-slate-700 whitespace-pre-wrap text-sm leading-relaxed">{specificNote}</p>
            </div>
          )}
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900">{idx + 1}. {customText}</h2>
            <div className="flex items-center gap-2">
              {selectedSession?.exerciseCategories?.[exId] ? (
                <span className="px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-medium border border-slate-200">
                  {getCategoryLabel(selectedSession.exerciseCategories[exId])}
                </span>
              ) : null}
              <span className="px-3 py-1 bg-blue-100 text-blue-600 rounded-full text-xs font-medium">Freitext-Übung</span>
            </div>
          </div>
          <div className="space-y-4">
            <div className="flex flex-col lg:flex-row gap-8 items-start w-full">
              <div className="w-full">
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100 col-span-2">
                    <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5"><FileText className="w-4 h-4 text-slate-500" /> Übungsbeschreibung (Freitext)</span>
                    <span className="font-medium text-slate-900 text-sm whitespace-pre-wrap leading-relaxed">{customText}</span>
                  </div>
                  {sketchOrPdf && (
                    isPdfDocument(sketchOrPdf) ? (
                      <div className="col-span-2">
                        <PdfViewerEmbed
                          pdfUrl={sketchOrPdf}
                          title={customText ? `PDF: ${customText}` : "Übungs-Dokument"}
                          heightClass="h-[360px] sm:h-[440px]"
                        />
                      </div>
                    ) : (
                      <div className="col-span-2 rounded-xl overflow-hidden border border-slate-200 bg-white p-3 flex justify-center shadow-xs">
                        <img
                          src={sketchOrPdf}
                          alt={customText ? `Anhang: ${customText}` : "Freitext-Anhang"}
                          referrerPolicy="no-referrer"
                          onClick={() => setZoomedAttachment({ src: sketchOrPdf, title: customText || "Freitext-Anhang" })}
                          className="max-h-64 object-contain rounded-lg cursor-zoom-in"
                        />
                      </div>
                    )
                  )}
                  {selectedSession?.exerciseDurations?.[exId] ? (
                    <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5"><Clock className="w-4 h-4 text-slate-500" /> Dauer</span>
                      <span className="font-medium text-slate-900">{selectedSession.exerciseDurations[exId]} Min.</span>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    const ex = exercises.find(e => e.id === exId);
    if (!ex) return <div className="text-center text-slate-600 mt-10">Übung nicht gefunden</div>;
    return (
      <div className="w-full mx-auto space-y-4">
        {specificNote && (
          <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100 shadow-sm">
            <h3 className="font-bold text-emerald-900 mb-2 flex items-center gap-2">
              <FileText className="w-4 h-4" /> Notizen für diese Übung
            </h3>
            <p className="text-emerald-800 whitespace-pre-wrap text-sm leading-relaxed">{specificNote}</p>
          </div>
        )}
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">{idx + 1}. {ex.name}</h2>
          <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-xs font-medium">{ex.phase}</span>
        </div>
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            {/* Left Column: Image */}
            {selectedSession?.exerciseSketches?.[exId] ? (
              <div className="lg:w-1/2 shrink-0 flex justify-center w-full">
                <div className="rounded-xl overflow-hidden border border-blue-200 bg-blue-50/50 p-3 inline-flex flex-col items-center">
                  <span className="text-xs font-bold text-blue-600 mb-1.5 flex items-center gap-1.5">
                    <PenTool size={13} /> Abgewandelte Skizze (für diese Einheit)
                  </span>
                  <img src={selectedSession.exerciseSketches[exId]} alt={ex.name} className="max-w-full max-h-[220px] object-contain rounded-lg" />
                </div>
              </div>
            ) : ex.frames && ex.frames.length > 0 ? (
              <div className="lg:w-1/2 shrink-0 flex gap-2 overflow-x-auto pb-2 snap-x w-full">
                {ex.frames.map((frame, fIdx) => (
                  <div key={fIdx} className="flex-shrink-0 w-full flex justify-center snap-center relative">
                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex relative">
                      <span className="absolute top-1 left-2 text-2xs font-bold text-slate-500">Bild {fIdx + 1}</span>
                      <ExercisePicture of={frame} alt={`${ex.name} - Bild ${fIdx + 1}`} className="max-w-full max-h-[180px] object-contain" referrerPolicy="no-referrer" />
                    </div>
                  </div>
                ))}
              </div>
            ) : hasPicture(ex) ? (
              <div className="lg:w-1/2 shrink-0 flex justify-center w-full">
                <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex">
                  <ExercisePicture of={ex} alt={ex.name} className="max-w-full max-h-[180px] object-contain" referrerPolicy="no-referrer" />
                </div>
              </div>
            ) : null}

            {/* Right Column: Details Grid */}
            <div className={hasPicture(ex) ? "lg:w-1/2 w-full" : "w-full"}>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {ex.goal && (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-xs font-semibold text-slate-600 flex items-center gap-1"><Target className="w-3.5 h-3.5" /> Trainingsziel</span>
                    <span className="font-medium text-slate-900">{ex.goal}</span>
                  </div>
                )}
                {ex.type && (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-xs font-semibold text-slate-600 flex items-center gap-1"><Activity className="w-3.5 h-3.5" /> Trainingstyp</span>
                    <span className="font-medium text-slate-900">{ex.type}</span>
                  </div>
                )}
                {ex.players && (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-xs font-semibold text-slate-600 flex items-center gap-1"><Users className="w-3.5 h-3.5" /> Spieleranzahl</span>
                    <span className="font-medium text-slate-900">{playersText(ex)}</span>
                  </div>
                )}
                {ex.phase && (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-xs font-semibold text-slate-600 flex items-center gap-1"><RefreshCcw className="w-3.5 h-3.5" /> Trainingsphase</span>
                    <span className="font-medium text-slate-900">{ex.phase}</span>
                  </div>
                )}
                {selectedSession?.exerciseDurations?.[exId] ? (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-xs font-semibold text-slate-600 flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Dauer</span>
                    <span className="font-medium text-slate-900">{selectedSession.exerciseDurations[exId]} Min.</span>
                  </div>
                ) : null}
                {ex.principle && (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100 col-span-2">
                    <span className="text-xs font-semibold text-slate-600 flex items-center gap-1"><Lightbulb className="w-3.5 h-3.5" /> Prinzip</span>
                    <span className="font-medium text-slate-900">{ex.principle}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full Width: Text Areas */}
          <div className="space-y-4">
            {(() => {
              const effectiveProcedure = selectedSession?.exerciseProcedure?.[exId] !== undefined
                ? selectedSession.exerciseProcedure[exId]
                : ex.procedure;
              const isCustomProcedure = selectedSession?.exerciseProcedure?.[exId] !== undefined && selectedSession.exerciseProcedure[exId] !== ex.procedure;
              const effectiveCoaching = selectedSession?.exerciseCoaching?.[exId] !== undefined
                ? selectedSession.exerciseCoaching[exId]
                : ex.coaching;
              const isCustomCoaching = selectedSession?.exerciseCoaching?.[exId] !== undefined && selectedSession.exerciseCoaching[exId] !== ex.coaching;

              return (
                <>
                  {effectiveProcedure && (
                    <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                      <div className="flex items-center justify-between mb-1.5">
                        <h3 className="font-bold text-slate-900 flex items-center gap-1.5 text-xs">
                          <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center"><ClipboardList className="w-3 h-3" /></div>
                          Ablauf
                        </h3>
                        {isCustomProcedure && (
                          <span className="text-2xs font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full">
                            Für diese Einheit angepasst
                          </span>
                        )}
                      </div>
                      <p className="text-slate-600 whitespace-pre-wrap text-xs leading-relaxed">{effectiveProcedure}</p>
                    </div>
                  )}
                  {ex.variations && (
                    <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                      <h3 className="font-bold text-slate-900 mb-1.5 flex items-center gap-1.5 text-xs">
                        <div className="w-5 h-5 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">🔄</div>
                        Variationsmöglichkeiten
                      </h3>
                      <p className="text-slate-600 whitespace-pre-wrap text-xs leading-relaxed">{ex.variations}</p>
                    </div>
                  )}
                  {effectiveCoaching && (
                    <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                      <div className="flex items-center justify-between mb-1.5">
                        <h3 className="font-bold text-slate-900 flex items-center gap-1.5 text-xs">
                          <div className="w-5 h-5 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center"><Megaphone className="w-3 h-3" /></div>
                          Coachingpunkte
                        </h3>
                        {isCustomCoaching && (
                          <span className="text-2xs font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full">
                            Für diese Einheit angepasst
                          </span>
                        )}
                      </div>
                      <p className="text-slate-600 whitespace-pre-wrap text-xs leading-relaxed">{effectiveCoaching}</p>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      </div>
    );
  };

  const renderCategoryDurationsBanner = (session: TrainingSession) => {
    const cd = getCategoryDurations(session, exercises);
    const totalCd = (Number(cd.aufwaermen || 0) + Number(cd.athletik || 0) + Number(cd.spielen || 0) + Number(cd.ueben || 0));
    return (
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm mb-6 space-y-3 font-sans max-w-4xl mx-auto">
        <div className="flex justify-between items-center border-b border-slate-100 pb-2.5">
          <h3 className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-emerald-700" /> Geplante Brutto Trainingszeit
          </h3>
          <span className="text-xs font-extrabold bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">
            Gesamt: {totalCd} Min.
          </span>
        </div>
        <CategoryMinutes durations={cd} />
      </div>
    );
  };

  const uniqueTeams = useMemo(() => {
    const canonicalMap = new Map<string, string>();
    const candidates = [
      ...(profile?.team ? [profile.team] : []),
      ...teams.map(t => t.name),
      ...sessions.map(s => s.team)
    ];

    candidates.forEach(name => {
      const clean = (name || '').trim();
      if (clean && !canonicalMap.has(clean.toLowerCase())) {
        canonicalMap.set(clean.toLowerCase(), clean);
      }
    });

    const list = Array.from(canonicalMap.values());
    return list.sort((a, b) => {
      if (profile?.team) {
        if (a === profile.team) return -1;
        if (b === profile.team) return 1;
      }
      return a.localeCompare(b, "de");
    });
  }, [sessions, teams, profile?.team]);

  const teamFilterEl = (
            <div className="relative" ref={teamDropdownRef}>
              <button
                type="button"
                onClick={() => setIsTeamDropdownOpen(!isTeamDropdownOpen)}
                className="flex items-center justify-between gap-2 px-3 py-2 border border-slate-200 rounded-lg text-sm bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-700 w-full sm:w-[180px] md:w-[200px] select-none cursor-pointer h-[38px]"
              >
                <span className="truncate">
                  {filterTeams.length === 0
                    ? "Alle Mannschaften"
                    : filterTeams.length === 1
                    ? filterTeams[0]
                    : `${filterTeams.length} Mannschaften`}
                </span>
                <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform shrink-0 ${isTeamDropdownOpen ? "rotate-180" : ""}`} />
              </button>

              {isTeamDropdownOpen && (
                <div id="team-filter-dropdown" className="absolute left-0 mt-1 z-50 w-64 max-w-[calc(100vw-24px)] bg-white border border-slate-200 rounded-lg shadow-lg py-1.5 max-h-60 overflow-y-auto">
                  <div className="px-3 py-1.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/50">
                    <span className="text-xs font-bold text-slate-500">Mannschaften</span>
                    <button
                      type="button"
                      onClick={() => setFilterTeams([])}
                      className="text-2xs font-bold text-emerald-700 hover:text-emerald-700 transition"
                    >
                      Alle abwählen
                    </button>
                  </div>
                  <div className="px-1 py-1 space-y-0.5">
                    {uniqueTeams.map((teamName) => {
                      const isChecked = filterTeams.includes(teamName);
                      return (
                        <label
                          key={teamName}
                          className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-sm font-medium cursor-pointer select-none transition-colors w-full"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              if (isChecked) {
                                setFilterTeams(filterTeams.filter((t) => t !== teamName));
                              } else {
                                setFilterTeams([...filterTeams, teamName]);
                              }
                            }}
                            className="h-4 w-4 rounded-lg border-slate-300 text-emerald-700 focus:ring-emerald-500 cursor-pointer"
                          />
                          <span className="truncate text-slate-700">{teamName}</span>
                        </label>
                      );
                    })}
                    {uniqueTeams.length === 0 && (
                      <div className="text-center py-4 text-xs text-slate-500 italic">Keine Mannschaften vorhanden</div>
                    )}
                  </div>
                </div>
              )}
            </div>
  );
  const dateFilterEl = (
            <div className="flex items-center gap-2 min-w-0">
              <Input
                type="date"
                className="flex-1 min-w-0 sm:flex-none sm:w-auto"
                value={filterStartDate}
                onChange={(e) => setFilterStartDate(e.target.value)}
                title="Startdatum"
              />
              <span className="text-slate-500">-</span>
              <Input
                type="date"
                className="flex-1 min-w-0 sm:flex-none sm:w-auto"
                value={filterEndDate}
                onChange={(e) => setFilterEndDate(e.target.value)}
                title="Enddatum"
              />
            </div>
  );

  /** Neue Einheit am Handy: Tag und Mannschaft sind schon ausgefüllt */
  const startSessionOn = (iso: string) => {
    const lastTeam = localStorage.getItem("landing_team") || profile?.team || "";
    const known = uniqueTeams.find((t) => t.trim().toLowerCase() === lastTeam.trim().toLowerCase());
    setDate(iso);
    setTeam(filterTeams.length === 1 ? filterTeams[0] : known || "");
    setAgendaDate(iso); // Nach „Abbrechen“ steht der Kalender wieder auf diesem Tag
    setIsCreating(true);
    window.scrollTo(0, 0);
  };

  // Am Handy stehen oben nur Datum, Mannschaft, Lernziel und Übungen, alles andere unter „Mehr Angaben“
  const phaseFields = (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                        <RefreshCcw className="w-3.5 h-3.5 text-emerald-700" /> Spielphase & Unterphasen
                      </Label>
                      <GamePhaseSelect
                        multiple
                        value={gamePhase}
                        onChange={setGamePhase}
                        placeholder="Spielphase wählen..."
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                        <Target className="w-3.5 h-3.5 text-blue-600" /> Prinzipien (4 Spielphasen)
                      </Label>
                      <PrincipleSelect
                        multiple
                        value={principle}
                        onChange={setPrinciple}
                        placeholder="Taktische Prinzipien wählen..."
                      />
                    </div>
                  </div>
  );
  const weeklyGoalField = (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                        Übergeordnetes Ziel der Woche
                      </Label>
                      <span className="hidden md:inline text-2xs text-slate-600">Strategischer Wochenschwerpunkt</span>
                    </div>
                    <Textarea
                      value={weeklyGoal}
                      onChange={e => setWeeklyGoal(e.target.value)}
                      placeholder="Ziel der Woche eingeben oder aus dem Periodisierungsplan synchronisieren..."
                      className="min-h-[50px] text-xs font-medium text-slate-800 leading-relaxed resize-y w-full"
                      rows={2}
                    />
                  </div>
  );
  const moreFields: [string, unknown][] = [
    ["Beginn", startTime], ["Spielphase", gamePhase], ["Prinzipien", principle], ["Wochenziel", weeklyGoal],
    ["Tagesfunktion", dayFunction], ["Methodik", methodology], ["Platz", pitch], ["Spieleranzahl", playerCount],
    ["Trainer-Team", coachTeam], ["Video", videoInput], ["Notizen", notes], ["Athletik", athleticNotes], ["Torwart", goalkeeperNotes],
  ];
  const filledFields = moreFields.filter(([, value]) => String(value || "").trim()).map(([label]) => label);
  const activePickerFilters = [
    exerciseFilterGamePhases.length > 0, exerciseFilterPrinciples.length > 0,
    ...(modalActiveTab === "all" ? [
      exerciseFilterCategory !== "all", exerciseFilterPhase !== "all", exerciseFilterGoal !== "all", exerciseFilterType !== "all",
      exerciseFilterPlayers.players !== null || exerciseFilterPlayers.keepers !== null,
    ] : []),
  ].filter(Boolean).length;
  const openExercisePicker = (open: boolean) => {
    if (open && scoredRecommendedExercises.length === 0) setModalActiveTab("all");
    setIsExerciseModalOpen(open);
  };

  return (
    <div className="unit-editor space-y-4 md:space-y-8">
      <ConfirmDialog
        isOpen={askDiscard}
        onClose={() => setAskDiscard(false)}
        onConfirm={handleCancel}
        title={editId ? "Änderungen verwerfen?" : "Angefangene Einheit verwerfen?"}
        message={editId ? "Die Einheit bleibt so, wie sie zuletzt gespeichert war." : "Deine Eingaben werden nicht gespeichert."}
        confirmLabel="Verwerfen"
        cancelLabel="Weiter bearbeiten"
        variant="danger"
      />
      <ConfirmDialog
        isOpen={!!pendingStart}
        onClose={() => setPendingStart(null)}
        onConfirm={() => {
          if (!pendingStart) return;
          if ("prefill" in pendingStart) applyPrefill(pendingStart.prefill);
          else loadSessionIntoEditor(pendingStart.session);
        }}
        title="Du hast noch eine angefangene Einheit"
        message={`${[team, date && formatDateGerman(date)].filter(Boolean).join(", ") || "Sie"} ist noch nicht gespeichert. Möchtest du dort weitermachen oder sie verwerfen?`}
        confirmLabel={pendingStart && "session" in pendingStart ? "Verwerfen und andere öffnen" : "Verwerfen und neu beginnen"}
        cancelLabel="Weitermachen"
        variant="warning"
      />
      {savedNote && (
        <div role="status" className="fixed z-[60] left-4 right-20 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:left-1/2 md:right-auto md:bottom-6 md:-translate-x-1/2 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-xl print:hidden">
          <Check className="w-4 h-4 shrink-0 text-emerald-400" /> <span className="min-w-0 break-words">{savedNote}</span>
        </div>
      )}
      <Popup
        isOpen={popupConfig.isOpen}
        onClose={() => setPopupConfig(prev => ({ ...prev, isOpen: false }))}
        title={popupConfig.title}
        message={popupConfig.message}
        type={popupConfig.type}
      />

      {isMobile && isCreating ? null : isMobile ? (
        <div className="print:hidden space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Kalender</h1>
            <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
              {([["agenda", "Termine"], ["calendar", "Monat"], ["grid", "Liste"]] as const).map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setViewType(v)}
                  aria-pressed={viewType === v}
                  className={`px-3 h-8 text-xs rounded-md ${viewType === v ? "bg-white text-slate-900 shadow-sm font-semibold" : "text-slate-600"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">{teamFilterEl}</div>
            <button
              type="button"
              onClick={() => setShowMobileDateFilter(v => !v)}
              aria-label="Zeitraum filtern"
              aria-expanded={showMobileDateFilter}
              className={`h-[38px] px-3 rounded-lg border text-xs font-medium flex items-center gap-1.5 shrink-0 ${showMobileDateFilter || filterStartDate || filterEndDate ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-600"}`}
            >
              <SlidersHorizontal className="w-4 h-4" /> Zeitraum
            </button>
          </div>
          {showMobileDateFilter && dateFilterEl}
        </div>
      ) : (
      <PageHeader
        title="Kalender"
        icon={<Calendar />}
        description="Plane deine Trainings und kombiniere Übungen."
        actions={!isCreating ? (
          <>
            <Button onClick={() => setIsCreating(true)} className="bg-emerald-700 hover:bg-emerald-800 text-white gap-2 h-9 rounded-lg">
              <Plus size={16} /> Neue Einheit planen
            </Button>
          </>
        ) : undefined}
      >
        {!isCreating && (
          <div className="flex flex-col sm:flex-row gap-3 sm:flex-wrap items-stretch sm:items-center">
            <div className="flex self-start sm:self-auto bg-slate-100 p-1 rounded-lg border border-slate-200">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setViewType("grid")}
                className={`px-3 py-1.5 text-xs rounded-lg transition-all gap-1 h-8 cursor-pointer ${viewType === "grid" ? "bg-white text-slate-900 shadow-sm font-semibold" : "text-slate-600 hover:text-slate-800"}`}
              >
                <Grid size={14} /> Liste
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setViewType("week")}
                className={`px-3 py-1.5 text-xs rounded-lg transition-all gap-1 h-8 cursor-pointer ${viewType === "week" ? "bg-white text-slate-900 shadow-sm font-semibold" : "text-slate-600 hover:text-slate-800"}`}
              >
                <Calendar size={14} /> Woche
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setViewType("calendar")}
                className={`px-3 py-1.5 text-xs rounded-lg transition-all gap-1 h-8 cursor-pointer ${viewType === "calendar" ? "bg-white text-slate-900 shadow-sm font-semibold" : "text-slate-600 hover:text-slate-800"}`}
              >
                <Calendar size={14} /> Monat
              </Button>
            </div>

            {teamFilterEl}
            {dateFilterEl}
          </div>
        )}
      </PageHeader>
      )}

      {isCreating && !periodizationLink && openedFromPeriodization && (
        <div className="flex items-center justify-between gap-3 mb-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleBackToDramaturgy}
            className="gap-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 hover:text-slate-900 border-slate-300 shadow-2xs rounded-xl cursor-pointer h-9 px-3.5"
            id="btn-back-to-wochendramaturgie-top"
          >
            <ChevronLeft className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>Zurück zur Wochendramaturgie</span>
          </Button>
        </div>
      )}

      {isCreating ? (
        <Card className="border border-slate-200/80 shadow-2xs rounded-xl bg-white overflow-hidden max-md:py-0 max-md:gap-0">
          {/* STICKY TOP ACTION BAR */}
          <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 py-3.5 flex flex-row justify-between items-center gap-3 max-md:py-2">
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-lg font-bold text-slate-900 tracking-tight">
                  {editId ? "Trainingseinheit bearbeiten" : "Neue Trainingseinheit"}
                </CardTitle>
                {periodizationLink && (
                  <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-lg border border-emerald-200/80">
                    KW {(date && getISOWeekNumber(date)) || periodizationLink.calendarWeek || periodizationLink.weekNumber} · {(date && getGermanWeekdayName(date)) || periodizationLink.dayName}
                  </span>
                )}
              </div>
              <CardDescription className="hidden md:block text-xs text-slate-600 mt-0.5">
                {editId ? "Details und Übungen anpassen" : "Neue Einheit planen und mit Übungen belegen"}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 shrink-0 sm:self-center">
              {onNavigateToPeriodization && (periodizationLink || openedFromPeriodization) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleBackToDramaturgy}
                  className="h-8 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer gap-1"
                  id="btn-back-to-dramaturgy-header"
                >
                  <ChevronLeft className="w-3.5 h-3.5 text-emerald-700" />
                  <span className="hidden sm:inline">Wochendramaturgie</span>
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={requestCancel}
                className="hidden md:inline-flex h-8 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer rounded-lg"
              >
                Abbrechen
              </Button>
              <Button
                type="button"
                disabled={isSaving}
                onClick={() => handleSave()}
                size="sm"
                className="hidden md:inline-flex h-8 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white cursor-pointer rounded-lg shadow-xs gap-1.5"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Speichere...
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Einheit speichern
                  </>
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                disabled={isSaving}
                onClick={requestCancel}
                title="Schließen"
                aria-label="Schließen"
                className="h-10 w-10 md:h-8 md:w-8 cursor-pointer ml-1 text-slate-500 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <CardContent className="p-3 sm:p-6 space-y-6">
            {onNavigateToPeriodization && periodizationLink && (
              <div className="bg-emerald-50/60 border border-emerald-200/80 text-emerald-950 p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-medium">
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span>
                    Vorbefüllt aus Periodisierungsplan (<strong className="font-semibold text-emerald-900">KW {(date && getISOWeekNumber(date)) || periodizationLink.calendarWeek || periodizationLink.weekNumber} · {(date && getGermanWeekdayName(date)) || periodizationLink.dayName}</strong>). Nach dem Speichern wird die Einheit automatisch im Plan verknüpft.
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 md:shrink-0">
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    className="h-7 text-xs bg-emerald-700 hover:bg-emerald-800 text-white font-semibold gap-1.5 cursor-pointer rounded-lg shadow-2xs"
                    onClick={handleBackToDramaturgy}
                    id="btn-back-to-dramaturgy-banner"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Zurück zur Wochendramaturgie
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-2xs text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer hover:bg-emerald-100/60 rounded-lg"
                    onClick={() => setPeriodizationLink(null)}
                  >
                    Verknüpfung auflösen
                  </Button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 md:gap-6 items-start">
              {/* LEFT COLUMN: MAIN WORKFLOW (~65%) */}
              <div className="min-w-0 lg:col-span-7 xl:col-span-8 space-y-3 md:space-y-6">
                {/* 1. BASISDATEN & TAKTISCHER SCHWERPUNKT */}
                <div className="bg-white rounded-xl border border-slate-200/70 p-4 sm:p-5 shadow-2xs space-y-4">
                  <div className="hidden md:flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <span className="text-xs font-semibold text-slate-900 flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-emerald-700" /> Basisdaten & Mannschaft
                    </span>
                    <span className="hidden md:inline text-2xs text-slate-600">Stammdaten der Einheit</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 md:gap-4">
                    <div className="min-w-0 space-y-1.5">
                      <Label className="text-xs font-medium text-slate-700">Datum<span className="hidden md:inline"> der Einheit</span> *</Label>
                      <Input
                        type="date"
                        value={date}
                        onChange={e => setDate(e.target.value)}
                        className="h-9 text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium text-slate-700">Mannschaft</Label>
                      <ComboboxInput
                        options={uniqueTeams}
                        value={team}
                        onValueChange={setTeam}
                        placeholder={isMobile ? "z. B. U19" : "z.B. U19 (Mannschaft wählen oder eingeben...)"}
                      />
                    </div>
                  </div>

                  {!isMobile && phaseFields}
                </div>

                {/* 2. ZIELSETZUNGEN (WOCHENZIEL & LERNZIEL) */}
                <div className="bg-white rounded-xl border border-slate-200/70 p-4 sm:p-5 shadow-2xs space-y-4">
                  <div className="hidden md:flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <span className="text-xs font-semibold text-slate-900 flex items-center gap-2">
                      <Target className="w-3.5 h-3.5 text-emerald-700" /> Zielsetzungen & Coaching
                    </span>
                    {(periodizationLink?.calendarWeek || periodizationLink?.weekNumber) && (
                      <span className="text-2xs text-slate-600">
                        Synchronisiert mit KW {(date && getISOWeekNumber(date)) || periodizationLink.calendarWeek || periodizationLink.weekNumber}
                      </span>
                    )}
                  </div>

                  {!isMobile && weeklyGoalField}

                  {/* LERNZIEL DES TRAININGS */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                        Lernziel des Trainings
                      </Label>
                      <span className="hidden md:inline text-2xs text-slate-600">Konkreter Schwerpunkt & Coachingpunkte</span>
                    </div>
                    <Textarea
                      value={learningGoal}
                      onChange={e => setLearningGoal(e.target.value)}
                      placeholder={isMobile ? "z. B. sofortiger Balldruck nach Ballverlust" : "z. B. Die Spieler erzeugen sofortigen Balldruck, indem sie den Ballführenden direkt anlaufen, wenn sie den Ball verlieren..."}
                      className="min-h-[58px] text-xs font-medium text-slate-800 leading-relaxed resize-y w-full"
                      rows={2}
                    />
                    <div className="hidden md:block p-2.5 rounded-lg bg-slate-50/70 border border-slate-200/70 text-2xs text-slate-600 leading-relaxed space-y-1">
                      <div className="font-medium text-slate-700 flex items-center gap-1">
                        
                        <span>Formulierungshilfe:</span>
                        <span className="font-normal text-slate-600">
                          „Die Spieler <strong className="font-semibold text-blue-700">[Handlung]</strong>, indem sie <strong className="font-semibold text-emerald-700">[beobachtbares Verhalten]</strong> in <strong className="font-semibold text-amber-700">[konkreter Spielsituation]</strong> umsetzen.“
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. ÜBUNGSSEQUENZ & ABLAUF */}
                <div className="bg-white rounded-xl border border-slate-200/70 p-4 sm:p-5 shadow-2xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
                    <div>
                      <div className="text-xs font-semibold text-slate-900 flex items-center gap-2">
                        <ClipboardList className="w-3.5 h-3.5 text-emerald-700" /> Übungssequenz
                        <span className="text-2xs font-normal text-slate-600">
                          ({selectedExerciseIds.length} {selectedExerciseIds.length === 1 ? 'Übung' : 'Übungen'})
                        </span>
                      </div>
                      <p className="hidden md:block text-2xs text-slate-600 mt-0.5">
                        Chronologischer Ablauf der Einheit mit Dauern, Kategorien & Coaching
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs gap-1.5 cursor-pointer rounded-lg"
                        onClick={() => setSelectedExerciseIds(prev => [...prev, ["", ""]])}
                      >
                        <Users className="w-3.5 h-3.5" /> Gruppen-Split
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs gap-1.5 text-blue-600 border-blue-200 hover:bg-blue-50 cursor-pointer rounded-lg"
                        onClick={() => {
                          const newId = createNewFreetextId();
                          activeFreetextTargetIdRef.current = newId;
                          setSelectedExerciseIds(prev => [...prev, newId]);
                          setExerciseCategories(prev => ({ ...prev, [newId]: 'ueben' }));
                        }}
                      >
                        <FileText className="w-3.5 h-3.5" /> Freitext
                      </Button>
                      <Dialog open={isExerciseModalOpen} onOpenChange={openExercisePicker}>
                        <DialogTrigger render={<Button type="button" variant="default" size="sm" className="max-md:order-first max-md:w-full max-md:h-11 max-md:text-sm h-8 text-xs gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-medium cursor-pointer rounded-lg shadow-2xs" />}>
                          <Plus className="w-3.5 h-3.5" /> Übung hinzufügen
                        </DialogTrigger>
                    <DialogContent className="sm:max-w-[94vw] md:max-w-[90vw] lg:max-w-[85vw] unit-editor xl:max-w-6xl w-[95vw] h-[92dvh] max-h-[92dvh] flex flex-col overflow-hidden p-0 rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
                      {/* Header */}
                      <div className="px-4 py-3 sm:px-6 sm:py-4 sm:pr-12 border-b border-slate-100 bg-white shrink-0">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <DialogTitle className="pr-10 sm:pr-0 text-base sm:text-lg font-bold tracking-tight text-slate-900 flex items-center gap-2">
                              Übung zur Einheit hinzufügen
                              {splitTarget && (
                                <span className="text-xs font-medium text-slate-600">
                                  · Gruppe {splitTarget.splitIdx + 1}
                                </span>
                              )}
                            </DialogTitle>
                            <p className="hidden sm:block text-xs text-slate-600 mt-0.5">
                              Nutze smarte Empfehlungen passend zu deiner Einheit oder wähle aus deiner gesamten Sammlung.
                            </p>
                          </div>

                          {/* Tabs */}
                          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl border border-slate-200/80 shrink-0 self-start sm:self-auto">
                            <button
                              type="button"
                              onClick={() => setModalActiveTab("recommended")}
                              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                                modalActiveTab === "recommended"
                                  ? "bg-white text-emerald-700 shadow-xs border border-slate-200/60"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                              <span><span className="hidden sm:inline">Smarte </span>Empfehlungen</span>
                              <span className={`text-2xs px-1.5 py-0.2 rounded-full tabular-nums ${modalActiveTab === "recommended" ? "bg-emerald-100 text-emerald-800 font-bold" : "bg-slate-200 text-slate-600"}`}>
                                {scoredRecommendedExercises.length}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setModalActiveTab("all")}
                              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                                modalActiveTab === "all"
                                  ? "bg-white text-slate-900 shadow-xs border border-slate-200/60"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              <span>Alle Übungen</span>
                              <span className={`text-2xs px-1.5 py-0.2 rounded-full tabular-nums ${modalActiveTab === "all" ? "bg-slate-900 text-white font-bold" : "bg-slate-200 text-slate-600"}`}>
                                {filteredExercises.length}
                              </span>
                            </button>
                          </div>
                        </div>

                        {/* Search & Context Controls */}
                        <div className="mt-3 flex flex-col gap-2">
                          <div className="flex gap-2">
                          <div className="relative flex-1 min-w-0">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
                            <Input
                              placeholder="Übungen durchsuchen (Name, Ziel, Trainer, Phase...)..."
                              value={exerciseSearch}
                              onChange={(e) => setExerciseSearch(e.target.value)}
                              className="pl-9 h-9 text-sm bg-slate-50 border-slate-200 rounded-xl"
                            />
                            {exerciseSearch && (
                              <button
                                type="button"
                                onClick={() => setExerciseSearch("")}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-600 p-0.5"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setShowPickerFilters((v) => !v)}
                            aria-expanded={showPickerFilters}
                            className={`sm:hidden h-9 px-3 rounded-xl gap-1.5 text-xs font-medium shrink-0 ${activePickerFilters > 0 || showPickerFilters ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "bg-white text-slate-700 border-slate-200"}`}
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" /> Filter{activePickerFilters > 0 ? ` (${activePickerFilters})` : ""}
                          </Button>
                          </div>

                          {modalActiveTab === "recommended" ? (
                            <div className="flex flex-col gap-2 pt-1">
                              {hasActiveSessionCriteria && (
                                <div className="hidden sm:flex flex-wrap items-center gap-2 text-xs bg-emerald-50/70 border border-emerald-200/80 rounded-xl px-3 py-2">
                                  <span className="font-bold text-emerald-900 flex items-center gap-1 shrink-0">
                                    <Target className="w-3.5 h-3.5 text-emerald-700" />
                                    Fokus dieser Einheit:
                                  </span>
                                  {gamePhase && (
                                    <span className="inline-flex items-center gap-1 bg-white border border-emerald-200 text-emerald-800 px-2 py-0.5 rounded-lg font-medium text-2xs shadow-2xs">
                                      <span className="text-emerald-500 font-bold">Phase:</span> {gamePhase}
                                    </span>
                                  )}
                                  {principle && (
                                    <span className="inline-flex items-center gap-1 bg-white border border-emerald-200 text-emerald-800 px-2 py-0.5 rounded-lg font-medium text-2xs shadow-2xs">
                                      <span className="text-emerald-500 font-bold">Prinzip:</span> {principle}
                                    </span>
                                  )}
                                  {(learningGoal || weeklyGoal) && (
                                    <span className="inline-flex items-center gap-1 bg-white border border-emerald-200 text-emerald-800 px-2 py-0.5 rounded-lg font-medium text-2xs shadow-2xs">
                                      <span className="text-emerald-500 font-bold">Ziel:</span> {learningGoal || weeklyGoal}
                                    </span>
                                  )}
                                  {dayFunction && (
                                    <span className="inline-flex items-center gap-1 bg-white border border-emerald-200 text-emerald-800 px-2 py-0.5 rounded-lg font-medium text-2xs shadow-2xs">
                                      <span className="text-purple-600 font-bold">Tag:</span> {dayFunction}
                                    </span>
                                  )}
                                </div>
                              )}

                               {/* Quick inspiration chips */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                                <div className="flex max-w-full items-center gap-1.5 overflow-x-auto pb-0.5">
                                  <span className="text-2xs font-bold text-slate-600 whitespace-nowrap flex items-center gap-1">
                                    <Flame className="w-3 h-3 text-amber-500" />
                                    Schnell-Filter:
                                  </span>
                                  {[
                                    { id: "offensiv", label: "Offensiv / Aufbau" },
                                    { id: "defensiv", label: "Defensiv / Pressing" },
                                    { id: "umschalt", label: "Umschalten" },
                                    { id: "torschuss", label: "Torschuss & Abschluss" },
                                    { id: "pass", label: "Passspiel & Kombination" },
                                    { id: "spielform", label: "Spielformen" }
                                  ].map(chip => {
                                    const isActive = recommendedQuickFilter === chip.id;
                                    return (
                                      <button
                                        key={chip.id}
                                        type="button"
                                        onClick={() => setRecommendedQuickFilter(isActive ? null : chip.id)}
                                        className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap text-2xs transition-all cursor-pointer ${
                                          isActive
                                            ? "bg-emerald-700 text-white shadow-xs font-bold"
                                            : "bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/60"
                                        }`}
                                      >
                                        {chip.label}
                                      </button>
                                    );
                                  })}
                                  {recommendedQuickFilter && (
                                    <button
                                      type="button"
                                      onClick={() => setRecommendedQuickFilter(null)}
                                      className="text-2xs text-slate-600 hover:text-slate-700 underline ml-1 cursor-pointer whitespace-nowrap"
                                    >
                                      Filter zurücksetzen
                                    </button>
                                  )}
                                </div>

                                <div className={`${showPickerFilters ? "flex" : "hidden"} sm:flex items-center gap-1.5 min-w-[200px] max-w-[320px]`}>
                                  <label className="text-2xs font-semibold text-slate-600 whitespace-nowrap">Spielphase(n):</label>
                                  <GamePhaseSelect
                                    multiple
                                    selectedValues={exerciseFilterGamePhases}
                                    onValuesChange={setExerciseFilterGamePhases}
                                    placeholder="Alle Spielphasen"
                                    variant="compact"
                                    className="border-slate-200 text-xs py-0.5 min-h-[30px]"
                                  />
                                </div>

                                <div className={`${showPickerFilters ? "flex" : "hidden"} sm:flex items-center gap-1.5 min-w-[200px] max-w-[320px]`}>
                                  <label className="text-2xs font-semibold text-slate-600 whitespace-nowrap">Prinzip(ien):</label>
                                  <PrincipleSelect
                                    multiple
                                    selectedValues={exerciseFilterPrinciples}
                                    onValuesChange={setExerciseFilterPrinciples}
                                    placeholder="Alle Prinzipien"
                                    variant="compact"
                                    className="border-slate-200 text-xs py-0.5 min-h-[30px]"
                                  />
                                </div>
                              </div>
                            </div>
                          ) : (
                            /* Filters for All Exercises Tab */
                            <div className="space-y-1.5">
                              <div className={`${showPickerFilters ? "grid" : "hidden"} sm:grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8 items-end gap-2 pt-1`}>
                                <div className="col-span-2 sm:col-span-1">
                                  <GamePhaseSelect
                                    multiple
                                    selectedValues={exerciseFilterGamePhases}
                                    onValuesChange={setExerciseFilterGamePhases}
                                    placeholder="Alle Spielphasen"
                                    variant="compact"
                                    className="border-slate-200 text-xs py-1 min-h-[34px]"
                                  />
                                </div>
                                <select
                                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                  value={exerciseFilterCategory}
                                  onChange={(e) => setExerciseFilterCategory(e.target.value)}
                                >
                                  <option value="all">Alle Kategorien</option>
                                  {uniqueCategories.map(cat => (
                                    <option key={cat} value={cat}>{cat}</option>
                                  ))}
                                </select>
                                <select
                                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                  value={exerciseFilterPhase}
                                  onChange={(e) => setExerciseFilterPhase(e.target.value)}
                                >
                                  <option value="all">Alle Phasen</option>
                                  {uniquePhases.map(phase => (
                                    <option key={phase} value={phase}>{phase}</option>
                                  ))}
                                </select>
                                <select
                                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                  value={exerciseFilterGoal}
                                  onChange={(e) => setExerciseFilterGoal(e.target.value)}
                                >
                                  <option value="all">Alle Ziele</option>
                                  {uniqueGoals.map(goal => (
                                    <option key={goal} value={goal}>{goal}</option>
                                  ))}
                                </select>
                                <select
                                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                  value={exerciseFilterType}
                                  onChange={(e) => setExerciseFilterType(e.target.value)}
                                >
                                  <option value="all">Alle Typen</option>
                                  {uniqueTypes.map(type => (
                                    <option key={type} value={type}>{type}</option>
                                  ))}
                                </select>
                                <PlayerCountFilter className="col-span-2" value={exerciseFilterPlayers} onChange={setExerciseFilterPlayers} />
                                <div className="col-span-2 sm:col-span-1">
                                  <PrincipleSelect
                                    multiple
                                    selectedValues={exerciseFilterPrinciples}
                                    onValuesChange={setExerciseFilterPrinciples}
                                    placeholder="Alle Prinzipien"
                                    variant="compact"
                                    className="border-slate-200 text-xs py-1 min-h-[34px]"
                                  />
                                </div>
                              </div>

                              {(exerciseFilterGamePhases.length > 0 || exerciseFilterCategory !== "all" || exerciseFilterPhase !== "all" || exerciseFilterGoal !== "all" || exerciseFilterType !== "all" || exerciseFilterPlayers.players !== null || exerciseFilterPlayers.keepers !== null || exerciseFilterPrinciples.length > 0) && (
                                <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                                  {exerciseFilterGamePhases.length > 0 && exerciseFilterGamePhases.map((phaseItem) => {
                                    const info = resolvePhaseInfo(phaseItem);
                                    const label = info?.subPhase || phaseItem.replace(/^.*:\s*/, "");
                                    const badgeClass = info?.config?.color?.badgePill || "bg-emerald-100 text-emerald-800 border-emerald-200";
                                    return (
                                      <span
                                        key={phaseItem}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg font-semibold border ${badgeClass}`}
                                      >
                                        
                                        {info?.config ? `${info.config.shortLabel}: ` : ""}{label}
                                        <button
                                          type="button"
                                          onClick={() => setExerciseFilterGamePhases((prev) => prev.filter((item) => item !== phaseItem))}
                                          className="hover:opacity-75 p-0.5 cursor-pointer"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      </span>
                                    );
                                  })}
                                  {exerciseFilterPrinciples.length > 0 && exerciseFilterPrinciples.map((p) => {
                                    const grp = getPrincipleGroup(p);
                                    return (
                                      <span
                                        key={p}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg font-semibold border ${
                                          grp ? grp.badgeColor : "bg-blue-100 text-blue-800 border-blue-200"
                                        }`}
                                      >
                                        
                                        {grp ? `${grp.shortPhase}: ` : ""}{p}
                                        <button
                                          type="button"
                                          onClick={() => setExerciseFilterPrinciples((prev) => prev.filter((item) => item !== p))}
                                          className="hover:opacity-75 p-0.5 cursor-pointer"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      </span>
                                    );
                                  })}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setExerciseFilterGamePhases([]);
                                      setExerciseFilterCategory("all");
                                      setExerciseFilterPhase("all");
                                      setExerciseFilterGoal("all");
                                      setExerciseFilterType("all");
                                      setExerciseFilterPlayers(ANY_PLAYERS);
                                      setExerciseFilterPrinciples([]);
                                      setExerciseSearch("");
                                    }}
                                    className="text-xs text-slate-600 hover:text-slate-800 underline ml-auto cursor-pointer"
                                  >
                                    Alle Filter zurücksetzen
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Exercises Grid */}
                      <ScrollArea className="flex-1 p-4 sm:p-5 overflow-y-auto bg-slate-50/50">
                        {modalActiveTab === "recommended" ? (
                          scoredRecommendedExercises.length === 0 ? (
                            <div className="flex flex-col items-center justify-center p-8 bg-white border border-slate-200 rounded-2xl text-center max-w-md mx-auto my-6">
                              <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mb-3">
                                <Sparkles className="w-6 h-6 text-amber-500" />
                              </div>
                              <h4 className="font-bold text-slate-800 text-base mb-1">Keine direkten Treffer gefunden</h4>
                              <p className="text-xs text-slate-600 mb-4">
                                Wähle oben einen der Schnell-Filter aus (z.B. Offensiv, Defensiv, Torschuss) oder wechsle zu "Alle Übungen".
                              </p>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setModalActiveTab("all")}
                                className="rounded-xl font-semibold cursor-pointer"
                              >
                                Alle {filteredExercises.length} Übungen durchsuchen
                              </Button>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 pb-4">
                              {scoredRecommendedExercises.map(({ exercise: ex, reasons }) => {
                                const isSelected = splitTarget
                                  ? false
                                  : isExerciseSelected(ex.id);

                                return (
                                  <div
                                    key={ex.id}
                                    className={`group relative border rounded-2xl p-3.5 transition-all flex flex-col justify-between gap-3 bg-white ${
                                      isSelected
                                        ? 'border-emerald-500 bg-emerald-50/40 shadow-xs ring-1 ring-emerald-500/20'
                                        : 'border-slate-200 hover:border-emerald-300 hover:shadow-xs'
                                    }`}
                                  >
                                    <div className="flex gap-3 items-start">
                                      <div
                                        className="relative w-20 h-20 sm:w-22 sm:h-22 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center cursor-pointer group/thumb shadow-2xs"
                                        onClick={() => setPreviewExerciseForDialog(ex)}
                                        title="Klicken für Vorschau"
                                      >
                                        <ExercisePicture
                                          of={ex}
                                          lazy
                                          alt={ex.name}
                                          className="max-w-full max-h-full object-contain p-1 transition-transform group-hover/thumb:scale-105"
                                        />
                                        <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center text-white">
                                          <Eye className="w-5 h-5 drop-shadow" />
                                        </div>
                                      </div>

                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-start justify-between gap-1.5">
                                          <div className="min-w-0">
                                            <h4 className="font-bold text-sm text-slate-900 leading-snug line-clamp-1 group-hover:text-emerald-700 transition-colors">
                                              {ex.name}
                                            </h4>
                                            <p className="text-2xs text-slate-600 line-clamp-1 mt-0.5">
                                              {Array.isArray(ex.goal) ? ex.goal.join(", ") : ex.goal}
                                            </p>
                                          </div>
                                          {ex.isHidden && (
                                            <span className="text-xs bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-lg font-bold shrink-0">
                                              Versteckt
                                            </span>
                                          )}
                                        </div>

                                        {reasons && reasons.length > 0 && (
                                          <div className="flex flex-wrap gap-1 mt-2">
                                            {reasons.slice(0, 2).map((r, i) => (
                                              <span
                                                key={i}
                                                className={`text-2xs font-bold px-1.5 py-0.5 rounded-lg border flex items-center gap-1 ${r.color}`}
                                              >
                                                <Sparkles className="w-2.5 h-2.5 shrink-0 text-amber-600" />
                                                <span className="truncate max-w-[130px]">{r.text}</span>
                                              </span>
                                            ))}
                                          </div>
                                        )}

                                        <div className="flex flex-wrap items-center gap-1.5 mt-2 text-2xs text-slate-600">
                                          {ex.gamePhase ? (
                                            <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded-lg font-medium truncate max-w-[120px]">
                                              {ex.gamePhase}
                                            </span>
                                          ) : ex.phase ? (
                                            <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded-lg font-medium">
                                              {ex.phase}
                                            </span>
                                          ) : null}
                                          {ex.type && (
                                            <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-lg">
                                              {ex.type}
                                            </span>
                                          )}
                                          <span className="text-slate-500">• {getTrainerName(ex)}</span>
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 mt-1">
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setPreviewExerciseForDialog(ex);
                                        }}
                                        className="h-7 px-2 text-2xs font-semibold text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg flex items-center gap-1.5 cursor-pointer"
                                        title="Übungsvorschau öffnen"
                                      >
                                        <Eye className="w-3.5 h-3.5 text-emerald-700" />
                                        <span>Vorschau</span>
                                      </Button>

                                      <Button
                                        type="button"
                                        size="sm"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleToggleExercise(ex);
                                        }}
                                        className={`h-7 px-3 text-2xs font-bold rounded-lg transition-all shadow-2xs cursor-pointer ${
                                          isSelected
                                            ? "bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300"
                                            : "bg-emerald-700 hover:bg-emerald-800 text-white"
                                        }`}
                                      >
                                        {isSelected ? (
                                          <>
                                            <Check className="w-3 h-3 mr-1 text-amber-700" />
                                            Entfernen
                                          </>
                                        ) : (
                                          <>
                                            <Plus className="w-3 h-3 mr-1" />
                                            {splitTarget ? "In Gruppe einsetzen" : "Hinzufügen"}
                                          </>
                                        )}
                                      </Button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )
                        ) : (
                          /* All Exercises Grid */
                          filteredExercises.length === 0 ? (
                            <div className="flex flex-col items-center justify-center p-8 bg-white border border-slate-200 rounded-2xl text-center max-w-md mx-auto my-6">
                              <h4 className="font-bold text-slate-800 text-base mb-1">Keine Übungen gefunden</h4>
                              <p className="text-xs text-slate-600 mb-2">
                                Bitte passe deine Such- oder Filterkriterien an.
                              </p>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 pb-4">
                              {filteredExercises.map(ex => {
                                const isSelected = splitTarget
                                  ? false
                                  : isExerciseSelected(ex.id);

                                return (
                                  <div
                                    key={ex.id}
                                    className={`group relative border rounded-2xl p-3.5 transition-all flex flex-col justify-between gap-3 bg-white ${
                                      isSelected
                                        ? 'border-emerald-500 bg-emerald-50/40 shadow-xs ring-1 ring-emerald-500/20'
                                        : 'border-slate-200 hover:border-emerald-300 hover:shadow-xs'
                                    }`}
                                  >
                                    <div className="flex gap-3 items-start">
                                      <div
                                        className="relative w-20 h-20 sm:w-22 sm:h-22 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center cursor-pointer group/thumb shadow-2xs"
                                        onClick={() => setPreviewExerciseForDialog(ex)}
                                        title="Klicken für Vorschau"
                                      >
                                        <ExercisePicture
                                          of={ex}
                                          lazy
                                          alt={ex.name}
                                          className="max-w-full max-h-full object-contain p-1 transition-transform group-hover/thumb:scale-105"
                                        />
                                        <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center text-white">
                                          <Eye className="w-5 h-5 drop-shadow" />
                                        </div>
                                      </div>

                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-start justify-between gap-1.5">
                                          <div className="min-w-0">
                                            <h4 className="font-bold text-sm text-slate-900 leading-snug line-clamp-1 group-hover:text-emerald-700 transition-colors">
                                              {ex.name}
                                            </h4>
                                            <p className="text-2xs text-slate-600 line-clamp-1 mt-0.5">
                                              {Array.isArray(ex.goal) ? ex.goal.join(", ") : ex.goal}
                                            </p>
                                          </div>
                                          {ex.isHidden && (
                                            <span className="text-xs bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded-lg font-bold shrink-0">
                                              Versteckt
                                            </span>
                                          )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5 mt-2 text-2xs text-slate-600">
                                          {ex.gamePhase ? (
                                            <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded-lg font-medium truncate max-w-[120px]">
                                              {ex.gamePhase}
                                            </span>
                                          ) : ex.phase ? (
                                            <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded-lg font-medium">
                                              {ex.phase}
                                            </span>
                                          ) : null}
                                          {ex.type && (
                                            <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-lg">
                                              {ex.type}
                                            </span>
                                          )}
                                          <span className="text-slate-500">• {getTrainerName(ex)}</span>
                                          <NeedsKeepers count={matchPlayers(ex, exerciseFilterPlayers)?.needsKeepers} />
                                        </div>
                                      </div>
                                    </div>

                                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 mt-1">
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setPreviewExerciseForDialog(ex);
                                        }}
                                        className="h-7 px-2 text-2xs font-semibold text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg flex items-center gap-1.5 cursor-pointer"
                                        title="Übungsvorschau öffnen"
                                      >
                                        <Eye className="w-3.5 h-3.5 text-emerald-700" />
                                        <span>Vorschau</span>
                                      </Button>

                                      <Button
                                        type="button"
                                        size="sm"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleToggleExercise(ex);
                                        }}
                                        className={`h-7 px-3 text-2xs font-bold rounded-lg transition-all shadow-2xs cursor-pointer ${
                                          isSelected
                                            ? "bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300"
                                            : "bg-emerald-700 hover:bg-emerald-800 text-white"
                                        }`}
                                      >
                                        {isSelected ? (
                                          <>
                                            <Check className="w-3 h-3 mr-1 text-amber-700" />
                                            Entfernen
                                          </>
                                        ) : (
                                          <>
                                            <Plus className="w-3 h-3 mr-1" />
                                            {splitTarget ? "In Gruppe einsetzen" : "Hinzufügen"}
                                          </>
                                        )}
                                      </Button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )
                        )}
                      </ScrollArea>

                      {/* Footer */}
                      <DialogFooter className="mx-0 mb-0 px-4 sm:px-6 py-2.5 sm:py-3.5 border-t border-slate-100 bg-slate-50/70 shrink-0 flex sm:justify-between items-center gap-2">
                        <div className="text-xs text-slate-600 hidden sm:block tabular-nums">
                          {selectedExerciseIds.length} Übung{selectedExerciseIds.length === 1 ? "" : "en"} in dieser Einheit ausgewählt
                        </div>
                        <Button onClick={() => setIsExerciseModalOpen(false)} className="w-full sm:w-auto rounded-xl h-10 sm:h-9 px-4 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer">
                          Fertig
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>

                  <ExercisePreviewDialog
                    exercise={previewExerciseForDialog}
                    isOpen={!!previewExerciseForDialog}
                    onClose={() => setPreviewExerciseForDialog(null)}
                    isSelected={previewExerciseForDialog ? isExerciseSelected(previewExerciseForDialog.id) : false}
                    onToggleSelect={handleToggleExercise}
                  />
                </div>
              </div>

              {selectedExerciseIds.length === 0 ? (
                <div className="text-center p-8 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50 text-slate-600">
                  Noch keine Übungen hinzugefügt.
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedExerciseIds.map((item, index) => {
                    if (Array.isArray(item)) {
                      return (
                        <div
                          key={`split-${index}`}
                          className={`flex flex-col p-3 border rounded-lg bg-slate-50 shadow-sm transition-colors ${draggedIndex === index ? 'opacity-50 border-emerald-500' : 'border-slate-200'}`}
                          draggable
                          onDragStart={(e) => handleDragStart(e, index)}
                          onDragOver={(e) => handleDragOver(e, index)}
                          onDrop={(e) => handleDrop(e, index)}
                        >
                          <div className="flex items-center justify-between mb-3 cursor-move">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-sm font-bold text-emerald-700 shrink-0">
                                {index + 1}
                              </div>
                              <div className="font-semibold text-sm text-slate-700 flex items-center gap-2">
                                <Users className="w-4 h-4" /> Gruppen-Split
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <div className="flex items-center bg-white rounded-lg p-0.5 border border-slate-200 shadow-2xs">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-slate-600 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
                                  disabled={index === 0}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveExercise(index, 'up');
                                  }}
                                  title="Nach oben verschieben"
                                  aria-label="Nach oben verschieben"
                                >
                                  <ChevronUp className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-slate-600 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
                                  disabled={index === selectedExerciseIds.length - 1}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveExercise(index, 'down');
                                  }}
                                  title="Nach unten verschieben"
                                  aria-label="Nach unten verschieben"
                                >
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                              <HoldToDeleteButton
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-slate-500 hover:text-rose-500 cursor-pointer"
                                onHoldComplete={() => setSelectedExerciseIds(prev => prev.filter((_, i) => i !== index))}
                                title="Entfernen"
                              >
                                <X className="w-4 h-4" />
                              </HoldToDeleteButton>
                            </div>
                          </div>
                          <div className="flex flex-col md:flex-row gap-3 pl-11">
                            {item.map((splitId, splitIdx) => {
                              if (typeof splitId === 'string' && splitId.startsWith('text:')) {
                                const { title: customText } = parseFreetextExercise(splitId);
                                const currentSketchOrPdf = exerciseSketches[splitId];
                                const attachmentKind = getFreetextAttachmentKind(currentSketchOrPdf, exerciseCanvasStates[splitId]);
                                return (
                                  <div
                                    key={splitIdx}
                                    tabIndex={0}
                                    onClick={() => { activeFreetextTargetIdRef.current = splitId; }}
                                    onFocusCapture={() => { activeFreetextTargetIdRef.current = splitId; }}
                                    onPaste={(e) => handlePasteIntoFreetext(e, splitId)}
                                    className="flex-1 border border-blue-200 bg-blue-50/30 rounded-lg p-2 flex flex-col gap-2 focus:outline-none focus-within:ring-1 focus-within:ring-blue-300"
                                  >
                                    <div className="text-xs font-semibold text-blue-500">Gruppe {splitIdx + 1} (Freitext)</div>
                                    <div className="flex items-start gap-2">
                                      <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                                        <FileText className="w-4 h-4 text-blue-500" />
                                      </div>
                                      <div className="flex-1">
                                        <Input
                                          value={customText}
                                          onChange={(e) => {
                                            const oldId = splitId;
                                            const newId = updateFreetextTitle(splitId, e.target.value);
                                            if (newId === oldId) return;
                                            if (activeFreetextTargetIdRef.current === oldId) {
                                              activeFreetextTargetIdRef.current = newId;
                                            }
                                            setSelectedExerciseIds(prev => {
                                              const newIds = [...prev];
                                              const split = [...(newIds[index] as string[])];
                                              split[splitIdx] = newId;
                                              newIds[index] = split;
                                              return newIds;
                                            });

                                            // Migrate notes & durations
                                            if (exerciseNotes[oldId]) {
                                              setExerciseNotes(prev => {
                                                const updated = { ...prev };
                                                updated[newId] = updated[oldId];
                                                delete updated[oldId];
                                                return updated;
                                              });
                                            }
                                            if (exerciseDurations[oldId]) {
                                              setExerciseDurations(prev => {
                                                const updated = { ...prev };
                                                updated[newId] = updated[oldId];
                                                delete updated[oldId];
                                                return updated;
                                              });
                                            }
                                            if (exerciseCategories[oldId]) {
                                              setExerciseCategories(prev => {
                                                const updated = { ...prev };
                                                updated[newId] = updated[oldId];
                                                delete updated[oldId];
                                                return updated;
                                              });
                                            }
                                            if (exerciseSketches[oldId]) {
                                              setExerciseSketches(prev => {
                                                const updated = { ...prev };
                                                updated[newId] = updated[oldId];
                                                delete updated[oldId];
                                                return updated;
                                              });
                                            }
                                            if (exerciseCanvasStates[oldId]) {
                                              setExerciseCanvasStates(prev => {
                                                const updated = { ...prev };
                                                updated[newId] = updated[oldId];
                                                delete updated[oldId];
                                                return updated;
                                              });
                                            }
                                          }}
                                          className="h-7 text-xs bg-white border-blue-100"
                                          placeholder="Freitext Übung beschreiben..."
                                        />
                                      </div>
                                      <HoldToDeleteButton aria-label="Aus Gruppe entfernen" variant="ghost" size="icon" className="h-6 w-6 text-slate-500 hover:text-rose-500" onHoldComplete={() => {
                                        setSelectedExerciseIds(prev => {
                                          const newIds = [...prev];
                                          const split = [...(newIds[index] as string[])];
                                          split[splitIdx] = "";
                                          newIds[index] = split;
                                          return newIds;
                                        });
                                      }}>
                                        <X className="w-3 h-3" />
                                      </HoldToDeleteButton>
                                    </div>
                                    <div className="flex flex-col gap-1 mt-1">
                                      <Input
                                        placeholder="Notizen zum Freitext..."
                                        value={exerciseNotes[splitId] || ""}
                                        onChange={(e) => setExerciseNotes(prev => ({ ...prev, [splitId]: e.target.value }))}
                                        className="h-6 text-2xs bg-white border-blue-100"
                                      />
                                      <div className="flex gap-1">
                                        <Input
                                          type="number"
                                          min="1"
                                          placeholder="Dauer (Min.)"
                                          value={exerciseDurations[splitId] || ""}
                                          onChange={(e) => setExerciseDurations(prev => ({ ...prev, [splitId]: e.target.value ? Number(e.target.value) : 0 }))}
                                          className="h-6 text-2xs bg-white border-blue-100 w-1/2"
                                        />
                                        <select
                                          value={exerciseCategories[splitId] || "ueben"}
                                          onChange={(e) => {
                                            setExerciseCategories(prev => ({ ...prev, [splitId]: e.target.value }));
                                          }}
                                          className="h-6 text-2xs bg-white border border-blue-100 rounded-lg px-1 text-slate-700 w-1/2 focus:outline-none focus:ring-1 focus:ring-blue-400 font-medium"
                                        >
                                          <option value="aufwaermen">Aufwärmen</option>
                                          <option value="athletik">Athletik</option>
                                          <option value="spielen">Spielen</option>
                                          <option value="ueben">Üben</option>
                                        </select>
                                      </div>
                                      {currentSketchOrPdf ? (
                                        attachmentKind === "pdf" ? (
                                          <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-1.5 flex items-center justify-between mt-1">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                              <FileText className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                              <span className="text-2xs font-bold text-rose-800 truncate">PDF angehängt</span>
                                            </div>
                                            <div className="flex gap-1 ml-1 shrink-0">
                                              <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => triggerPdfUpload(splitId)}
                                                className="h-5 text-2xs px-1 text-rose-700 hover:bg-rose-100"
                                                title="PDF oder Bild austauschen"
                                              >
                                                <FileUp size={10} className="mr-0.5" /> Ersetzen
                                              </Button>
                                              <HoldToDeleteButton
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onHoldComplete={() => {
                                                  setExerciseSketches(prev => { const u = { ...prev }; delete u[splitId]; return u; });
                                                  setExerciseCanvasStates(prev => { const u = { ...prev }; delete u[splitId]; return u; });
                                                }}
                                                className="h-5 text-2xs px-1 text-rose-600 hover:bg-rose-50"
                                                title="Entfernen"
                                              >
                                                <X size={10} />
                                              </HoldToDeleteButton>
                                            </div>
                                          </div>
                                        ) : attachmentKind === "sketch" ? (
                                          <div className="relative group rounded-lg border border-blue-200 bg-white p-1 flex items-center justify-between mt-1">
                                            <img
                                              src={currentSketchOrPdf}
                                              alt="Skizze"
                                              className="max-h-14 w-auto object-contain mx-auto cursor-pointer"
                                              onClick={() => setActiveSketchTarget({ id: splitId, title: customText ? `Skizze: ${customText}` : `Skizze Gruppe ${splitIdx + 1}` })}
                                            />
                                            <div className="flex gap-1 ml-1 shrink-0">
                                              <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => setActiveSketchTarget({ id: splitId, title: customText ? `Skizze: ${customText}` : `Skizze Gruppe ${splitIdx + 1}` })}
                                                className="h-5 text-2xs px-1 text-blue-600 hover:bg-blue-50"
                                              >
                                                <PenTool size={10} className="mr-0.5" /> Bearbeiten
                                              </Button>
                                              <HoldToDeleteButton
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onHoldComplete={() => {
                                                  setExerciseSketches(prev => { const u = { ...prev }; delete u[splitId]; return u; });
                                                  setExerciseCanvasStates(prev => { const u = { ...prev }; delete u[splitId]; return u; });
                                                }}
                                                className="h-5 text-2xs px-1 text-rose-600 hover:bg-rose-50"
                                              >
                                                <X size={10} />
                                              </HoldToDeleteButton>
                                            </div>
                                          </div>
                                        ) : (
                                          <div className="rounded-lg border border-slate-200 bg-white p-1.5 flex items-center justify-between gap-1.5 mt-1">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                              <img
                                                src={currentSketchOrPdf}
                                                alt={customText ? `Anhang: ${customText}` : `Anhang Gruppe ${splitIdx + 1}`}
                                                referrerPolicy="no-referrer"
                                                className="h-11 w-14 object-contain rounded-lg border border-slate-100 bg-slate-50 cursor-zoom-in shrink-0"
                                                onClick={() => setZoomedAttachment({ src: currentSketchOrPdf, title: customText || `Gruppe ${splitIdx + 1}` })}
                                              />
                                              <span className="text-2xs font-medium text-slate-600 truncate">Bild angehängt</span>
                                            </div>
                                            <div className="flex items-center gap-0.5 shrink-0">
                                              {isSuperuser && (
                                                <Button
                                                  type="button"
                                                  variant="ghost"
                                                  size="sm"
                                                  onClick={() => {
                                                    setInitialAiImportImage(currentSketchOrPdf);
                                                    setActiveSketchTarget({ id: splitId, title: customText ? `Skizze: ${customText}` : `Skizze Gruppe ${splitIdx + 1}` });
                                                  }}
                                                  className="h-5 text-2xs px-1.5 text-emerald-700 hover:bg-emerald-50 gap-0.5 font-semibold"
                                                  title="Bild per KI in bearbeitbare CoachCanvas-Grafik übersetzen"
                                                >
                                                  <Sparkles size={10} /> In CoachCanvas
                                                </Button>
                                              )}
                                              <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => setZoomedAttachment({ src: currentSketchOrPdf, title: customText || `Gruppe ${splitIdx + 1}` })}
                                                className="h-5 text-2xs px-1 text-slate-600 hover:bg-slate-100"
                                                title="Bild vergrößern"
                                              >
                                                <ZoomIn size={10} />
                                              </Button>
                                              <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => triggerPdfUpload(splitId)}
                                                className="h-5 text-2xs px-1 text-blue-600 hover:bg-blue-50"
                                                title="Bild oder PDF ersetzen"
                                              >
                                                <FileUp size={10} />
                                              </Button>
                                              <HoldToDeleteButton
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onHoldComplete={() => {
                                                  setExerciseSketches(prev => { const u = { ...prev }; delete u[splitId]; return u; });
                                                  setExerciseCanvasStates(prev => { const u = { ...prev }; delete u[splitId]; return u; });
                                                }}
                                                className="h-5 text-2xs px-1 text-rose-600 hover:bg-rose-50"
                                                title="Entfernen"
                                              >
                                                <X size={10} />
                                              </HoldToDeleteButton>
                                            </div>
                                          </div>
                                        )
                                      ) : (
                                        <div className="grid grid-cols-3 gap-1 mt-1">
                                          <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setActiveSketchTarget({ id: splitId, title: customText ? `Skizze: ${customText}` : `Skizze Gruppe ${splitIdx + 1}` })}
                                            className="h-6 text-2xs border-dashed border-blue-200 text-blue-600 hover:bg-blue-50 bg-white/80 gap-1 px-1 whitespace-nowrap"
                                          >
                                            <PenTool size={10} /> Skizze
                                          </Button>
                                          <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => triggerPdfUpload(splitId)}
                                            className="h-6 text-2xs border-dashed border-slate-300 text-slate-700 hover:bg-slate-50 bg-white/80 gap-1 px-1 whitespace-nowrap"
                                            title="PDF, JPG, PNG oder WebP hochladen"
                                          >
                                            <Paperclip size={10} /> PDF/Bild
                                          </Button>
                                          <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => void handleClipboardButtonPaste(splitId)}
                                            className="h-6 text-2xs border-dashed border-slate-300 text-slate-700 hover:bg-slate-50 bg-white/80 gap-1 px-1 whitespace-nowrap"
                                            title="Screenshot aus Zwischenablage einfügen (Strg+V)"
                                          >
                                            <Clipboard size={10} /> Strg+V
                                          </Button>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                );
                              }
                              const ex = exercises.find(e => e.id === splitId);
                              return (
                                <div key={splitIdx} className="flex-1 border border-slate-200 bg-white rounded-lg p-2 flex flex-col gap-2">
                                  <div className="text-xs font-medium text-slate-600">Gruppe {splitIdx + 1}</div>
                                  {ex ? (
                                    <div className="flex items-start gap-2">
                                      <div className="w-10 h-10 rounded-lg bg-slate-50 border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                                        <ExercisePicture of={ex} lazy alt={ex.name} className="max-w-full max-h-full object-contain" />
                                      </div>
                                      <div className="flex-1">
                                        <h4 className="font-semibold text-xs text-slate-900 line-clamp-1">{ex.name}</h4>
                                        <p className="text-2xs text-slate-600 line-clamp-1">{ex.goal}</p>
                                      </div>
                                      <HoldToDeleteButton aria-label="Aus Gruppe entfernen" variant="ghost" size="icon" className="h-6 w-6 text-slate-500 hover:text-rose-500" onHoldComplete={() => {
                                        setSelectedExerciseIds(prev => {
                                          const newIds = [...prev];
                                          const split = [...(newIds[index] as string[])];
                                          split[splitIdx] = "";
                                          newIds[index] = split;
                                          return newIds;
                                        });
                                      }}>
                                        <X className="w-3 h-3" />
                                      </HoldToDeleteButton>
                                    </div>
                                  ) : (
                                    <div className="flex flex-col gap-1.5 w-full">
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="w-full h-8 text-xs border-dashed"
                                        onClick={() => {
                                          setSplitTarget({ index, splitIdx });
                                          openExercisePicker(true);
                                        }}
                                      >
                                        <Plus className="w-2.5 h-2.5 mr-1" /> Übung wählen
                                      </Button>

                                      <div className="relative flex items-center">
                                        <div className="absolute inset-0 flex items-center">
                                          <span className="w-full border-t border-slate-200" />
                                        </div>
                                        <span className="relative flex-shrink-0 mx-auto px-2 text-xs font-bold text-slate-500 bg-white">Oder</span>
                                      </div>

                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="w-full h-8 text-xs border-dashed text-blue-600 border-blue-200 hover:bg-blue-50/50"
                                        onClick={() => {
                                          const newId = createNewFreetextId();
                                          activeFreetextTargetIdRef.current = newId;
                                          setSelectedExerciseIds(prev => {
                                            const newIds = [...prev];
                                            const split = [...(newIds[index] as string[])];
                                            split[splitIdx] = newId;
                                            newIds[index] = split;
                                            return newIds;
                                          });
                                          setExerciseCategories(prev => ({ ...prev, [newId]: 'ueben' }));
                                        }}
                                      >
                                        <FileText className="w-2.5 h-2.5 mr-1 text-blue-500" /> Freitext hinzufügen
                                      </Button>
                                    </div>
                                  )}
                                  {ex && (
                                    <div className="flex flex-col gap-1 mt-1">
                                      <Input
                                        placeholder="Notizen..."
                                        value={exerciseNotes[ex.id] || ""}
                                        onChange={(e) => setExerciseNotes(prev => ({ ...prev, [ex.id]: e.target.value }))}
                                        className="h-7 text-xs bg-slate-50"
                                      />
                                      <Input
                                        type="number"
                                        min="1"
                                        placeholder="Dauer (Min.)"
                                        value={exerciseDurations[ex.id] || ""}
                                        onChange={(e) => setExerciseDurations(prev => ({ ...prev, [ex.id]: e.target.value ? Number(e.target.value) : 0 }))}
                                        className="h-7 text-xs bg-slate-50"
                                      />
                                      {exerciseSketches[ex.id] ? (
                                        <div className="relative group rounded-lg border border-blue-200 bg-blue-50/50 p-1 flex items-center justify-between mt-1">
                                          <img 
                                            src={exerciseSketches[ex.id]} 
                                            alt="Abgewandelte Skizze" 
                                            className="max-h-12 w-auto object-contain mx-auto cursor-pointer" 
                                            onClick={() => {
                                              const defaultState = ex.canvasState || ex.frames?.[0]?.canvasState;
                                              if (defaultState && !exerciseCanvasStates[ex.id]) {
                                                setExerciseCanvasStates(prev => ({ ...prev, [ex.id]: defaultState }));
                                              }
                                              setActiveSketchTarget({ id: ex.id, title: `Skizze abwandeln: ${ex.name}` });
                                            }} 
                                          />
                                          <div className="flex gap-1 ml-1 shrink-0">
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="sm"
                                              onClick={() => {
                                                const defaultState = ex.canvasState || ex.frames?.[0]?.canvasState;
                                                if (defaultState && !exerciseCanvasStates[ex.id]) {
                                                  setExerciseCanvasStates(prev => ({ ...prev, [ex.id]: defaultState }));
                                                }
                                                setActiveSketchTarget({ id: ex.id, title: `Skizze abwandeln: ${ex.name}` });
                                              }}
                                              className="h-5 text-2xs px-1 text-blue-600 hover:bg-blue-50"
                                            >
                                              <PenTool size={10} className="mr-0.5" /> Bearbeiten
                                            </Button>
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="sm"
                                              onClick={() => {
                                                setExerciseSketches(prev => { const u = { ...prev }; delete u[ex.id]; return u; });
                                                setExerciseCanvasStates(prev => { const u = { ...prev }; delete u[ex.id]; return u; });
                                              }}
                                              className="h-5 text-2xs px-1 text-rose-600 hover:bg-rose-50"
                                              title="Original-Skizze wiederherstellen"
                                            >
                                              <X size={10} />
                                            </Button>
                                          </div>
                                        </div>
                                      ) : (
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          onClick={() => {
                                            const defaultState = ex.canvasState || ex.frames?.[0]?.canvasState;
                                            if (defaultState && !exerciseCanvasStates[ex.id]) {
                                              setExerciseCanvasStates(prev => ({ ...prev, [ex.id]: defaultState }));
                                            }
                                            setActiveSketchTarget({ id: ex.id, title: `Skizze abwandeln: ${ex.name}` });
                                          }}
                                          className="h-6 text-2xs w-full mt-1 border-dashed border-blue-200 text-blue-600 hover:bg-blue-50 bg-white/80 gap-1"
                                        >
                                          <PenTool size={11} /> Skizze abwandeln
                                        </Button>
                                      )}
                                      {ex.frames && ex.frames.length > 1 && (
                                        <div className="mt-1">
                                          <div className="text-2xs font-bold text-slate-600 mb-0.5 block">Anzuzeigendes Bild in geteilter Ansicht:</div>
                                          <div className="flex flex-wrap gap-0.5 bg-slate-100 p-0.5 rounded-lg">
                                            <button
                                              type="button"
                                              onClick={() => setExerciseSelectedFrames(prev => ({ ...prev, [ex.id]: 'all' }))}
                                              className={`text-2xs font-extrabold px-1.5 py-0.5 rounded-lg transition-all cursor-pointer ${
                                                (exerciseSelectedFrames[ex.id] === undefined || exerciseSelectedFrames[ex.id] === 'all')
                                                  ? 'bg-white text-slate-800 shadow-sm'
                                                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/30'
                                              }`}
                                            >
                                              Alle Bilder
                                            </button>
                                            {ex.frames.map((_, fIdx) => (
                                              <button
                                                key={fIdx}
                                                type="button"
                                                onClick={() => setExerciseSelectedFrames(prev => ({ ...prev, [ex.id]: fIdx }))}
                                                className={`text-2xs font-extrabold px-1.5 py-0.5 rounded-lg transition-all cursor-pointer ${
                                                  exerciseSelectedFrames[ex.id] === fIdx
                                                    ? 'bg-emerald-700 text-white shadow-sm'
                                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/30'
                                                }`}
                                              >
                                                Bild {fIdx + 1}
                                              </button>
                                            ))}
                                          </div>
                                        </div>
                                      )}

                                      {/* Split exercise Ablauf & Coachingpunkte anpassen */}
                                      {(() => {
                                        const isCustomProcedure = exerciseProcedure[ex.id] !== undefined && exerciseProcedure[ex.id] !== ex.procedure;
                                        const isCustomCoaching = exerciseCoaching[ex.id] !== undefined && exerciseCoaching[ex.id] !== ex.coaching;
                                        const hasCustomFields = isCustomProcedure || isCustomCoaching;
                                        const isExpanded = !!expandedExerciseCustomization[ex.id];

                                        return (
                                          <div className="mt-1.5">
                                            <div className={`border rounded-lg p-1.5 transition-all ${
                                              hasCustomFields ? 'bg-purple-50/50 border-purple-200' : 'bg-slate-50 border-slate-200'
                                            }`}>
                                              <div className="flex items-center justify-between gap-1">
                                                <span className="text-2xs font-bold text-slate-700 flex items-center gap-1">
                                                  <ClipboardList className="w-3 h-3 text-emerald-700" /> Ablauf & Coaching
                                                  {hasCustomFields && (
                                                    <span className="text-2xs font-bold bg-purple-100 text-purple-700 px-1 py-0.2 rounded-lg">Angepasst</span>
                                                  )}
                                                </span>
                                                <Button
                                                  type="button"
                                                  variant="ghost"
                                                  size="sm"
                                                  onClick={() => setExpandedExerciseCustomization(prev => ({ ...prev, [ex.id]: !prev[ex.id] }))}
                                                  className="h-5 text-2xs px-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                                                >
                                                  {isExpanded ? "Zuklappen" : "Anpassen"}
                                                  <ChevronDown className={`w-2.5 h-2.5 ml-0.5 ${isExpanded ? 'rotate-180' : ''}`} />
                                                </Button>
                                              </div>

                                              {isExpanded && (
                                                <div className="mt-1.5 pt-1.5 border-t border-slate-200 space-y-1.5">
                                                  <p className="text-2xs text-slate-600">Gilt nur für diese Einheit.</p>
                                                  <div>
                                                    <span className="text-2xs font-bold text-slate-600 block mb-0.5">Ablauf:</span>
                                                    <Textarea
                                                      rows={2}
                                                      value={exerciseProcedure[ex.id] !== undefined ? exerciseProcedure[ex.id] : (ex.procedure || "")}
                                                      onChange={(e) => setExerciseProcedure(prev => ({ ...prev, [ex.id]: e.target.value }))}
                                                      placeholder="Ablauf..."
                                                      className="text-2xs bg-white h-14"
                                                    />
                                                  </div>
                                                  <div>
                                                    <span className="text-2xs font-bold text-slate-600 block mb-0.5">Coachingpunkte:</span>
                                                    <Textarea
                                                      rows={2}
                                                      value={exerciseCoaching[ex.id] !== undefined ? exerciseCoaching[ex.id] : (ex.coaching || "")}
                                                      onChange={(e) => setExerciseCoaching(prev => ({ ...prev, [ex.id]: e.target.value }))}
                                                      placeholder="Coaching..."
                                                      className="text-2xs bg-white h-14"
                                                    />
                                                  </div>
                                                  {hasCustomFields && (
                                                    <Button
                                                      type="button"
                                                      variant="ghost"
                                                      size="sm"
                                                      onClick={() => {
                                                        setExerciseProcedure(prev => { const n = { ...prev }; delete n[ex.id]; return n; });
                                                        setExerciseCoaching(prev => { const n = { ...prev }; delete n[ex.id]; return n; });
                                                      }}
                                                      className="h-5 text-2xs px-1 text-rose-600 hover:bg-rose-50 w-full"
                                                    >
                                                      Auf Original zurücksetzen
                                                    </Button>
                                                  )}
                                                </div>
                                              )}
                                            </div>
                                          </div>
                                        );
                                      })()}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    }

                    const id = item as string;
                    if (id && id.startsWith('text:')) {
                      const { title: customText } = parseFreetextExercise(id);
                      const currentSketchOrPdf = exerciseSketches[id];
                      const attachmentKind = getFreetextAttachmentKind(currentSketchOrPdf, exerciseCanvasStates[id]);
                      return (
                        <div
                          key={`custom-${index}`}
                          tabIndex={0}
                          onClick={() => { activeFreetextTargetIdRef.current = id; }}
                          onFocusCapture={() => { activeFreetextTargetIdRef.current = id; }}
                          onPaste={(e) => handlePasteIntoFreetext(e, id)}
                          className={`flex flex-col p-3 border rounded-lg bg-blue-50 shadow-sm transition-colors focus:outline-none focus-within:ring-1 focus-within:ring-blue-400 ${draggedIndex === index ? 'opacity-50 border-blue-500' : 'border-blue-200 hover:border-blue-300'}`}
                          draggable
                          onDragStart={(e) => handleDragStart(e, index)}
                          onDragOver={(e) => handleDragOver(e, index)}
                          onDrop={(e) => handleDrop(e, index)}
                        >
                          <div className="flex items-center justify-between cursor-move">
                            <div className="flex items-center gap-4 flex-1">
                              <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-sm font-bold text-blue-500 shrink-0">
                                {index + 1}
                              </div>
                              <div className="w-12 h-12 rounded-lg bg-white border border-blue-100 flex items-center justify-center shrink-0">
                                <FileText className="w-6 h-6 text-blue-400" />
                              </div>
                              <div className="flex-1">
                                <Label className="text-xs text-blue-600 font-bold mb-1 block">Freitext Übung</Label>
                                <Input
                                  value={customText}
                                  onChange={(e) => {
                                    const oldId = id;
                                    const newId = updateFreetextTitle(id, e.target.value);
                                    if (newId === oldId) return;
                                    if (activeFreetextTargetIdRef.current === oldId) {
                                      activeFreetextTargetIdRef.current = newId;
                                    }
                                    setSelectedExerciseIds(prev => {
                                      const newIds = [...prev];
                                      newIds[index] = newId;
                                      return newIds;
                                    });

                                    // Migrate notes & durations
                                    if (exerciseNotes[oldId]) {
                                      setExerciseNotes(prev => {
                                        const updated = { ...prev };
                                        updated[newId] = updated[oldId];
                                        delete updated[oldId];
                                        return updated;
                                      });
                                    }
                                    if (exerciseDurations[oldId]) {
                                      setExerciseDurations(prev => {
                                        const updated = { ...prev };
                                        updated[newId] = updated[oldId];
                                        delete updated[oldId];
                                        return updated;
                                      });
                                    }
                                    if (exerciseCategories[oldId]) {
                                      setExerciseCategories(prev => {
                                        const updated = { ...prev };
                                        updated[newId] = updated[oldId];
                                        delete updated[oldId];
                                        return updated;
                                      });
                                    }
                                    if (exerciseSketches[oldId]) {
                                      setExerciseSketches(prev => {
                                        const updated = { ...prev };
                                        updated[newId] = updated[oldId];
                                        delete updated[oldId];
                                        return updated;
                                      });
                                    }
                                    if (exerciseCanvasStates[oldId]) {
                                      setExerciseCanvasStates(prev => {
                                        const updated = { ...prev };
                                        updated[newId] = updated[oldId];
                                        delete updated[oldId];
                                        return updated;
                                      });
                                    }
                                  }}
                                  className="h-9 font-semibold text-slate-900 bg-white border-blue-100"
                                  placeholder="Freitext Übung beschreiben..."
                                />
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <div className="flex items-center bg-white rounded-lg p-0.5 border border-slate-200 shadow-2xs">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-slate-600 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
                                  disabled={index === 0}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveExercise(index, 'up');
                                  }}
                                  title="Nach oben verschieben"
                                  aria-label="Nach oben verschieben"
                                >
                                  <ChevronUp className="w-3.5 h-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-slate-600 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
                                  disabled={index === selectedExerciseIds.length - 1}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveExercise(index, 'down');
                                  }}
                                  title="Nach unten verschieben"
                                  aria-label="Nach unten verschieben"
                                >
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </Button>
                              </div>
                              <HoldToDeleteButton
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-slate-500 hover:text-rose-500 cursor-pointer"
                                onHoldComplete={() => setSelectedExerciseIds(prev => prev.filter((_, i) => i !== index))}
                                title="Entfernen"
                              >
                                <X className="w-4 h-4" />
                              </HoldToDeleteButton>
                            </div>
                          </div>
                          <div className="mt-3 pl-12 flex flex-col sm:flex-row gap-2">
                             <Input
                              placeholder="Zusätzliche Notizen zum Freitext..."
                              value={exerciseNotes[id] || ""}
                              onChange={(e) => setExerciseNotes(prev => ({ ...prev, [id]: e.target.value }))}
                              className="h-8 text-sm bg-white/50 flex-1 border-blue-100"
                            />
                            <div className="flex gap-2 shrink-0 flex-wrap items-center">
                              <div className="w-24 sm:w-28">
                                <Input
                                  type="number"
                                  min="1"
                                  placeholder="Dauer (Min.)"
                                  value={exerciseDurations[id] || ""}
                                  onChange={(e) => setExerciseDurations(prev => ({ ...prev, [id]: e.target.value ? Number(e.target.value) : 0 }))}
                                  className="h-8 text-sm bg-white/50 border-blue-100"
                                />
                              </div>
                              <select
                                value={exerciseCategories[id] || "ueben"}
                                onChange={(e) => {
                                  setExerciseCategories(prev => ({ ...prev, [id]: e.target.value }));
                                }}
                                className="h-8 text-xs bg-white/50 border border-blue-100 rounded-lg px-2 text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-400"
                              >
                                <option value="aufwaermen">Aufwärmen</option>
                                <option value="athletik">Athletik</option>
                                <option value="spielen">Spielen</option>
                                <option value="ueben">Üben</option>
                              </select>
                              <div className="flex items-center gap-1 flex-wrap">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setActiveSketchTarget({ id, title: customText ? `Skizze: ${customText}` : "Skizze für Freitext" })}
                                  className="h-8 text-xs border-dashed border-blue-200 text-blue-600 hover:bg-blue-100/50 bg-white gap-1 whitespace-nowrap"
                                >
                                  <PenTool size={13} />
                                  {attachmentKind === "sketch" ? "Skizze bearbeiten" : "Skizze zeichnen"}
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => triggerPdfUpload(id)}
                                  className="h-8 text-xs border-dashed border-slate-300 text-slate-700 hover:bg-slate-50 bg-white gap-1 whitespace-nowrap"
                                  title="PDF, JPG, PNG oder WebP hochladen"
                                >
                                  <Paperclip size={13} />
                                  {attachmentKind === "pdf" || attachmentKind === "image" ? "PDF / Bild ersetzen" : "PDF / Bild"}
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => void handleClipboardButtonPaste(id)}
                                  className="h-8 text-xs border-dashed border-slate-300 text-slate-700 hover:bg-slate-50 bg-white gap-1 whitespace-nowrap"
                                  title="Screenshot aus Zwischenablage einfügen (Strg+V)"
                                >
                                  <Clipboard size={13} />
                                  Screenshot (Strg+V)
                                </Button>
                              </div>
                            </div>
                          </div>
                          {!currentSketchOrPdf && (
                            <p className="mt-1.5 pl-12 text-2xs text-slate-600">
                              Unterstützt PDF, JPG, PNG und WebP – Screenshots lassen sich in diesem Feld auch direkt mit <span className="font-medium text-slate-700">Strg+V</span> / <span className="font-medium text-slate-700">Cmd+V</span> einfügen.
                            </p>
                          )}
                          {currentSketchOrPdf && (
                            attachmentKind === "pdf" ? (
                              <div className="mt-2 pl-12 flex flex-col gap-2">
                                <div className="flex items-center justify-between bg-white border border-rose-200 rounded-xl p-3 shadow-2xs">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                                      <FileText className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0">
                                      <span className="text-sm font-bold text-slate-900 block truncate">
                                        {customText ? `PDF-Dokument: ${customText}` : "Angehängtes PDF-Dokument"}
                                      </span>
                                      <span className="text-xs text-slate-600">
                                        Wird in der Detailansicht im interaktiven Viewer dargestellt
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0 ml-2">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => triggerPdfUpload(id)}
                                      className="h-7 text-xs text-rose-700 hover:bg-rose-50 border-rose-200"
                                    >
                                      <FileUp size={12} className="mr-1" /> Ersetzen
                                    </Button>
                                    <HoldToDeleteButton
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onHoldComplete={() => {
                                        setExerciseSketches(prev => { const u = { ...prev }; delete u[id]; return u; });
                                        setExerciseCanvasStates(prev => { const u = { ...prev }; delete u[id]; return u; });
                                      }}
                                      className="h-7 text-xs text-rose-600 hover:bg-rose-50"
                                    >
                                      <X size={12} /> Entfernen
                                    </HoldToDeleteButton>
                                  </div>
                                </div>
                              </div>
                            ) : attachmentKind === "sketch" ? (
                              <div className="mt-2 pl-12 flex items-center justify-between bg-white border border-blue-100 rounded-lg p-2">
                                <div className="flex items-center gap-3">
                                  <img
                                    src={currentSketchOrPdf}
                                    alt="Skizze"
                                    className="max-h-20 max-w-[200px] object-contain rounded-lg border border-slate-100 cursor-pointer"
                                    onClick={() => setActiveSketchTarget({ id, title: customText ? `Skizze: ${customText}` : "Skizze für Freitext" })}
                                  />
                                  <span className="text-xs text-slate-600 italic">Skizze ist an diese Freitext-Übung angehängt</span>
                                </div>
                                <div className="flex gap-1">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setActiveSketchTarget({ id, title: customText ? `Skizze: ${customText}` : "Skizze für Freitext" })}
                                    className="h-7 text-xs text-blue-600 hover:bg-blue-50"
                                  >
                                    <PenTool size={12} className="mr-1" /> Bearbeiten
                                  </Button>
                                  <HoldToDeleteButton
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onHoldComplete={() => {
                                      setExerciseSketches(prev => { const u = { ...prev }; delete u[id]; return u; });
                                      setExerciseCanvasStates(prev => { const u = { ...prev }; delete u[id]; return u; });
                                    }}
                                    className="h-7 text-xs text-rose-600 hover:bg-rose-50"
                                  >
                                    <X size={12} /> Entfernen
                                  </HoldToDeleteButton>
                                </div>
                              </div>
                            ) : (
                              <div className="mt-2 pl-12 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200/80 rounded-xl p-2.5 shadow-2xs">
                                <div className="flex items-center gap-3 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => setZoomedAttachment({ src: currentSketchOrPdf, title: customText || "Freitext-Bild" })}
                                    className="relative group rounded-lg overflow-hidden border border-slate-200 bg-slate-50 shrink-0 cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-blue-400"
                                    title="Bild vergrößern"
                                  >
                                    <img
                                      src={currentSketchOrPdf}
                                      alt={customText ? `Anhang: ${customText}` : "Freitext-Bild"}
                                      referrerPolicy="no-referrer"
                                      className="h-20 w-28 object-contain"
                                    />
                                    <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/20 transition-colors flex items-center justify-center">
                                      <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
                                    </span>
                                  </button>
                                  <div className="min-w-0">
                                    <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                                      <ImageIcon className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                      Bild / Screenshot angehängt
                                    </span>
                                    <span className="text-2xs text-slate-600 block mt-0.5">
                                      Klicke auf das Vorschaubild für die Großansicht. Wird auch im Export &amp; Teilen-Link angezeigt.
                                    </span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                                  {isSuperuser && (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => {
                                        setInitialAiImportImage(currentSketchOrPdf);
                                        setActiveSketchTarget({ id, title: customText ? `Skizze: ${customText}` : "Skizze für Freitext" });
                                      }}
                                      className="h-7 text-xs text-emerald-700 hover:bg-emerald-50 border-emerald-200 bg-emerald-50/50 gap-1 font-semibold"
                                      title="Bild per KI in bearbeitbare CoachCanvas-Grafik übersetzen"
                                    >
                                      <Sparkles size={12} /> In CoachCanvas
                                    </Button>
                                  )}
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setZoomedAttachment({ src: currentSketchOrPdf, title: customText || "Freitext-Bild" })}
                                    className="h-7 text-xs text-slate-700 hover:bg-slate-50 border-slate-200 gap-1"
                                  >
                                    <ZoomIn size={12} /> Zoom
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => triggerPdfUpload(id)}
                                    className="h-7 text-xs text-blue-700 hover:bg-blue-50 border-blue-200 gap-1"
                                  >
                                    <FileUp size={12} /> Ersetzen
                                  </Button>
                                  <HoldToDeleteButton
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onHoldComplete={() => {
                                      setExerciseSketches(prev => { const u = { ...prev }; delete u[id]; return u; });
                                      setExerciseCanvasStates(prev => { const u = { ...prev }; delete u[id]; return u; });
                                    }}
                                    className="h-7 text-xs text-rose-600 hover:bg-rose-50 gap-1"
                                  >
                                    <X size={12} /> Entfernen
                                  </HoldToDeleteButton>
                                </div>
                              </div>
                            )
                          )}
                        </div>
                      );
                    }

                    const ex = exercises.find(e => e.id === id);
                    if (!ex) return null;
                    return (
                      <div
                        key={`${id}-${index}`}
                        className={`flex flex-col p-3 border rounded-lg bg-white shadow-sm transition-colors ${draggedIndex === index ? 'opacity-50 border-emerald-500' : 'border-slate-200 hover:border-emerald-200'}`}
                        draggable
                        onDragStart={(e) => handleDragStart(e, index)}
                        onDragOver={(e) => handleDragOver(e, index)}
                        onDrop={(e) => handleDrop(e, index)}
                      >
                        <div className="flex items-center justify-between cursor-move">
                          <div className="flex items-center gap-4">
                            <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-sm font-bold text-slate-600 shrink-0">
                              {index + 1}
                            </div>
                            <div className="w-12 h-12 rounded-lg bg-slate-50 border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                              <ExercisePicture of={ex} lazy alt={ex.name} className="max-w-full max-h-full object-contain" />
                            </div>
                            <div>
                              <h4 className="font-semibold text-sm text-slate-900">{ex.name}</h4>
                              <p className="text-xs text-slate-600">{ex.phase} • {ex.goal}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <div className="flex items-center bg-white rounded-lg p-0.5 border border-slate-200 shadow-2xs">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-slate-600 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
                                disabled={index === 0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveExercise(index, 'up');
                                }}
                                title="Nach oben verschieben"
                                aria-label="Nach oben verschieben"
                              >
                                <ChevronUp className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-slate-600 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
                                disabled={index === selectedExerciseIds.length - 1}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveExercise(index, 'down');
                                }}
                                title="Nach unten verschieben"
                                aria-label="Nach unten verschieben"
                              >
                                <ChevronDown className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                            <HoldToDeleteButton
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-slate-500 hover:text-rose-500 cursor-pointer"
                              onHoldComplete={() => setSelectedExerciseIds(prev => prev.filter((_, i) => i !== index))}
                              title="Entfernen"
                            >
                              <X className="w-4 h-4" />
                            </HoldToDeleteButton>
                          </div>
                        </div>
                        <div className="mt-3 pl-12 flex gap-2">
                          <Input
                            placeholder="Notizen für diese Übung (z.B. Anpassungen, Spieleranzahl...)"
                            value={exerciseNotes[id] || ""}
                            onChange={(e) => setExerciseNotes(prev => ({ ...prev, [id]: e.target.value }))}
                            className="h-8 text-sm bg-slate-50 flex-1"
                          />
                          <div className="w-32 shrink-0">
                            <Input
                              type="number"
                              min="1"
                              placeholder="Dauer (Min.)"
                              value={exerciseDurations[id] || ""}
                              onChange={(e) => setExerciseDurations(prev => ({ ...prev, [id]: e.target.value ? Number(e.target.value) : 0 }))}
                              className="h-8 text-sm bg-slate-50"
                            />
                          </div>
                        </div>
                        <div className="mt-2 pl-12 flex items-center justify-between gap-2">
                          {exerciseSketches[id] ? (
                            <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-lg p-2 flex-1">
                              <img
                                src={exerciseSketches[id]}
                                alt="Abgewandelte Skizze"
                                className="max-h-16 max-w-[160px] object-contain rounded-lg border border-slate-200 bg-white cursor-pointer"
                                onClick={() => {
                                  const defaultState = ex.canvasState || ex.frames?.[0]?.canvasState;
                                  if (defaultState && !exerciseCanvasStates[id]) {
                                    setExerciseCanvasStates(prev => ({ ...prev, [id]: defaultState }));
                                  }
                                  setActiveSketchTarget({ id, title: `Skizze abwandeln: ${ex.name}` });
                                }}
                              />
                              <div className="flex flex-col gap-1 flex-1">
                                <span className="text-xs font-bold text-blue-700 flex items-center gap-1">
                                  <PenTool size={12} /> Abgewandelte Skizze aktiv
                                </span>
                                <span className="text-2xs text-slate-600">Gilt nur für diese Trainingseinheit.</span>
                                <div className="flex gap-2 mt-0.5">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      const defaultState = ex.canvasState || ex.frames?.[0]?.canvasState;
                                      if (defaultState && !exerciseCanvasStates[id]) {
                                        setExerciseCanvasStates(prev => ({ ...prev, [id]: defaultState }));
                                      }
                                      setActiveSketchTarget({ id, title: `Skizze abwandeln: ${ex.name}` });
                                    }}
                                    className="h-6 text-2xs px-2 text-blue-600 hover:bg-blue-100/50"
                                  >
                                    Bearbeiten
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setExerciseSketches(prev => { const u = { ...prev }; delete u[id]; return u; });
                                      setExerciseCanvasStates(prev => { const u = { ...prev }; delete u[id]; return u; });
                                    }}
                                    className="h-6 text-2xs px-2 text-rose-600 hover:bg-rose-50"
                                  >
                                    <X size={11} className="mr-0.5" /> Original wiederherstellen
                                  </Button>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const defaultState = ex.canvasState || ex.frames?.[0]?.canvasState;
                                if (defaultState && !exerciseCanvasStates[id]) {
                                  setExerciseCanvasStates(prev => ({ ...prev, [id]: defaultState }));
                                }
                                setActiveSketchTarget({ id, title: `Skizze abwandeln: ${ex.name}` });
                              }}
                              className="h-7 text-xs border-dashed border-blue-300 text-blue-600 hover:bg-blue-50 bg-white gap-1.5"
                            >
                              <PenTool size={13} />
                              Skizze abwandeln / anpassen
                            </Button>
                          )}
                        </div>
                        {ex.frames && ex.frames.length > 1 && (
                          <div className="mt-2 pl-12 flex flex-col gap-1">
                            <div className="text-xs font-bold text-slate-600">Anzuzeigendes Bild in geteilter Ansicht:</div>
                            <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-xl w-fit">
                              <button
                                type="button"
                                onClick={() => setExerciseSelectedFrames(prev => ({ ...prev, [id]: 'all' }))}
                                className={`text-2xs font-extrabold px-3 py-1 rounded-lg transition-all cursor-pointer ${
                                  (exerciseSelectedFrames[id] === undefined || exerciseSelectedFrames[id] === 'all')
                                    ? 'bg-white text-slate-800 shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                                }`}
                              >
                                Alle Bilder
                              </button>
                              {ex.frames.map((_, fIdx) => (
                                <button
                                  key={fIdx}
                                  type="button"
                                  onClick={() => setExerciseSelectedFrames(prev => ({ ...prev, [id]: fIdx }))}
                                  className={`text-2xs font-extrabold px-3 py-1 rounded-lg transition-all cursor-pointer ${
                                    exerciseSelectedFrames[id] === fIdx
                                      ? 'bg-emerald-700 text-white shadow-sm'
                                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                                  }`}
                                >
                                  Bild {fIdx + 1}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Ablauf & Coachingpunkte für diese Einheit anpassen */}
                        {(() => {
                          const isCustomProcedure = exerciseProcedure[id] !== undefined && exerciseProcedure[id] !== ex.procedure;
                          const isCustomCoaching = exerciseCoaching[id] !== undefined && exerciseCoaching[id] !== ex.coaching;
                          const hasCustomFields = isCustomProcedure || isCustomCoaching;
                          const isExpanded = !!expandedExerciseCustomization[id];

                          return (
                            <div className="mt-3 pl-12">
                              <div className={`border rounded-xl transition-all ${
                                hasCustomFields 
                                  ? 'bg-purple-50/40 border-purple-200 shadow-xs' 
                                  : 'bg-slate-50/60 border-slate-200/90 hover:border-slate-300'
                              }`}>
                                <div className="p-2.5 flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                                      <ClipboardList className="w-3.5 h-3.5 text-emerald-700" /> Ablauf & Coachingpunkte
                                    </span>
                                    {hasCustomFields ? (
                                      <span className="text-2xs bg-purple-100 text-purple-700 font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-purple-600 animate-pulse"></span>
                                        Für diese Einheit angepasst
                                      </span>
                                    ) : (
                                      <span className="text-2xs text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-full font-medium">
                                        Original aus Sammlung
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center gap-1.5 ml-auto">
                                    {hasCustomFields && (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                          setExerciseProcedure(prev => {
                                            const next = { ...prev };
                                            delete next[id];
                                            return next;
                                          });
                                          setExerciseCoaching(prev => {
                                            const next = { ...prev };
                                            delete next[id];
                                            return next;
                                          });
                                        }}
                                        className="h-6 text-2xs px-2 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                        title="Auf Original der Übungssammlung zurücksetzen"
                                      >
                                        <X className="w-3 h-3 mr-0.5" /> Auf Original zurücksetzen
                                      </Button>
                                    )}
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => setExpandedExerciseCustomization(prev => ({ ...prev, [id]: !prev[id] }))}
                                      className={`h-6 text-2xs px-2.5 rounded-lg border gap-1 cursor-pointer font-medium ${
                                        hasCustomFields 
                                          ? 'bg-purple-600 text-white hover:bg-purple-700 border-purple-600' 
                                          : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-200'
                                      }`}
                                    >
                                      <Edit className="w-3 h-3" />
                                      {isExpanded ? "Zuklappen" : (hasCustomFields ? "Bearbeiten" : "Anpassen")}
                                      <ChevronDown className={`w-3 h-3 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                                    </Button>
                                  </div>
                                </div>

                                {isExpanded && (
                                  <div className="px-3 pb-3 pt-1 border-t border-slate-200/60 space-y-3 animate-in fade-in-50 duration-200">
                                    <div className="text-2xs text-slate-600 bg-white p-2 rounded-lg border border-slate-200 flex items-start gap-1.5">
                                      <span className="text-emerald-700 shrink-0 font-bold">ℹ️</span>
                                      <span>Änderungen an Ablauf und Coachingpunkten gelten <strong>nur für diese Trainingseinheit</strong> und verändern <strong>nicht</strong> die Original-Übung in der Übungssammlung.</span>
                                    </div>

                                    {/* Ablauf Field */}
                                    <div className="space-y-1">
                                      <div className="flex items-center justify-between">
                                        <Label className="text-2xs font-bold text-slate-700 flex items-center gap-1">
                                          <ClipboardList className="w-3 h-3 text-emerald-700" /> Ablauf der Übung (für diese Einheit):
                                        </Label>
                                        {isCustomProcedure && (
                                          <span className="text-2xs text-purple-600 font-bold">● Angepasst für Einheit</span>
                                        )}
                                      </div>
                                      <Textarea
                                        rows={3}
                                        value={exerciseProcedure[id] !== undefined ? exerciseProcedure[id] : (ex.procedure || "")}
                                        onChange={(e) => setExerciseProcedure(prev => ({ ...prev, [id]: e.target.value }))}
                                        placeholder="Ablauf der Übung für diese Einheit anpassen..."
                                        className="text-xs bg-white border-slate-200 focus:border-emerald-500 rounded-lg resize-y"
                                      />
                                    </div>

                                    {/* Coachingpunkte Field */}
                                    <div className="space-y-1">
                                      <div className="flex items-center justify-between">
                                        <Label className="text-2xs font-bold text-slate-700 flex items-center gap-1">
                                          <Megaphone className="w-3 h-3 text-purple-600" /> Coachingpunkte (für diese Einheit):
                                        </Label>
                                        {isCustomCoaching && (
                                          <span className="text-2xs text-purple-600 font-bold">● Angepasst für Einheit</span>
                                        )}
                                      </div>
                                      <Textarea
                                        rows={3}
                                        value={exerciseCoaching[id] !== undefined ? exerciseCoaching[id] : (ex.coaching || "")}
                                        onChange={(e) => setExerciseCoaching(prev => ({ ...prev, [id]: e.target.value }))}
                                        placeholder="Coachingpunkte für diese Einheit anpassen..."
                                        className="text-xs bg-white border-slate-200 focus:border-purple-500 rounded-lg resize-y"
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
              </div>

              {/* RIGHT COLUMN: PARAMETERS, TIME BUDGET & NOTES (~35%) */}
              {isMobile && (
                <button
                  type="button"
                  onClick={() => setShowMoreFields((v) => !v)}
                  aria-expanded={showMoreFields}
                  aria-controls="unit-more-fields"
                  className="w-full min-h-14 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left cursor-pointer"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900">Mehr Angaben</span>
                    <span className="block text-xs text-slate-600">
                      {filledFields.length ? `Ausgefüllt: ${filledFields.join(", ")}` : "Beginn, Zeiten, Spielphase, Belastung, Notizen"}
                    </span>
                  </span>
                  <ChevronDown className={`w-5 h-5 shrink-0 text-slate-500 transition-transform ${showMoreFields ? "rotate-180" : ""}`} />
                </button>
              )}
              {(!isMobile || showMoreFields) && (
              <div id="unit-more-fields" className="lg:col-span-5 xl:col-span-4 space-y-5 lg:sticky lg:top-16">
                {isMobile && (
                  <div className="bg-white rounded-xl border border-slate-200/70 p-4 shadow-2xs space-y-4">
                    {phaseFields}
                    {weeklyGoalField}
                  </div>
                )}
                {/* 1. GEPLANTE BRUTTO TRAININGSZEIT */}
                <div className="bg-white rounded-xl border border-slate-200/70 p-4 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-emerald-700" /> Brutto Trainingszeit
                    </span>
                    <span className="text-2xs font-semibold text-emerald-800">
                      Gesamt: {(Number(categoryDurations.aufwaermen || 0) + Number(categoryDurations.athletik || 0) + Number(categoryDurations.spielen || 0) + Number(categoryDurations.ueben || 0))} Min.
                    </span>
                  </div>

                  <div>
                    <Label htmlFor="session-start-time" className="text-2xs font-medium text-slate-600">Beginn (für die Uhrzeiten in der Zeitleiste)</Label>
                    <Input
                      id="session-start-time"
                      type="time"
                      value={startTime}
                      onChange={e => setStartTime(e.target.value)}
                      className="h-8 mt-1 text-xs font-semibold"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex-1">
                      <Label className="text-2xs font-medium text-slate-600">Geplante Gesamtdauer</Label>
                      <div className="relative mt-1">
                        <Input
                          type="number"
                          min="1"
                          value={durationMinutes}
                          onChange={e => setDurationMinutes(e.target.value ? parseInt(e.target.value) || 0 : "")}
                          placeholder="90"
                          className="h-8 text-xs font-semibold pr-10"
                        />
                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-2xs text-slate-500">Min.</span>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 text-2xs gap-1 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 border-slate-200 cursor-pointer self-end rounded-lg"
                      onClick={() => {
                        setIsManualCategoryTimes(false);
                        const computed = calculateCategoryDurationsFromExercises(selectedExerciseIds, exerciseDurations, exercises, exerciseCategories);
                        setCategoryDurations(computed);
                      }}
                      title="Zeiten aus den aktuellen Übungen neu berechnen"
                    >
                      <RefreshCcw className="w-3 h-3" /> Aus Übungen
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <div className="space-y-1 bg-slate-50/70 p-2.5 rounded-lg border border-slate-200/70">
                      <Label className="text-2xs font-medium text-slate-700 flex items-center gap-1.5">
                        <CategoryDot category="aufwaermen" />
                        Aufwärmen
                      </Label>
                      <div className="relative">
                        <Input
                          type="number"
                          min="0"
                          value={categoryDurations.aufwaermen ?? ""}
                          onChange={e => {
                            setIsManualCategoryTimes(true);
                            setCategoryDurations(prev => ({ ...prev, aufwaermen: parseInt(e.target.value) || 0 }));
                          }}
                          placeholder="0"
                          className="h-7 text-xs font-medium pr-9 bg-white"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-2xs text-slate-500">Min.</span>
                      </div>
                    </div>

                    <div className="space-y-1 bg-slate-50/70 p-2.5 rounded-lg border border-slate-200/70">
                      <Label className="text-2xs font-medium text-slate-700 flex items-center gap-1.5">
                        <CategoryDot category="athletik" />
                        Athletik
                      </Label>
                      <div className="relative">
                        <Input
                          type="number"
                          min="0"
                          value={categoryDurations.athletik ?? ""}
                          onChange={e => {
                            setIsManualCategoryTimes(true);
                            setCategoryDurations(prev => ({ ...prev, athletik: parseInt(e.target.value) || 0 }));
                          }}
                          placeholder="0"
                          className="h-7 text-xs font-medium pr-9 bg-white"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-2xs text-slate-500">Min.</span>
                      </div>
                    </div>

                    <div className="space-y-1 bg-slate-50/70 p-2.5 rounded-lg border border-slate-200/70">
                      <Label className="text-2xs font-medium text-slate-700 flex items-center gap-1.5">
                        <CategoryDot category="spielen" />
                        Spielen
                      </Label>
                      <div className="relative">
                        <Input
                          type="number"
                          min="0"
                          value={categoryDurations.spielen ?? ""}
                          onChange={e => {
                            setIsManualCategoryTimes(true);
                            setCategoryDurations(prev => ({ ...prev, spielen: parseInt(e.target.value) || 0 }));
                          }}
                          placeholder="0"
                          className="h-7 text-xs font-medium pr-9 bg-white"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-2xs text-slate-500">Min.</span>
                      </div>
                    </div>

                    <div className="space-y-1 bg-slate-50/70 p-2.5 rounded-lg border border-slate-200/70">
                      <Label className="text-2xs font-medium text-slate-700 flex items-center gap-1.5">
                        <CategoryDot category="ueben" />
                        Üben
                      </Label>
                      <div className="relative">
                        <Input
                          type="number"
                          min="0"
                          value={categoryDurations.ueben ?? ""}
                          onChange={e => {
                            setIsManualCategoryTimes(true);
                            setCategoryDurations(prev => ({ ...prev, ueben: parseInt(e.target.value) || 0 }));
                          }}
                          placeholder="0"
                          className="h-7 text-xs font-medium pr-9 bg-white"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-2xs text-slate-500">Min.</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. RAHMENBEDINGUNGEN & BELASTUNG */}
                <div className="bg-white rounded-xl border border-slate-200/70 p-4 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-500" /> Belastung & Rahmen
                    </span>
                    <span className="text-2xs text-slate-600">Trainingssteuerung</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-2xs font-medium text-slate-700">Intensität</Label>
                      <select
                        value={intensity}
                        onChange={e => setIntensity(e.target.value)}
                        className="w-full h-8 px-2 border border-slate-200 rounded-lg text-xs bg-white text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-slate-900"
                      >
                        <option value="Low">Low (Gering)</option>
                        <option value="Medium">Medium (Mittel)</option>
                        <option value="High">High (Hoch)</option>
                        <option value="Recovery">Recovery (Reg.)</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-2xs font-medium text-slate-700 flex items-center gap-1">
                        <Brain className="w-3 h-3 text-purple-500" /> Kogn. Belastung
                      </Label>
                      <Input
                        value={cognitiveLoad}
                        onChange={e => setCognitiveLoad(e.target.value)}
                        placeholder="Mittel / Hoch"
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-2xs font-medium text-slate-700">Tagesfunktion</Label>
                      <Input
                        value={dayFunction}
                        onChange={e => setDayFunction(e.target.value)}
                        placeholder="z.B. Belastungserhalt"
                        className="h-8 text-xs"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-2xs font-medium text-slate-700">Methodik</Label>
                      <Input
                        value={methodology}
                        onChange={e => setMethodology(e.target.value)}
                        placeholder="z.B. Spielformen, Rondo"
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-2xs font-medium text-slate-700 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-rose-500" /> Platz
                      </Label>
                      <Input
                        value={pitch}
                        onChange={e => setPitch(e.target.value)}
                        placeholder="Rasen / Kunstrasen"
                        className="h-8 text-xs"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-2xs font-medium text-slate-700 flex items-center gap-1">
                        <Users className="w-3 h-3 text-blue-500" /> Spieleranzahl
                      </Label>
                      <Input
                        value={playerCount}
                        onChange={e => setPlayerCount(e.target.value)}
                        placeholder="z.B. 18+2"
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-2xs font-medium text-slate-700">Trainer-Team</Label>
                      <Input
                        value={coachTeam}
                        onChange={e => setCoachTeam(e.target.value)}
                        placeholder="Trainerbesetzung..."
                        className="h-8 text-xs"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label className="text-2xs font-medium text-slate-700 flex items-center gap-1">
                        <Video className="w-3 h-3 text-blue-500" /> Video-Input
                      </Label>
                      <Input
                        value={videoInput}
                        onChange={e => setVideoInput(e.target.value)}
                        placeholder="Thema / Dauer..."
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. NOTIZEN & SPEZIALINHALTE */}
                <div className="bg-white rounded-xl border border-slate-200/70 p-4 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-600" /> Notizen & Schwerpunkte
                    </span>
                  </div>

                  <div className="space-y-1">
                    <Textarea
                      value={notes}
                      onChange={e => setNotes(e.target.value)}
                      placeholder="Was ist das Hauptziel dieser Einheit? Worauf soll geachtet werden?"
                      className="min-h-[70px] text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <div className="space-y-1">
                      <Label className="text-2xs font-medium text-slate-600">Athletiktraining</Label>
                      <Input
                        value={athleticNotes}
                        onChange={e => setAthleticNotes(e.target.value)}
                        placeholder="Athletik-Notizen..."
                        className="h-7 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-2xs font-medium text-slate-600">Torwarttraining</Label>
                      <Input
                        value={goalkeeperNotes}
                        onChange={e => setGoalkeeperNotes(e.target.value)}
                        placeholder="Torwart-Notizen..."
                        className="h-7 text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>
              )}
            </div>

            {/* Handy: Speichern bleibt über der Leiste unten immer sichtbar */}
            {isMobile && (
              <>
                <div className="h-12" aria-hidden="true" />
                <div
                  className="fixed inset-x-0 z-30 my-0! flex gap-2 border-t border-slate-200 bg-white px-3 py-2 print:hidden"
                  style={{ bottom: "calc(4rem + env(safe-area-inset-bottom))" }}
                >
                  <Button type="button" variant="outline" disabled={isSaving} onClick={requestCancel} className="h-11 px-4 rounded-lg text-sm font-medium text-slate-700 cursor-pointer">
                    Abbrechen
                  </Button>
                  <Button type="button" disabled={isSaving} onClick={() => handleSave()} className="h-11 flex-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold gap-1.5 cursor-pointer">
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    {isSaving ? "Speichere …" : "Einheit speichern"}
                  </Button>
                </div>
              </>
            )}

            {/* BOTTOM ACTION BAR */}
            <div className="hidden pt-4 border-t border-slate-100 md:flex flex-wrap items-center justify-between gap-3">
              <div>
                {onNavigateToPeriodization && (periodizationLink || openedFromPeriodization) && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleBackToDramaturgy}
                    className="gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer rounded-lg h-9"
                    id="btn-back-to-dramaturgy-footer"
                  >
                    <ChevronLeft className="w-4 h-4 text-emerald-700" />
                    Zurück zur Wochendramaturgie
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isSaving}
                  onClick={requestCancel}
                  className="h-9 px-4 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer rounded-lg"
                >
                  Abbrechen
                </Button>
                <Button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleSave()}
                  className="h-9 px-5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white cursor-pointer rounded-lg shadow-xs gap-1.5"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Speichere...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      Einheit speichern
                    </>
                  )}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : viewType === "agenda" ? (
        <>
          {!sessionsLoaded ? (
            <div className="bg-white rounded-2xl border border-slate-200">
              <LoadingState label="Trainingseinheiten werden geladen …" />
            </div>
          ) : (
            <MobileAgendaCalendar
              key={agendaDate || "today"}
              initialDate={agendaDate}
              sessions={filteredSessions}
              getTeamColors={getTeamColors}
              onOpenSession={(session) => {
                setSelectedSession(session);
                setCurrentExerciseIndex(0);
                setSessionDetailTab("exercises");
              }}
              onSelectDay={(iso) => { selectedDayRef.current = iso; }}
              onPlanForDate={startSessionOn}
            />
          )}
          <button
            type="button"
            onClick={() => startSessionOn(selectedDayRef.current || getTodayIsoDate())}
            aria-label="Neue Einheit planen"
            className="md:hidden fixed right-4 z-30 w-14 h-14 rounded-full bg-emerald-700 text-white shadow-lg flex items-center justify-center active:bg-emerald-700"
            style={{ bottom: "calc(5rem + env(safe-area-inset-bottom))" }}
          >
            <Plus className="w-6 h-6" />
          </button>
        </>
      ) : viewType === "week" ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-md p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
            <div className="flex items-center gap-2 font-sans select-none">
              <Button aria-label="Vorherige Woche"
                variant="outline"
                size="icon"
                onClick={() => {
                  const prev = new Date(currentMonth);
                  prev.setDate(prev.getDate() - 7);
                  setCurrentMonth(prev);
                }}
                className="h-9 w-9 cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <h3 className="text-xl font-bold text-slate-800 min-w-[200px] text-center font-sans tracking-tight">
                {(() => {
                  const days = getWeekDays(currentMonth);
                  const first = days[0];
                  const last = days[6];
                  const sameMonth = first.getMonth() === last.getMonth();
                  const sameYear = first.getFullYear() === last.getFullYear();

                  if (sameMonth && sameYear) {
                    return `${first.getDate()}. - ${last.getDate()}. ${first.toLocaleString('de-DE', { month: 'long', year: 'numeric' })}`;
                  } else if (sameYear) {
                    return `${first.getDate()}. ${first.toLocaleString('de-DE', { month: 'short' })} - ${last.getDate()}. ${last.toLocaleString('de-DE', { month: 'short', year: 'numeric' })}`;
                  } else {
                    return `${first.getDate()}. ${first.toLocaleString('de-DE', { month: 'short', year: 'numeric' })} - ${last.getDate()}. ${last.toLocaleString('de-DE', { month: 'short', year: 'numeric' })}`;
                  }
                })()}
              </h3>
              <Button aria-label="Nächste Woche"
                variant="outline"
                size="icon"
                onClick={() => {
                  const next = new Date(currentMonth);
                  next.setDate(next.getDate() + 7);
                  setCurrentMonth(next);
                }}
                className="h-9 w-9 cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCurrentMonth(new Date())}
                className="text-xs text-emerald-700 hover:text-emerald-700 font-semibold cursor-pointer"
              >
                Diese Woche
              </Button>
            </div>

            <div className="text-xs text-slate-600 font-semibold">
              Wochenansicht der Einheiten. Farblich nach Mannschaften sortiert.
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-7 gap-4">
            {(() => {
              const days = getWeekDays(currentMonth);
              const dayNames = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
              const today = new Date();
              const isSameDayFormat = (d1: Date, d2: Date) => {
                return d1.getDate() === d2.getDate() &&
                       d1.getMonth() === d2.getMonth() &&
                       d1.getFullYear() === d2.getFullYear();
              };

              const formatDateLocal = (d: Date) => {
                const y = d.getFullYear();
                const m = String(d.getMonth() + 1).padStart(2, '0');
                const day = String(d.getDate()).padStart(2, '0');
                return `${y}-${m}-${day}`;
              };

              return days.map((dayDate, index) => {
                const isToday = isSameDayFormat(dayDate, today);
                const dayStr = formatDateLocal(dayDate);
                const daySessions = filteredSessions.filter(s => s.date === dayStr);

                return (
                  <div
                    key={index}
                    className={`rounded-xl border p-3 flex flex-col justify-between min-h-[200px] transition-all hover:shadow-sm ${
                      isToday
                        ? "bg-slate-50 border-emerald-500 ring-1 ring-emerald-500/20"
                        : "bg-white border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 mb-2 select-none">
                        <div>
                          <p className="text-xs font-semibold text-slate-500">
                            {dayNames[index]}
                          </p>
                          <p className="text-xs font-black text-slate-800">
                            {dayDate.getDate()}. {dayDate.toLocaleString('de-DE', { month: 'short' })}
                          </p>
                        </div>
                        {isToday && (
                          <span className="text-2xs font-bold bg-emerald-700 text-white rounded-lg px-1.5 py-0.5">
                            Heute
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5 overflow-y-auto max-h-[130px] custom-scrollbar">
                        {daySessions.map(session => {
                          const tc = getTeamColors(session.team);
                          return (
                            <div
                              key={session.id}
                              onClick={() => {
                                setSelectedSession(session);
                                setCurrentExerciseIndex(0);
                                setSessionDetailTab("exercises");
                              }}
                              className={`px-2 py-1.5 text-2xs font-semibold rounded-lg ${tc.bg} border ${tc.border} ${tc.text} transition-all flex flex-col gap-0.5 cursor-pointer shadow-sm`}
                              title={`${session.team ? `${session.team} • ` : ""}${session.date}`}
                            >
                              <span className="truncate font-extrabold">{session.team || session.title || "Training"}</span>
                              {(session.dayFunction || session.learningGoal) && (
                                <span className="text-2xs font-bold truncate opacity-85 flex items-center gap-1">
                                  <span className={`w-1 h-1 rounded-full ${tc.dot}`} />
                                  {session.dayFunction || session.learningGoal}
                                </span>
                              )}
                            </div>
                          );
                        })}
                        {daySessions.length === 0 && (
                          <p className="text-2xs text-slate-500 italic font-medium py-3 text-center select-none">
                            Keine Einheiten
                          </p>
                        )}
                      </div>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setDate(dayStr);
                        if (filterTeams.length === 1) setTeam(filterTeams[0]);
                        setIsCreating(true);
                      }}
                      className="w-full text-2xs h-6 mt-2 text-emerald-700 border border-dashed border-emerald-200 hover:bg-emerald-50 hover:border-emerald-300 gap-1 font-bold cursor-pointer"
                    >
                      <Plus className="w-2.5 h-2.5" /> Planen
                    </Button>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      ) : viewType === "calendar" ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-md p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
            <div className="flex items-center gap-2">
              <Button aria-label="Vorheriger Monat"
                variant="outline"
                size="icon"
                onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))}
                className="h-9 w-9 cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <h3 className="text-xl font-bold text-slate-800 min-w-[150px] text-center capitalize">
                {currentMonth.toLocaleString('de-DE', { month: 'long', year: 'numeric' })}
              </h3>
              <Button aria-label="Nächster Monat"
                variant="outline"
                size="icon"
                onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))}
                className="h-9 w-9 cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCurrentMonth(new Date())}
                className="text-xs text-emerald-700 hover:text-emerald-700 font-semibold cursor-pointer"
              >
                Heute
              </Button>
            </div>

            <div className="text-xs text-slate-600 font-medium">
              Tipp: Klicke auf ein Datum, um direkt eine Einheit für diesen Tag zu planen.
            </div>
          </div>

          {/* Weekday headers */}
          <div className="grid grid-cols-7 gap-2 mb-2 text-center text-xs font-bold text-slate-600">
            {["MO", "DI", "MI", "DO", "FR", "SA", "SO"].map((day) => (
              <div key={day} className="py-2 bg-slate-50 rounded-lg">
                {day}
              </div>
            ))}
          </div>

          {/* Calendar days grid */}
          <div className="grid grid-cols-7 gap-2">
            {(() => {
              const formatDateLocal = (d: Date) => {
                const y = d.getFullYear();
                const m = String(d.getMonth() + 1).padStart(2, '0');
                const day = String(d.getDate()).padStart(2, '0');
                return `${y}-${m}-${day}`;
              };

              const isToday = (d: Date) => {
                const today = new Date();
                return d.getDate() === today.getDate() &&
                       d.getMonth() === today.getMonth() &&
                       d.getFullYear() === today.getFullYear();
              };

              const year = currentMonth.getFullYear();
              const month = currentMonth.getMonth();

              const firstDayOfMonth = new Date(year, month, 1);
              let startDayOfWeek = firstDayOfMonth.getDay();
              startDayOfWeek = startDayOfWeek === 0 ? 6 : startDayOfWeek - 1;

              const numDaysInMonth = new Date(year, month + 1, 0).getDate();
              const prevMonthNumDays = new Date(year, month, 0).getDate();

              const prevMonthDays = [];
              for (let i = startDayOfWeek - 1; i >= 0; i--) {
                prevMonthDays.push({
                  date: new Date(year, month - 1, prevMonthNumDays - i),
                  isCurrentMonth: false,
                });
              }

              const currentDays = [];
              for (let i = 1; i <= numDaysInMonth; i++) {
                currentDays.push({
                  date: new Date(year, month, i),
                  isCurrentMonth: true,
                });
              }

              const totalCells = 42;
              const remainingCells = totalCells - (prevMonthDays.length + currentDays.length);
              const nextMonthDays = [];
              for (let i = 1; i <= remainingCells; i++) {
                nextMonthDays.push({
                  date: new Date(year, month + 1, i),
                  isCurrentMonth: false,
                });
              }

              const allDays = [...prevMonthDays, ...currentDays, ...nextMonthDays];

              return allDays.map(({ date: dayDate, isCurrentMonth }, index) => {
                const dayDateStr = formatDateLocal(dayDate);
                const daySessions = filteredSessions.filter(s => s.date === dayDateStr);
                const cellIsToday = isToday(dayDate);

                return (
                  <div
                    key={index}
                    onClick={() => {
                      // Handy: Tag in der Terminliste zeigen statt sofort ein Formular zu öffnen
                      if (isMobile) {
                        setAgendaDate(dayDateStr);
                        setViewType("agenda");
                        return;
                      }
                      setDate(dayDateStr);
                      if (filterTeams.length === 1) setTeam(filterTeams[0]);
                      setIsCreating(true);
                    }}
                    className={`min-h-[110px] md:min-h-[130px] p-2 rounded-xl border transition-all flex flex-col justify-between group cursor-pointer ${
                      isCurrentMonth
                        ? cellIsToday
                          ? "bg-slate-50 border-emerald-500 ring-1 ring-emerald-500/20"
                          : "bg-white border-slate-200 hover:border-slate-300 hover:shadow-sm"
                        : "bg-slate-50/40 border-slate-100 text-slate-500 pointer-events-none opacity-50"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-bold leading-none w-6 h-6 flex items-center justify-center rounded-full ${
                          cellIsToday
                            ? "bg-emerald-700 text-white"
                            : "text-slate-700"
                        }`}
                      >
                        {dayDate.getDate()}
                      </span>

                      <span className="opacity-0 group-hover:opacity-100 transition-opacity text-emerald-700">
                        <Plus className="w-3.5 h-3.5 pointer-events-none" />
                      </span>
                    </div>

                    <div className="flex-1 mt-2 space-y-1 overflow-y-auto max-h-[75px] md:max-h-[95px] custom-scrollbar">
                      {daySessions.map((session) => {
                        const tc = getTeamColors(session.team);
                        return (
                          <div
                            key={session.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedSession(session);
                              setCurrentExerciseIndex(0);
                              setSessionDetailTab("exercises");
                            }}
                            className={`px-1.5 py-1 text-2xs leading-tight font-semibold rounded-lg ${tc.bg} border ${tc.border} ${tc.text} transition-colors flex flex-col select-none shadow-[0_0.5px_1px_rgba(0,0,0,0.05)] cursor-pointer`}
                            title={`${session.team ? `${session.team} • ` : ""}${session.date}`}
                          >
                            <span className="truncate font-bold">{session.team || session.title || "Training"}</span>
                            {(session.dayFunction || session.learningGoal) && (
                              <span className="text-2xs font-bold truncate opacity-85">
                                {session.dayFunction || session.learningGoal}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {!sessionsLoaded ? (
            <div className="col-span-full bg-white rounded-2xl border border-slate-200">
              <LoadingState label="Trainingseinheiten werden geladen …" />
            </div>
          ) : filteredSessions.length === 0 ? (
            <div className="col-span-full text-center py-12 bg-white rounded-xl border border-slate-200 shadow-sm">
              <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-900 mb-1">Keine Trainingseinheiten gefunden</h3>
              <p className="text-slate-600 mb-4">Passe deine Filter an oder erstelle eine neue Einheit.</p>
              <Button onClick={() => setIsCreating(true)} variant="outline">Erste Einheit erstellen</Button>
            </div>
          ) : (
            filteredSessions.map(session => (
              <Card key={session.id} className="overflow-hidden flex flex-col cursor-pointer hover:border-emerald-300 transition-colors" onClick={() => { setSelectedSession(session); setCurrentExerciseIndex(0); setSessionDetailTab("exercises"); }}>
                <CardHeader className="bg-slate-50 border-b border-slate-100 pb-4">
                  <div className="flex justify-between items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <CardTitle className="text-lg text-slate-900 line-clamp-1">
                        {session.team ? session.team : (session.title || "Trainingseinheit")}
                      </CardTitle>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1">
                        <CardDescription className="flex items-center gap-1 font-semibold text-slate-700 whitespace-nowrap">
                          <Calendar className="w-3 h-3 text-emerald-700" />
                          {new Date(session.date + (session.date.includes('T') ? '' : 'T00:00:00')).toLocaleDateString('de-DE', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                        </CardDescription>
                        {(() => {
                          const totalDuration = (session.exerciseIds || []).reduce((sum, item) => {
                            if (Array.isArray(item)) {
                              const maxGroup = item.reduce((max, splitId) => {
                                return Math.max(max, Number(session.exerciseDurations?.[splitId] || 0));
                              }, 0);
                              return sum + maxGroup;
                            }
                            return sum + Number(session.exerciseDurations?.[item || ''] || 0);
                          }, 0);
                          return (totalDuration as number) > 0 ? (
                            <CardDescription className="flex items-center gap-1 whitespace-nowrap">
                              <Clock className="w-3 h-3" />
                              {totalDuration} Min.
                            </CardDescription>
                          ) : null;
                        })()}
                      </div>
                      {session.gamePhase && (() => {
                        const parsed = parseGamePhase(session.gamePhase);
                        const phaseData = GAME_PHASES_DATA[parsed.mainPhase];
                        return (
                          <div className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-2xs font-bold text-slate-700 max-w-full truncate">
                            {phaseData?.icon && <span>{phaseData.icon}</span>}
                            <span className="truncate">{parsed.mainPhase || session.gamePhase}</span>
                            {parsed.subPhases.length > 0 && (
                              <>
                                <span className="text-slate-500">›</span>
                                <span className="text-slate-600 font-medium truncate">{parsed.subPhases.join(", ")}</span>
                              </>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                    <div className="flex shrink-0 gap-0.5 -mt-1 -mr-2" onClick={e => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-slate-500 hover:text-cyan-600"
                        title="Als eigenständige, offline-fähige HTML herunterladen"
                        onClick={() => {
                          const sessionExs = (session.exerciseIds || []).flatMap(id => {
                            if (Array.isArray(id)) {
                              return id.map(subId => exercises.find(ex => ex.id === subId)).filter(Boolean);
                            }
                            return exercises.find(ex => ex.id === id);
                          }).filter(Boolean) as Exercise[];

                          const html = generateSessionHtml(session, sessionExs);
                          const safeFilename = `${(session.team || "Training").replace(/\s+/g, "_")}_${session.date}.html`;
                          downloadStandaloneHtml(safeFilename, html);
                        }}
                      >
                        <Download className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-slate-500 hover:text-emerald-700"
                        title="Link zur Einheit kopieren" aria-label="Link zur Einheit kopieren"
                        onClick={() => {
                          const sessionExs = (session.exerciseIds || []).flatMap(id => {
                            if (Array.isArray(id)) {
                              return id.map(subId => exercises.find(ex => ex.id === subId)).filter(Boolean);
                            }
                            return exercises.find(ex => ex.id === id);
                          }).filter(Boolean) as Exercise[];

                          const url = getSessionShareLink(session, sessionExs);
                          navigator.clipboard.writeText(url);
                          setPopupConfig({
                            isOpen: true,
                            title: "Direkt-Link kopiert!",
                            message: "Der Link wurde in die Zwischenablage kopiert. Empfänger können die Einheit ohne Konto ansehen, aber nicht bearbeiten.",
                            type: 'success'
                          });
                        }}
                      >
                        <Share2 className="w-4 h-4" />
                      </Button>
                      <Button aria-label="Einheit bearbeiten" variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-blue-600" onClick={() => handleEditClick(session)}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      {(isSuperuser || (user?.uid && session.createdBy === user.uid)) && (
                        <Button aria-label="Einheit löschen" variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-rose-500" onClick={() => setDeleteId(session.id)}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-4 flex-1 flex flex-col">
                  {(session.notes || session.athleticNotes || session.goalkeeperNotes) && (
                    <div className="mb-4 space-y-2">
                      {session.notes && (
                        <div>
                          <p className="text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1"><FileText className="w-3 h-3"/> Notizen</p>
                          <p className="text-sm text-slate-700 line-clamp-3">{session.notes}</p>
                        </div>
                      )}
                      {session.athleticNotes && (
                        <div className="bg-amber-50/80 p-2 rounded-lg border border-amber-200/60 text-xs">
                          <span className="font-bold text-amber-900">Athletiktraining: </span>
                          <span className="text-amber-800">{session.athleticNotes}</span>
                        </div>
                      )}
                      {session.goalkeeperNotes && (
                        <div className="bg-purple-50/80 p-2 rounded-lg border border-purple-200/60 text-xs">
                          <span className="font-bold text-purple-900">Torwarttraining: </span>
                          <span className="text-purple-800">{session.goalkeeperNotes}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="mt-auto">
                    <p className="text-xs font-semibold text-slate-600 mb-2">Übungen ({(session.exerciseIds || []).length})</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(session.exerciseIds || []).slice(0, 5).map((item, idx) => {
                        if (!item) return null;
                        if (Array.isArray(item)) {
                          return (
                            <div key={idx} className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700" title="Gruppen-Split">
                              <Users className="w-4 h-4" />
                            </div>
                          );
                        }
                        const id = item as string;
                        if (typeof id !== 'string') return null;
                        // Freitext-Übungen (direkt in der Einheit notiert) haben keine Skizze
                        if (isFreetextExercise(id)) {
                          const ftTitle = parseFreetextExercise(id).title || "Freitext-Übung";
                          return (
                            <div key={idx} className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600" title={`Freitext: ${ftTitle}`}>
                              <FileText className="w-4 h-4" />
                            </div>
                          );
                        }
                        const ex = exercises.find(e => e.id === id);
                        if (ex) {
                          return (
                            <div key={idx} className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center" title={ex.name}>
                              <ExercisePicture of={ex} lazy alt={ex.name} className="max-w-full max-h-full object-contain" />
                            </div>
                          );
                        }
                        // Übungen laden noch: neutraler Platzhalter statt Fragezeichen
                        if (!exercisesLoaded) {
                          return <div key={idx} className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 animate-pulse" aria-hidden="true" />;
                        }
                        return (
                          <div key={idx} className="w-8 h-8 rounded-lg bg-slate-50 border border-dashed border-slate-300 flex items-center justify-center text-slate-500" title="Übung nicht mehr vorhanden (gelöscht oder nicht freigegeben)">
                            <ImageOff className="w-3.5 h-3.5" />
                          </div>
                        );
                      })}
                      {(session.exerciseIds || []).length > 5 && (
                        <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center text-xs font-medium text-slate-600">
                          +{(session.exerciseIds || []).length - 5}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}
      <Dialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200/80 flex items-center justify-center text-rose-600 shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                  Trainingseinheit löschen
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-600 mt-0.5">
                  Diese Aktion kann nicht rückgängig gemacht werden.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-4">
            {(() => {
              const sessionToDelete = sessions.find(s => s.id === deleteId);
              const canDelete = isSuperuser || (user?.uid && sessionToDelete?.createdBy === user.uid);
              if (canDelete) {
                return (
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Die Einheit wird endgültig gelöscht und verschwindet aus dem Kalender <strong>und</strong> aus dem Wochenplan. Der Tag im Wochenplan ist danach frei.
                  </p>
                );
              }
              return (
                <p className="text-xs text-rose-700 font-medium bg-rose-50 border border-rose-200/80 p-3 rounded-xl leading-relaxed">
                  Nur der Ersteller dieser Einheit und der Superuser sind berechtigt, diese zu löschen.
                </p>
              );
            })()}
            {deleteErrorMsg && <p className="text-xs text-rose-700 font-medium bg-rose-50 border border-rose-200/80 p-2.5 rounded-xl leading-relaxed">{deleteErrorMsg}</p>}
          </div>
          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 gap-2">
            {(() => {
              const sessionToDelete = sessions.find(s => s.id === deleteId);
              const canDelete = isSuperuser || (user?.uid && sessionToDelete?.createdBy === user.uid);
              if (canDelete) {
                return (
                  <>
                    <Button variant="outline" className="rounded-xl h-9 px-4 text-xs font-semibold border-slate-200 text-slate-700 cursor-pointer" onClick={() => { setDeleteId(null); setDeleteErrorMsg(""); }}>Abbrechen</Button>
                    <HoldToDeleteButton className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl h-9 px-4 text-xs font-semibold cursor-pointer" onHoldComplete={confirmDelete}>Löschen</HoldToDeleteButton>
                  </>
                );
              }
              return (
                <Button variant="outline" className="rounded-xl h-9 px-4 text-xs font-semibold border-slate-200 text-slate-700 cursor-pointer" onClick={() => { setDeleteId(null); setDeleteErrorMsg(""); }}>Schließen</Button>
              );
            })()}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isNewTeamModalOpen} onOpenChange={setIsNewTeamModalOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-emerald-700 shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                  Neue Mannschaft anlegen?
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-600 mt-0.5">
                  Mannschaft: {team}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="p-6 space-y-3">
            <p className="text-xs text-slate-600 leading-relaxed">„{team}“ gibt es noch nicht. Beim Speichern der Einheit wird die Mannschaft neu angelegt.</p>
          </div>
          <DialogFooter className="mx-0 mb-0 px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 gap-2">
            <Button variant="outline" disabled={isSaving} className="rounded-xl h-9 px-4 text-xs font-semibold border-slate-200 text-slate-700 cursor-pointer" onClick={() => setIsNewTeamModalOpen(false)}>Abbrechen</Button>
            <Button disabled={isSaving} className="bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl h-9 px-4 text-xs font-semibold cursor-pointer gap-1.5" onClick={confirmNewTeam}>
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              Anlegen und speichern
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DUPLICATE SESSION CHECK MODAL (TEAM + DATUM) */}
      <Dialog
        open={isDuplicateSessionModalOpen}
        onOpenChange={(open) => {
          if (!open && !isSaving) {
            setIsDuplicateSessionModalOpen(false);
            setDuplicateSessionState(null);
          }
        }}
      >
        <DialogContent className="max-w-lg p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-600 shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                  Einheit für diesen Tag bereits vorhanden
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-600 mt-0.5">
                  {team ? `${team} · ` : ""}
                  {date ? new Date(date + (date.includes("T") ? "" : "T00:00:00")).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }) : ""}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {duplicateSessionState && (
            <>
              <div className="p-6 space-y-4 text-left">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Für {team ? <strong className="text-slate-900">{team}</strong> : "dieses Datum"} existiert am gewählten Tag bereits{" "}
                  {duplicateSessionState.matchCount > 1
                    ? `${duplicateSessionState.matchCount} gespeicherte Trainingseinheiten`
                    : "eine gespeicherte Trainingseinheit"}
                  . Möchtest du die bestehende Einheit aktualisieren oder bewusst eine zweite Einheit anlegen?
                </p>

                <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 space-y-1.5 text-xs">
                  <div className="font-semibold text-slate-900">
                    {duplicateSessionState.existingSession.title || duplicateSessionState.existingSession.team || "Bestehende Trainingseinheit"}
                  </div>
                  <div className="text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                    {duplicateSessionState.existingSession.dayFunction && (
                      <span>{duplicateSessionState.existingSession.dayFunction}</span>
                    )}
                    {duplicateSessionState.existingSession.dayFunction && duplicateSessionState.existingSession.learningGoal && (
                      <span aria-hidden="true">·</span>
                    )}
                    {duplicateSessionState.existingSession.learningGoal && (
                      <span className="truncate max-w-full">{duplicateSessionState.existingSession.learningGoal}</span>
                    )}
                    {(!duplicateSessionState.existingSession.dayFunction && !duplicateSessionState.existingSession.learningGoal) && (
                      <span>
                        {(duplicateSessionState.existingSession.exerciseIds || []).length} Übungen hinterlegt
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 bg-slate-50/70 border-t border-slate-100 flex flex-col gap-2">
                <Button
                  type="button"
                  disabled={isSaving}
                  onClick={async () => {
                    const targetId = duplicateSessionState.existingSession.id;
                    setIsDuplicateSessionModalOpen(false);
                    setDuplicateSessionState(null);
                    await handleSave({
                      targetEditIdOverride: targetId,
                      forceBypassDuplicateCheck: true
                    });
                  }}
                  className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-xl h-9 text-xs cursor-pointer justify-between px-4 h-auto min-h-11 sm:min-h-9 py-2 flex-col items-start gap-0 sm:flex-row sm:items-center sm:gap-2"
                >
                  <span>Bestehende Einheit aktualisieren</span>
                  <span className="text-2xs opacity-85 font-normal">Überschreibt vorhandenen Eintrag</span>
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  disabled={isSaving}
                  onClick={async () => {
                    setIsDuplicateSessionModalOpen(false);
                    setDuplicateSessionState(null);
                    await handleSave({
                      forceBypassDuplicateCheck: true
                    });
                  }}
                  className="w-full border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-semibold rounded-xl h-9 text-xs cursor-pointer justify-between px-4 h-auto min-h-11 sm:min-h-9 py-2 flex-col items-start gap-0 sm:flex-row sm:items-center sm:gap-2"
                >
                  <span>Als zweite Einheit anlegen</span>
                  <span className="text-2xs text-slate-600 font-normal">z. B. Doppeltraining am selben Tag</span>
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  disabled={isSaving}
                  onClick={() => {
                    setIsDuplicateSessionModalOpen(false);
                    setDuplicateSessionState(null);
                  }}
                  className="w-full text-slate-600 hover:text-slate-800 hover:bg-slate-100 font-medium rounded-xl h-8 text-xs cursor-pointer"
                >
                  Abbrechen
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* CONFLICT RESOLUTION MODAL: WOCHENDRAMATURGIE & EINHEITENPLANUNG */}
      <Dialog open={isConflictModalOpen} onOpenChange={setIsConflictModalOpen}>
        <DialogContent className="max-w-xl p-0 overflow-hidden rounded-2xl bg-white border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-6 py-4 pr-12 bg-white border-b border-slate-100 text-left">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-600 shrink-0">
                <SlidersHorizontal className="w-4 h-4" />
              </div>
              <div>
                <DialogTitle className="text-base font-bold tracking-tight text-slate-900">
                  Planungsabgleich: Wochendramaturgie & Einheit
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-600 mt-0.5">
                  Abweichende Ziel- oder Schwerpunktvorgaben abgleichen
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {conflictState && (
            <>
              <div className="p-6 space-y-4 text-left">
                <div className="bg-amber-50/80 border border-amber-200/80 rounded-xl p-3.5 text-xs text-amber-900">
                  <p className="font-semibold">
                    Für den {conflictState.day.dayName}, {conflictState.day.date || date} ({team}) existieren abweichende Angaben in der Wochendramaturgie (KW {conflictState.week.calendarWeek || conflictState.week.weekNumber}).
                  </p>
                  <p className="mt-1 text-amber-800">
                    Bitte wähle, welche Werte führend übernommen werden sollen:
                  </p>
                </div>

                {/* Comparison table */}
                <div className="border border-slate-200/80 rounded-xl overflow-hidden bg-white">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                        <th className="py-2.5 px-3 text-left">Merkmal</th>
                        <th className="py-2.5 px-3 text-left bg-slate-50 text-slate-700">Wochendramaturgie</th>
                        <th className="py-2.5 px-3 text-left bg-emerald-50/50 text-emerald-900">Trainingseinheit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {conflictState.conflicts.map((c, i) => (
                        <tr key={i} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-2.5 px-3 font-semibold text-slate-700">{c.label}</td>
                          <td className="py-2.5 px-3 text-slate-600">{c.periodizationValue}</td>
                          <td className="py-2.5 px-3 text-emerald-800 font-semibold bg-emerald-50/20">{c.sessionValue}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="px-6 py-4 bg-slate-50/70 border-t border-slate-100 flex flex-col gap-2">
                <Button
                  disabled={isSaving}
                  onClick={async () => {
                    const savedConflictState = conflictState;
                    setIsConflictModalOpen(false);
                    setConflictState(null);
                    await performSave(
                      'sync_from_session',
                      savedConflictState,
                      savedConflictState.targetEditIdOverride
                    );
                  }}
                  className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-xl h-9 text-xs cursor-pointer justify-between px-4"
                >
                  <span>1. Werte aus Einheit übernehmen</span>
                  <span className="text-2xs opacity-85 font-normal">Aktualisiert Einheit & Wochendramaturgie</span>
                </Button>

                <Button
                  disabled={isSaving}
                  onClick={async () => {
                    const savedConflictState = conflictState;
                    setIsConflictModalOpen(false);
                    setConflictState(null);
                    await performSave(
                      'sync_from_periodization',
                      savedConflictState,
                      savedConflictState.targetEditIdOverride
                    );
                  }}
                  variant="outline"
                  className="w-full border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-semibold rounded-xl h-9 text-xs cursor-pointer justify-between px-4"
                >
                  <span>2. Wochendramaturgie als führend übernehmen</span>
                  <span className="text-2xs text-slate-600 font-normal">Übernimmt Werte der Periodisierung</span>
                </Button>

                <Button
                  disabled={isSaving}
                  onClick={async () => {
                    const savedConflictState = conflictState;
                    setIsConflictModalOpen(false);
                    setConflictState(null);
                    await performSave(
                      'skip_sync',
                      savedConflictState,
                      savedConflictState.targetEditIdOverride
                    );
                  }}
                  variant="ghost"
                  className="w-full text-slate-600 hover:text-slate-800 hover:bg-slate-100 font-medium rounded-xl h-8 text-xs cursor-pointer"
                >
                  3. Beides beibehalten (nicht synchronisieren)
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Session Detail Modal */}
      <SessionDetailModal
        session={selectedSession}
        isOpen={!!selectedSession}
        onClose={() => setSelectedSession(null)}
        onEditSession={(session) => {
          loadSessionIntoEditor(session);
        }}
        onDeleteSession={(sessionId) => {
          setDeleteId(sessionId);
          setSelectedSession(null);
        }}
        exercises={exercises}
        plans={periodizationPlans}
      />

      <SketchModal
        isOpen={!!activeSketchTarget}
        onClose={() => {
          setActiveSketchTarget(null);
          setInitialAiImportImage(null);
        }}
        title={activeSketchTarget?.title || "Skizze für Freitext erstellen"}
        initialCanvasState={activeSketchTarget ? exerciseCanvasStates[activeSketchTarget.id] : undefined}
        initialAiImportImage={isSuperuser ? initialAiImportImage : null}
        onInitialAiImportConsumed={() => setInitialAiImportImage(null)}
        onSave={(sketchImage, canvasState) => {
          if (!activeSketchTarget) return;
          const targetId = activeSketchTarget.id;
          setExerciseSketches(prev => ({ ...prev, [targetId]: sketchImage }));
          setExerciseCanvasStates(prev => ({ ...prev, [targetId]: canvasState }));
        }}
      />

      {/* Hidden file input for freetext PDF and image upload */}
      <input
        type="file"
        ref={hiddenPdfInputRef}
        onChange={onPdfFileSelected}
        accept="application/pdf,.pdf,image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        className="hidden"
      />

      {/* Image / Screenshot Zoom Lightbox */}
      <Dialog open={!!zoomedAttachment} onOpenChange={(open) => { if (!open) setZoomedAttachment(null); }}>
        <DialogContent className="max-w-4xl w-[94vw] max-h-[90vh] p-0 flex flex-col overflow-hidden bg-white rounded-2xl border border-slate-200/80 shadow-xl gap-0">
          <DialogHeader className="px-5 py-3.5 pr-12 bg-white border-b border-slate-100 flex flex-row items-center justify-between shrink-0">
            <DialogTitle className="text-sm font-bold tracking-tight flex items-center gap-2.5 text-slate-900 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-slate-50 border border-slate-200/80 text-blue-600 flex items-center justify-center shrink-0">
                <ImageIcon className="w-4 h-4" />
              </span>
              <span className="truncate">{zoomedAttachment?.title || "Bildvorschau"}</span>
            </DialogTitle>
            {zoomedAttachment && (
              <a
                href={zoomedAttachment.src}
                download={`${(zoomedAttachment.title || "freitext-bild").toLowerCase().replace(/[^a-z0-9_-]/g, "_")}.jpg`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 text-white transition-colors shrink-0"
              >
                <Download className="w-3.5 h-3.5" /> Herunterladen
              </a>
            )}
          </DialogHeader>
          <div className="flex-1 bg-slate-50/70 p-4 flex items-center justify-center overflow-auto">
            {zoomedAttachment && (
              <img
                src={zoomedAttachment.src}
                alt={zoomedAttachment.title || "Bildvorschau"}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[74vh] object-contain rounded-lg border border-slate-200/80 bg-white shadow-xs"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

