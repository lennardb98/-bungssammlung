import React, { useState, useEffect, useRef, useMemo } from "react";
import { subscribeToSessions, saveSession, deleteSession, updateSession, subscribeToExercises, subscribeToTeams, saveTeam, subscribeToUsers, linkSessionToPeriodizationDay, syncSessionToPeriodizationDay, subscribeToPeriodizationPlans, getSessionByIdAsync } from "@/lib/db";
import { Exercise, TrainingSession, Team, UserProfile, CategoryDurations, PeriodizationPlan } from "@/types";
import { getSessionShareLink, generateSessionHtml, downloadStandaloneHtml } from "../lib/shareUtils";
import { calculateCategoryDurationsFromExercises, getCategoryDurations, getCategoryLabel, createNewFreetextId, parseFreetextExercise, updateFreetextTitle, isPdfDocument } from "../lib/sessionUtils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Trash2, Calendar, FileText, Search, X, Edit, Download, Target, Activity, Shield, Users, RefreshCcw, Lightbulb, ClipboardList, Megaphone, Share2, Clock, ChevronLeft, ChevronRight, Grid, ChevronDown, ChevronUp, PenTool, Image as ImageIcon, Zap, Brain, Video, MapPin, Gauge, Eye, Sparkles, Check, CheckCircle2, SlidersHorizontal, Flame, Compass, FileUp } from "lucide-react";
import { Popup } from "@/components/ui/Popup";
import { ComboboxInput } from "@/components/ui/combobox-input";
import { useAuth } from "./AuthProvider";
import { SketchModal } from "./designer/SketchModal";
import { GamePhaseSelect, resolvePhaseInfo } from "./GamePhaseSelect";
import { PrincipleSelect } from "./PrincipleSelect";
import { parseGamePhase, GAME_PHASES_DATA, matchesExerciseGamePhase } from "../lib/gamePhases";
import { matchesExercisePrinciple, getPrincipleGroup } from "../lib/principles";
import { SessionDetailModal } from "./SessionDetailModal";
import { ExercisePreviewDialog } from "./ExercisePreviewDialog";
import { PdfViewerEmbed } from "./PdfViewerEmbed";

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
    { bg: "bg-blue-50 hover:bg-blue-100", border: "border-blue-200 hover:border-blue-305", text: "text-blue-800", dot: "bg-blue-500", badge: "bg-blue-100 text-blue-800" },
    { bg: "bg-purple-50 hover:bg-purple-100", border: "border-purple-200 hover:border-purple-305", text: "text-purple-800", dot: "bg-purple-500", badge: "bg-purple-100 text-purple-800" },
    { bg: "bg-amber-50 hover:bg-amber-100", border: "border-amber-200 hover:border-amber-305", text: "text-amber-800", dot: "bg-amber-500", badge: "bg-amber-100 text-amber-800" },
    { bg: "bg-rose-50 hover:bg-rose-100", border: "border-rose-200 hover:border-rose-305", text: "text-rose-800", dot: "bg-rose-500", badge: "bg-rose-100 text-rose-800" },
    { bg: "bg-cyan-50 hover:bg-cyan-100", border: "border-cyan-200 hover:border-cyan-305", text: "text-cyan-800", dot: "bg-cyan-500", badge: "bg-cyan-100 text-cyan-800" },
    { bg: "bg-emerald-50 hover:bg-emerald-100", border: "border-emerald-200 hover:border-emerald-305", text: "text-emerald-800", dot: "bg-emerald-500", badge: "bg-emerald-100 text-emerald-800" },
    { bg: "bg-orange-50 hover:bg-orange-100", border: "border-orange-200 hover:border-orange-305", text: "text-orange-800", dot: "bg-orange-500", badge: "bg-orange-100 text-orange-800" },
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
      "Welche verletzten oder angeschlagenen Spieler gab es?"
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
  const [viewType, setViewType] = useState<"grid" | "calendar" | "week">("calendar");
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
    teamPasswordToSave?: string;
  } | null>(null);
  const [isConflictModalOpen, setIsConflictModalOpen] = useState(false);

  // New Team Password Modal State
  const [isNewTeamPasswordModalOpen, setIsNewTeamPasswordModalOpen] = useState(false);
  const [newTeamPassword, setNewTeamPassword] = useState("");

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
  const [exerciseFilterPlayers, setExerciseFilterPlayers] = useState<string>("all");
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
  const [editPassword, setEditPassword] = useState("");
  const [editError, setEditError] = useState(false);
  const [isEditPasswordModalOpen, setIsEditPasswordModalOpen] = useState(false);
  const [tempSessionId, setTempSessionId] = useState(() => {
    try {
      const saved = localStorage.getItem("training_unit_draft");
      if (saved) {
        return JSON.parse(saved).tempSessionId || "";
      }
    } catch (e) {}
    return "";
  });

  // Save changes to draft on change
  useEffect(() => {
    if (isCreating) {
      const draft = {
        isCreating,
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
      localStorage.setItem("training_unit_draft", JSON.stringify(draft));
    } else {
      localStorage.removeItem("training_unit_draft");
    }
  }, [isCreating, editId, title, date, team, weeklyGoal, gamePhase, learningGoal, principle, dayFunction, methodology, intensity, cognitiveLoad, videoInput, coachTeam, playerCount, pitch, durationMinutes, notes, athleticNotes, goalkeeperNotes, categoryDurations, isManualCategoryTimes, selectedExerciseIds, exerciseNotes, exerciseDurations, exerciseSelectedFrames, exerciseCategories, exerciseSketches, exerciseCanvasStates, exerciseCoaching, exerciseProcedure, tempSessionId, periodizationLink]);

  // Auto-calculate category durations from selected exercises if not manually overridden
  useEffect(() => {
    if (isCreating && !isManualCategoryTimes && exercises.length > 0) {
      const computed = calculateCategoryDurationsFromExercises(selectedExerciseIds, exerciseDurations, exercises, exerciseCategories);
      setCategoryDurations(computed);
    }
  }, [isCreating, isManualCategoryTimes, selectedExerciseIds, exerciseDurations, exercises, exerciseCategories]);

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState(false);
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

  // Ensure tempSessionId is populated when creating
  useEffect(() => {
    if (isCreating && !editId) {
      setTempSessionId("temp_s_" + Date.now().toString());
    }
  }, [isCreating, editId]);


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

  // PDF upload for freetext exercises
  const pdfTargetIdRef = useRef<string | null>(null);
  const hiddenPdfInputRef = useRef<HTMLInputElement>(null);

  const triggerPdfUpload = (id: string) => {
    pdfTargetIdRef.current = id;
    if (hiddenPdfInputRef.current) {
      hiddenPdfInputRef.current.value = "";
      hiddenPdfInputRef.current.click();
    }
  };

  const onPdfFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = pdfTargetIdRef.current;
    if (!file || !targetId) return;

    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setPopupConfig({
        isOpen: true,
        title: "Ungültiges Dateiformat",
        message: "Bitte wähle eine gültige PDF-Datei aus.",
        type: "error",
      });
      return;
    }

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
          message: `Das Dokument "${file.name}" wurde als Skizze für die Freitextübung hinterlegt.`,
          type: "success",
        });
      }
    };
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    if (initialPrefill) {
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
      setNotes(initialPrefill.notes || "");
      setAthleticNotes(initialPrefill.athleticNotes || initialPrefill.athletics || "");
      setGoalkeeperNotes(initialPrefill.goalkeeperNotes || initialPrefill.goalkeeper || "");
      setSelectedExerciseIds([]);
      setExerciseNotes({});
      setExerciseDurations({});
      setExerciseCoaching({});
      setExerciseProcedure({});
      setExpandedExerciseCustomization({});
      setPeriodizationLink(initialPrefill.periodizationLink || null);
      if (initialPrefill.periodizationLink) {
        setOpenedFromPeriodization(true);
      }

      if (onClearPrefill) {
        onClearPrefill();
      }
    }
  }, [initialPrefill]);

  const handleBackToDramaturgy = () => {
    if (onNavigateToPeriodization) {
      onNavigateToPeriodization({
        planId: periodizationLink?.planId,
        weekId: periodizationLink?.weekId
      });
    }
  };

  const loadSessionIntoEditor = (session: TrainingSession) => {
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
    setIsEditPasswordModalOpen(false);
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }, 50);
  };

  useEffect(() => {
    if (!sessionToEditId) return;

    const session = sessions.find(s => s.id === sessionToEditId);
    if (session) {
      loadSessionIntoEditor(session);
      if (onClearEditSessionId) {
        onClearEditSessionId();
      }
      return;
    }

    // Fallback: Fetch directly from database by id if not yet loaded in local state
    getSessionByIdAsync(sessionToEditId).then((fetched) => {
      if (fetched) {
        loadSessionIntoEditor(fetched);
        if (onClearEditSessionId) {
          onClearEditSessionId();
        }
      }
    }).catch(err => console.error("Error loading session to edit:", err));
  }, [sessionToEditId, sessions, exercises]);

  useEffect(() => {
    const unsubscribeSessions = subscribeToSessions((data) => {
      setSessions(data);
    });
    const unsubscribeTeams = subscribeToTeams((data) => {
      setTeams(data);
    });
    const unsubscribeUsers = subscribeToUsers(setAllUsers);

    const unsubscribeEx = subscribeToExercises(setExercises);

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
    if (periodizationLink?.planId) {
      const plan = periodizationPlans.find(p => p.id === periodizationLink.planId);
      if (plan) {
        for (const w of plan.weeks || []) {
          if (periodizationLink.weekId && w.id !== periodizationLink.weekId) continue;
          const day = (w.trainingDays || []).find(d => 
            (periodizationLink.dayId && d.id === periodizationLink.dayId) ||
            (d.date === targetDate)
          );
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

  const performSave = async (
    teamPasswordToSave?: string,
    conflictMode?: 'sync_from_session' | 'sync_from_periodization' | 'skip_sync',
    conflictOverrideState = conflictState
  ) => {
    try {
      if (!editId && team && !teams.find(t => t.name.trim().toLowerCase() === team.trim().toLowerCase())) {
        await saveTeam({ name: team, password: teamPasswordToSave });
      }

      // Automatischen Titel aus Mannschaft & Datum bilden
      const formattedDateForTitle = date
        ? new Date(date + (date.includes("T") ? "" : "T00:00:00")).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
        : "";
      const effectiveTitle = team
        ? `${team} (${formattedDateForTitle || date})`
        : (date ? `Training (${formattedDateForTitle || date})` : "Trainingseinheit");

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
        ...(periodizationLink ? { periodizationLink: { ...periodizationLink, weeklyGoal: weeklyGoal || periodizationLink.weeklyGoal || "" } } : {})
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

      const existingSession = editId ? sessions.find(s => s.id === editId) : null;
      const effectiveLink = periodizationLink || existingSession?.periodizationLink;

      if (editId) {
        await updateSession(editId, sessionPayload);
        if (conflictMode !== 'skip_sync') {
          try {
            await syncSessionToPeriodizationDay(
              effectiveLink,
              sessionPayload,
              editId
            );
          } catch (e) {
            console.error("Fehler beim Synchronisieren mit Wochendramaturgie:", e);
          }
        }
        setPopupConfig({
          isOpen: true,
          title: "Erfolg!",
          message: "Trainingseinheit erfolgreich aktualisiert.",
          type: 'success'
        });
      } else {
        const newSessionId = await saveSession(sessionPayload as any);

        if (effectiveLink && newSessionId) {
          try {
            if (effectiveLink.planId && effectiveLink.weekId && effectiveLink.dayId) {
              await linkSessionToPeriodizationDay(
                effectiveLink.planId,
                effectiveLink.weekId,
                effectiveLink.dayId,
                newSessionId
              );
            }
          } catch (e) {
            console.error("Fehler beim Verknüpfen der Einheit mit der Periodisierung:", e);
          }
        }

        if (conflictMode !== 'skip_sync') {
          try {
            await syncSessionToPeriodizationDay(
              effectiveLink,
              sessionPayload,
              newSessionId
            );
          } catch (e) {
            console.error("Fehler beim Synchronisieren mit Wochendramaturgie:", e);
          }
        }

        setPopupConfig({
          isOpen: true,
          title: "Erfolg!",
          message: "Trainingseinheit erfolgreich gespeichert.",
          type: 'success'
        });
      }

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
    } catch (error) {
      console.error("Fehler beim Speichern:", error);
      setPopupConfig({
        isOpen: true,
        title: "Fehler",
        message: "Es gab einen Fehler beim Speichern der Einheit.",
        type: 'error'
      });
    }
  };

  const handleSave = async (forceBypassConflictCheck = false) => {
    if (!date) {
      setPopupConfig({
        isOpen: true,
        title: "Fehlendes Datum",
        message: "Bitte wähle ein Datum für die Trainingseinheit aus.",
        type: 'error'
      });
      return;
    }

    if (!editId && team && !teams.find(t => t.name.trim().toLowerCase() === team.trim().toLowerCase())) {
      setNewTeamPassword("");
      setIsNewTeamPasswordModalOpen(true);
      return;
    }

    // Check for conflicts with Wochendramaturgie
    if (!forceBypassConflictCheck) {
      const matched = findMatchingPeriodizationDay();
      if (matched) {
        const detectedConflicts: { field: string; label: string; sessionValue: string; periodizationValue: string }[] = [];

        // 1. Tagesschwerpunkt / Lernziel
        const sessGoal = (learningGoal || "").trim();
        const planGoal = (matched.day.learningGoal || matched.day.dailyGoal || matched.day.focus || "").trim();
        if (sessGoal && planGoal && sessGoal !== planGoal) {
          detectedConflicts.push({
            field: "learningGoal",
            label: "Tagesschwerpunkt / Lernziel",
            sessionValue: sessGoal,
            periodizationValue: planGoal
          });
        }

        // 2. Trainingsfunktion
        const sessFunc = (dayFunction || "").trim();
        const planFunc = (matched.day.dayFunction || "").trim();
        if (sessFunc && planFunc && sessFunc !== planFunc) {
          detectedConflicts.push({
            field: "dayFunction",
            label: "Trainingsfunktion",
            sessionValue: sessFunc,
            periodizationValue: planFunc
          });
        }

        // 3. Spielphase
        const sessPhase = (gamePhase || "").trim();
        const planPhase = (matched.day.gamePhase || "").trim();
        if (sessPhase && planPhase && sessPhase !== planPhase) {
          detectedConflicts.push({
            field: "gamePhase",
            label: "Spielphase",
            sessionValue: sessPhase,
            periodizationValue: planPhase
          });
        }

        // 4. Taktisches Prinzip
        const sessPrin = (principle || "").trim();
        const planPrin = (matched.day.principle || "").trim();
        if (sessPrin && planPrin && sessPrin !== planPrin) {
          detectedConflicts.push({
            field: "principle",
            label: "Taktisches Prinzip",
            sessionValue: sessPrin,
            periodizationValue: planPrin
          });
        }

        // 5. Belastungsintensität
        const sessInt = (intensity || "").trim();
        const planInt = (matched.day.intensity || "").trim();
        if (sessInt && planInt && sessInt !== planInt) {
          detectedConflicts.push({
            field: "intensity",
            label: "Belastungssteuerung",
            sessionValue: sessInt,
            periodizationValue: planInt
          });
        }

        // 6. Dauer
        const sessDur = Number(durationMinutes) || 90;
        const planDur = Number(matched.day.durationMinutes) || 90;
        if (matched.day.durationMinutes !== undefined && sessDur !== planDur) {
          detectedConflicts.push({
            field: "durationMinutes",
            label: "Dauer (Minuten)",
            sessionValue: `${sessDur} Min.`,
            periodizationValue: `${planDur} Min.`
          });
        }

        // 7. Ruhetag (Frei / Pause) Schutz
        if (matched.day.type === "rest") {
          detectedConflicts.push({
            field: "type",
            label: "Tagestyp (Wochendramaturgie)",
            sessionValue: "Trainingseinheit geplant",
            periodizationValue: "Ruhetag / Frei (Pause)"
          });
        }

        if (detectedConflicts.length > 0) {
          setConflictState({
            plan: matched.plan,
            week: matched.week,
            day: matched.day,
            conflicts: detectedConflicts
          });
          setIsConflictModalOpen(true);
          return;
        }
      }
    }

    await performSave();
  };

  const handleCancel = () => {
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
  };

  const confirmNewTeamPassword = async () => {
    setIsNewTeamPasswordModalOpen(false);
    await performSave(newTeamPassword);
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
      await deleteSession(deleteId);
      setDeleteId(null);
      setDeletePassword("");
      setDeleteError(false);
      setDeleteErrorMsg("");
    } catch (error: any) {
      console.error("Error deleting session:", error);
      setDeleteErrorMsg("Fehler beim Löschen der Einheit.");
    }
  };

  const handleEditClick = (session: TrainingSession) => {
    loadSessionIntoEditor(session);
  };

  const confirmEditPassword = () => {
    const session = sessions.find(s => s.id === editId);
    if (!session) return;

    let expectedPassword = "1912";
    if (session.password) {
      expectedPassword = session.password;
    } else if (session.team) {
      const teamObj = teams.find(t => t.name?.trim().toLowerCase() === session.team?.trim().toLowerCase());
      if (teamObj && teamObj.password) {
        expectedPassword = teamObj.password;
      }
    }

    if (editPassword.trim() === expectedPassword.trim() || isSuperuser || isAdmin) {
      loadSessionIntoEditor(session);
    } else {
      setEditError(true);
    }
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
    const matchesPlayers = exerciseFilterPlayers && exerciseFilterPlayers !== "all" ? ex.players?.trim() === exerciseFilterPlayers : true;
    const matchesPrinciple = matchesExercisePrinciple(ex.principle, exerciseFilterPrinciples);

    return matchesSearch && matchesGamePhase && matchesCategory && matchesPhase && matchesGoal && matchesType && matchesPlayers && matchesPrinciple;
  });

  const uniqueCategories = Array.from(new Set(exercises.map(e => (e as any).category?.trim()).filter(Boolean))) as string[];
  const uniquePhases = Array.from(new Set(exercises.map(e => e.phase?.trim()).filter(Boolean))) as string[];
  const uniqueGoals = Array.from(new Set(exercises.flatMap(e => Array.isArray(e.goal) ? e.goal : (e.goal ? [e.goal] : [])))).filter(Boolean) as string[];
  const uniqueTypes = Array.from(new Set(exercises.map(e => e.type?.trim()).filter(Boolean))) as string[];
  const uniquePlayers = Array.from(new Set(exercises.map(e => e.players?.trim()).filter(Boolean))) as string[];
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
          reasons.push({ label: "Ziel", text: matchedWord, color: "bg-indigo-100 text-indigo-800 border-indigo-200" });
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
      return <div className="text-center text-slate-500 py-8 font-bold italic">Übung nicht gefunden.</div>;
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
                    <div className="text-xs font-bold text-blue-600 uppercase tracking-wider">Gruppe {splitIdx + 1} (Freitext)</div>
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
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded-full text-[10px] font-medium border border-slate-200">
                            {getCategoryLabel(selectedSession.exerciseCategories[splitId])}
                          </span>
                        ) : null}
                        <span className="px-2 py-0.5 bg-blue-100 text-blue-600 rounded-full text-[10px] font-medium">Freitext</span>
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
                        <div className="rounded-lg overflow-hidden border border-slate-200 bg-white p-2 flex justify-center">
                          <img src={sketchOrPdf} alt="Skizze" className="max-h-40 object-contain rounded" />
                        </div>
                      )
                    )}
                    <div className="grid grid-cols-2 gap-4 text-xs font-mono mt-auto">
                      {selectedSession?.exerciseDurations?.[splitId] ? (
                        <div>
                          <span className="text-slate-500 block text-[10px] font-semibold uppercase">Dauer</span>
                          <span className="font-medium">{selectedSession.exerciseDurations[splitId]} Min.</span>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              }
              const ex = exercises.find(e => e.id === splitId);
              if (!ex) return (
                <div key={splitIdx} className="md:w-1/2 p-6 flex items-center justify-center text-slate-400 italic border rounded-xl border-dashed">
                  Gruppe {splitIdx + 1}: Keine Übung zugewiesen
                </div>
              );
              return (
                <div key={splitIdx} className="md:w-1/2 flex flex-col space-y-4 border border-slate-200 rounded-xl p-4 bg-white">
                  <div className="text-xs font-bold text-emerald-600 uppercase tracking-wider">Gruppe {splitIdx + 1}</div>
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
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-full text-[10px] font-medium">{ex.phase}</span>
                  </div>
                  {selectedSession?.exerciseSketches?.[splitId] ? (
                    <div className="flex justify-center">
                      <div className="rounded-lg overflow-hidden border border-blue-200 bg-blue-50/50 p-2 inline-flex flex-col items-center">
                        <span className="text-[10px] font-bold text-blue-600 mb-1 flex items-center gap-1">
                          <PenTool size={11} /> Abgewandelte Skizze (Einheit)
                        </span>
                        <img src={selectedSession.exerciseSketches[splitId]} alt={ex.name} className="max-w-full max-h-[150px] object-contain rounded" />
                      </div>
                    </div>
                  ) : ex.frames && ex.frames.length > 0 ? (
                    <div className="flex gap-2 overflow-x-auto pb-2 snap-x">
                      {ex.frames.map((frame, fIdx) => (
                        <div key={fIdx} className="flex-shrink-0 w-full flex justify-center snap-center relative">
                          <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex relative">
                            <span className="absolute top-1 left-2 text-[10px] font-bold text-slate-400">Bild {fIdx + 1}</span>
                            <img src={frame.imageCropped || frame.image} alt={`${ex.name} - Bild ${fIdx + 1}`} className="max-w-full max-h-[150px] object-contain" referrerPolicy="no-referrer" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : ex.image ? (
                    <div className="flex justify-center">
                      <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex">
                        <img src={ex.imageCropped || ex.image} alt={ex.name} className="max-w-full max-h-[150px] object-contain" referrerPolicy="no-referrer" />
                      </div>
                    </div>
                  ) : null}
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    {ex.players && (
                      <div>
                        <span className="text-slate-500 block text-[10px] font-semibold uppercase">Spieler</span>
                        <span className="font-medium">{ex.players}</span>
                      </div>
                    )}
                    {ex.type && (
                      <div>
                        <span className="text-slate-500 block text-[10px] font-semibold uppercase">Typ</span>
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
                              <span className="text-slate-500 block text-[10px] font-semibold uppercase">Ablauf</span>
                              {isCustomProcedure && (
                                <span className="text-[9px] font-bold text-purple-700 bg-purple-100 px-1.5 py-0.5 rounded">Angepasst</span>
                              )}
                            </div>
                            <p className="whitespace-pre-wrap text-slate-700 text-xs leading-relaxed">{effectiveProcedure}</p>
                          </div>
                        )}
                        {effectiveCoaching && (
                          <div>
                            <div className="flex items-center justify-between mb-0.5">
                              <span className="text-slate-500 block text-[10px] font-semibold uppercase">Coachingpunkte</span>
                              {isCustomCoaching && (
                                <span className="text-[9px] font-bold text-purple-700 bg-purple-100 px-1.5 py-0.5 rounded">Angepasst</span>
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
                <FileText className="w-4 h-4 text-indigo-500" /> Notizen für diese Übung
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
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><FileText className="w-4 h-4 text-slate-400" /> Übungsbeschreibung (Freitext)</span>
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
                        <img src={sketchOrPdf} alt="Skizze" className="max-h-64 object-contain rounded-lg" />
                      </div>
                    )
                  )}
                  {selectedSession?.exerciseDurations?.[exId] ? (
                    <div className="flex flex-col gap-1 p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5"><Clock className="w-4 h-4 text-slate-400" /> Dauer</span>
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
    if (!ex) return <div className="text-center text-slate-500 mt-10">Übung nicht gefunden</div>;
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
                      <span className="absolute top-1 left-2 text-[10px] font-bold text-slate-400">Bild {fIdx + 1}</span>
                      <img src={frame.imageCropped || frame.image} alt={`${ex.name} - Bild ${fIdx + 1}`} className="max-w-full max-h-[180px] object-contain" referrerPolicy="no-referrer" />
                    </div>
                  </div>
                ))}
              </div>
            ) : ex.image ? (
              <div className="lg:w-1/2 shrink-0 flex justify-center w-full">
                <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 p-2 inline-flex">
                  <img src={ex.imageCropped || ex.image} alt={ex.name} className="max-w-full max-h-[180px] object-contain" referrerPolicy="no-referrer" />
                </div>
              </div>
            ) : null}

            {/* Right Column: Details Grid */}
            <div className={(ex.frames && ex.frames.length > 0) || ex.image ? "lg:w-1/2 w-full" : "w-full"}>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {ex.goal && (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1"><Target className="w-3.5 h-3.5" /> Trainingsziel</span>
                    <span className="font-medium text-slate-900">{ex.goal}</span>
                  </div>
                )}
                {ex.type && (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1"><Activity className="w-3.5 h-3.5" /> Trainingstyp</span>
                    <span className="font-medium text-slate-900">{ex.type}</span>
                  </div>
                )}
                {ex.players && (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1"><Users className="w-3.5 h-3.5" /> Spieleranzahl</span>
                    <span className="font-medium text-slate-900">{ex.players}</span>
                  </div>
                )}
                {ex.phase && (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1"><RefreshCcw className="w-3.5 h-3.5" /> Trainingsphase</span>
                    <span className="font-medium text-slate-900">{ex.phase}</span>
                  </div>
                )}
                {selectedSession?.exerciseDurations?.[exId] ? (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Dauer</span>
                    <span className="font-medium text-slate-900">{selectedSession.exerciseDurations[exId]} Min.</span>
                  </div>
                ) : null}
                {ex.principle && (
                  <div className="flex flex-col gap-1 p-2.5 bg-slate-50 rounded-lg border border-slate-100 col-span-2">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1"><Lightbulb className="w-3.5 h-3.5" /> Prinzip</span>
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
                          <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center"><ClipboardList className="w-3 h-3" /></div>
                          Ablauf
                        </h3>
                        {isCustomProcedure && (
                          <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full">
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
                          <span className="text-[10px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full">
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
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-emerald-600" /> Geplante Brutto Trainingszeit
          </h3>
          <span className="text-xs font-extrabold bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">
            Gesamt: {totalCd} Min.
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="bg-amber-50/80 border border-amber-200/80 rounded-xl p-2.5 flex justify-between items-center shadow-sm">
            <span className="font-semibold text-amber-900">🔥 Aufwärmen</span>
            <span className="font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">{cd.aufwaermen || 0} Min.</span>
          </div>
          <div className="bg-teal-50/80 border border-teal-200/80 rounded-xl p-2.5 flex justify-between items-center shadow-sm">
            <span className="font-semibold text-teal-900">🏃 Athletik</span>
            <span className="font-bold text-teal-800 bg-teal-100 px-2 py-0.5 rounded-md">{cd.athletik || 0} Min.</span>
          </div>
          <div className="bg-blue-50/80 border border-blue-200/80 rounded-xl p-2.5 flex justify-between items-center shadow-sm">
            <span className="font-semibold text-blue-900">⚽ Spielen</span>
            <span className="font-bold text-blue-800 bg-blue-100 px-2 py-0.5 rounded-md">{cd.spielen || 0} Min.</span>
          </div>
          <div className="bg-indigo-50/80 border border-indigo-200/80 rounded-xl p-2.5 flex justify-between items-center shadow-sm">
            <span className="font-semibold text-indigo-900">🎯 Üben</span>
            <span className="font-bold text-indigo-800 bg-indigo-100 px-2 py-0.5 rounded-md">{cd.ueben || 0} Min.</span>
          </div>
        </div>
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

  return (
    <div className="space-y-8">
      <Popup
        isOpen={popupConfig.isOpen}
        onClose={() => setPopupConfig(prev => ({ ...prev, isOpen: false }))}
        title={popupConfig.title}
        message={popupConfig.message}
        type={popupConfig.type}
      />

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Trainingseinheiten</h2>
          <p className="text-muted-foreground">Plane deine Trainings und kombiniere Übungen.</p>
        </div>
        {!isCreating && (
          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto flex-wrap items-center">
            <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setViewType("grid")}
                className={`px-3 py-1.5 text-xs rounded-md transition-all gap-1 h-8 cursor-pointer ${viewType === "grid" ? "bg-white text-slate-900 shadow-sm font-semibold" : "text-slate-500 hover:text-slate-800"}`}
              >
                <Grid size={14} /> Liste
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setViewType("week")}
                className={`px-3 py-1.5 text-xs rounded-md transition-all gap-1 h-8 cursor-pointer ${viewType === "week" ? "bg-white text-slate-900 shadow-sm font-semibold" : "text-slate-500 hover:text-slate-800"}`}
              >
                <Calendar size={14} /> Woche
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setViewType("calendar")}
                className={`px-3 py-1.5 text-xs rounded-md transition-all gap-1 h-8 cursor-pointer ${viewType === "calendar" ? "bg-white text-slate-900 shadow-sm font-semibold" : "text-slate-500 hover:text-slate-800"}`}
              >
                <Calendar size={14} /> Monat
              </Button>
            </div>

            <div className="relative" ref={teamDropdownRef}>
              <button
                type="button"
                onClick={() => setIsTeamDropdownOpen(!isTeamDropdownOpen)}
                className="flex items-center justify-between gap-2 px-3 py-2 border border-slate-200 rounded-md text-sm bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-700 w-full sm:w-[180px] md:w-[200px] select-none cursor-pointer h-[38px]"
              >
                <span className="truncate">
                  {filterTeams.length === 0
                    ? "Alle Mannschaften"
                    : filterTeams.length === 1
                    ? filterTeams[0]
                    : `${filterTeams.length} Mannschaften`}
                </span>
                <ChevronDown className={`w-4 h-4 text-slate-450 transition-transform shrink-0 ${isTeamDropdownOpen ? "rotate-180" : ""}`} />
              </button>

              {isTeamDropdownOpen && (
                <div id="team-filter-dropdown" className="absolute left-0 mt-1 z-50 w-64 max-w-[calc(100vw-24px)] bg-white border border-slate-200 rounded-lg shadow-lg py-1.5 max-h-60 overflow-y-auto">
                  <div className="px-3 py-1.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/50">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Mannschaften</span>
                    <button
                      type="button"
                      onClick={() => setFilterTeams([])}
                      className="text-[10px] font-bold text-emerald-600 hover:text-emerald-700 transition"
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
                          className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-md hover:bg-slate-50 text-sm font-medium cursor-pointer select-none transition-colors w-full"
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
                            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                          />
                          <span className="truncate text-slate-700">{teamName}</span>
                        </label>
                      );
                    })}
                    {uniqueTeams.length === 0 && (
                      <div className="text-center py-4 text-xs text-slate-400 italic">Keine Mannschaften vorhanden</div>
                    )}
                  </div>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Input
                type="date"
                className="w-full sm:w-auto"
                value={filterStartDate}
                onChange={(e) => setFilterStartDate(e.target.value)}
                title="Startdatum"
              />
              <span className="text-slate-400">-</span>
              <Input
                type="date"
                className="w-full sm:w-auto"
                value={filterEndDate}
                onChange={(e) => setFilterEndDate(e.target.value)}
                title="Enddatum"
              />
            </div>
            <Button onClick={() => setIsCreating(true)} className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 w-full sm:w-auto">
              <Plus size={16} /> Neue Einheit planen
            </Button>
          </div>
        )}
      </div>

      {isCreating && !periodizationLink && (openedFromPeriodization || onNavigateToPeriodization) && (
        <div className="flex items-center justify-between gap-3 mb-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleBackToDramaturgy}
            className="gap-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 hover:text-slate-900 border-slate-300 shadow-2xs rounded-xl cursor-pointer h-9 px-3.5"
            id="btn-back-to-wochendramaturgie-top"
          >
            <ChevronLeft className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Zurück zur Wochendramaturgie</span>
          </Button>
        </div>
      )}

      {isCreating ? (
        <Card className="border-emerald-200 shadow-md">
          <CardHeader className="bg-emerald-50/50 border-b border-emerald-100 pb-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <CardTitle className="text-xl text-emerald-900">
                  {editId ? "Trainingseinheit bearbeiten" : "Neue Trainingseinheit"}
                </CardTitle>
                <CardDescription>
                  {editId ? "Details und Übungen anpassen" : "Neue Einheit planen und mit Übungen belegen"}
                </CardDescription>
              </div>
              <div className="flex items-center gap-2 self-end sm:self-center">
                <Button variant="ghost" size="icon" onClick={handleCancel} title="Schließen" className="cursor-pointer">
                  <X className="w-5 h-5 text-slate-500" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6 pt-6">
            {periodizationLink && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-950 p-3.5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-semibold shadow-xs">
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    Vorbefüllt aus Periodisierungsplan (<strong className="font-extrabold text-emerald-800">KW {periodizationLink.calendarWeek || periodizationLink.weekNumber} • {periodizationLink.dayName}</strong>). Nach dem Speichern wird die Einheit automatisch im Plan verknüpft.
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    className="h-7 text-xs bg-emerald-700 hover:bg-emerald-800 text-white font-bold gap-1.5 cursor-pointer rounded-xl shadow-2xs"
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
                    className="h-7 text-[11px] text-emerald-700 hover:text-emerald-900 font-extrabold cursor-pointer hover:bg-emerald-100/60 rounded-xl"
                    onClick={() => setPeriodizationLink(null)}
                  >
                    Verknüpfung auflösen
                  </Button>
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5 font-bold text-slate-800">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  Datum der Einheit *
                </Label>
                <Input type="date" value={date} onChange={e => setDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5 font-bold text-slate-800">
                  <Users className="w-4 h-4 text-blue-600" />
                  Mannschaft
                </Label>
                <ComboboxInput
                  options={uniqueTeams}
                  value={team}
                  onValueChange={setTeam}
                  placeholder="z.B. U19 (Mannschaft wählen oder eingeben...)"
                />
              </div>
            </div>

            {/* SPIELPHASE & PRINZIPIEN */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5 font-bold text-slate-800">
                  <RefreshCcw className="w-4 h-4 text-emerald-600" />
                  Spielphase & Unterphasen
                </Label>
                <GamePhaseSelect
                  multiple
                  value={gamePhase}
                  onChange={setGamePhase}
                  placeholder="Spielphase & Unterphasen wählen..."
                />
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-1.5 font-bold text-slate-800">
                  <Target className="w-4 h-4 text-blue-600" />
                  Prinzipien (4 Spielphasen)
                </Label>
                <PrincipleSelect
                  multiple
                  value={principle}
                  onChange={setPrinciple}
                  placeholder="Taktische Prinzipien nach Spielphasen wählen..."
                />
              </div>
            </div>

            {/* WOCHENDRAMATURGIE & METHODIK BOX */}
            <div className="bg-slate-50/70 p-4 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-emerald-600" /> Wochendramaturgie & Methodik
                </Label>
                <span className="text-[11px] text-slate-500">Synchronisiert mit dem Periodisierungsplan</span>
              </div>

              {/* ÜBERGEORDNETES ZIEL DER WOCHE */}
              <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-emerald-200 shadow-xs bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/30 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-emerald-600 text-white text-xs font-black shadow-xs">
                      🎯
                    </span>
                    <div>
                      <Label className="text-xs font-black uppercase tracking-wider text-emerald-950 flex items-center gap-1.5">
                        Übergeordnetes Ziel der Woche
                      </Label>
                      <p className="text-[11px] font-medium text-emerald-700/90">
                        Strategischer Wochenschwerpunkt & Leitlinie dieser Trainingswoche
                      </p>
                    </div>
                  </div>
                  {(periodizationLink?.calendarWeek || periodizationLink?.weekNumber) && (
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200/80">
                      KW {periodizationLink.calendarWeek || periodizationLink.weekNumber}
                      {periodizationLink.dayName ? ` • ${periodizationLink.dayName}` : ""}
                    </span>
                  )}
                </div>

                <Textarea
                  value={weeklyGoal}
                  onChange={e => setWeeklyGoal(e.target.value)}
                  placeholder="Ziel der Woche eingeben oder aus dem Periodisierungsplan synchronisieren..."
                  className="min-h-[58px] text-xs sm:text-sm font-semibold text-slate-800 bg-white/95 border-emerald-200/80 focus-visible:ring-emerald-500 leading-relaxed resize-y w-full whitespace-pre-wrap break-words"
                  rows={2}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5 bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
                  <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    📋 Tagesfunktion
                  </Label>
                  <Input
                    value={dayFunction}
                    onChange={e => setDayFunction(e.target.value)}
                    placeholder="z.B. Belastungserhalt, Regeneration..."
                    className="h-8 text-xs"
                  />
                </div>

                <div className="space-y-1.5 bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
                  <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    ⚙️ Methodik
                  </Label>
                  <Input
                    value={methodology}
                    onChange={e => setMethodology(e.target.value)}
                    placeholder="z.B. Spielformen, Rondo, Taktik..."
                    className="h-8 text-xs"
                  />
                </div>

                <div className="space-y-1.5 bg-white p-3 rounded-xl border border-slate-200 shadow-xs">
                  <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-emerald-600" /> Dauer (Minuten)
                  </Label>
                  <Input
                    type="number"
                    min="1"
                    value={durationMinutes}
                    onChange={e => setDurationMinutes(e.target.value ? parseInt(e.target.value) || 0 : "")}
                    placeholder="90"
                    className="h-8 text-xs font-semibold"
                  />
                </div>
              </div>

              {/* RAHMENBEDINGUNGEN & BELASTUNG */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
                <div className="space-y-1 bg-white p-2.5 rounded-xl border border-slate-200">
                  <Label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    <Zap className="w-3 h-3 text-amber-500" /> Intensität
                  </Label>
                  <select
                    value={intensity}
                    onChange={e => setIntensity(e.target.value)}
                    className="w-full h-7 px-2 border border-slate-200 rounded-md text-xs bg-white text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    <option value="Low">Low (Gering)</option>
                    <option value="Medium">Medium (Mittel)</option>
                    <option value="High">High (Hoch)</option>
                    <option value="Recovery">Recovery (Reg.)</option>
                  </select>
                </div>

                <div className="space-y-1 bg-white p-2.5 rounded-xl border border-slate-200">
                  <Label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    <Brain className="w-3 h-3 text-purple-500" /> Kogn. Belastung
                  </Label>
                  <Input
                    value={cognitiveLoad}
                    onChange={e => setCognitiveLoad(e.target.value)}
                    placeholder="Mittel / Hoch"
                    className="h-7 text-xs"
                  />
                </div>

                <div className="space-y-1 bg-white p-2.5 rounded-xl border border-slate-200">
                  <Label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-red-500" /> Platz
                  </Label>
                  <Input
                    value={pitch}
                    onChange={e => setPitch(e.target.value)}
                    placeholder="Rasen / Kura"
                    className="h-7 text-xs"
                  />
                </div>

                <div className="space-y-1 bg-white p-2.5 rounded-xl border border-slate-200">
                  <Label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    <Users className="w-3 h-3 text-blue-500" /> Spieleranzahl
                  </Label>
                  <Input
                    value={playerCount}
                    onChange={e => setPlayerCount(e.target.value)}
                    placeholder="z.B. 18+2"
                    className="h-7 text-xs"
                  />
                </div>

                <div className="space-y-1 bg-white p-2.5 rounded-xl border border-slate-200">
                  <Label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    <Video className="w-3 h-3 text-indigo-500" /> Video-Input
                  </Label>
                  <Input
                    value={videoInput}
                    onChange={e => setVideoInput(e.target.value)}
                    placeholder="Thema / Dauer..."
                    className="h-7 text-xs"
                  />
                </div>

                <div className="space-y-1 bg-white p-2.5 rounded-xl border border-slate-200">
                  <Label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                    👥 Trainer-Team
                  </Label>
                  <Input
                    value={coachTeam}
                    onChange={e => setCoachTeam(e.target.value)}
                    placeholder="Trainerbesetzung..."
                    className="h-7 text-xs"
                  />
                </div>
              </div>

              {/* LERNZIEL DES TRAININGS - genau wie Wochenziel, unter den Infos */}
              <div className="bg-white p-3.5 sm:p-4 rounded-xl border border-emerald-200 shadow-xs bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/30 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-emerald-600 text-white text-xs font-black shadow-xs">
                      🎯
                    </span>
                    <div>
                      <Label className="text-xs font-black uppercase tracking-wider text-emerald-950 flex items-center gap-1.5">
                        Lernziel des Trainings
                      </Label>
                      <p className="text-[11px] font-medium text-emerald-700/90">
                        Konkreter Trainingsschwerpunkt, Verhaltensziele & Coachingpunkte dieser Einheit
                      </p>
                    </div>
                  </div>
                </div>

                <Textarea
                  value={learningGoal}
                  onChange={e => setLearningGoal(e.target.value)}
                  placeholder="z. B. Die Spieler erzeugen sofortigen Balldruck, indem sie den Ballführenden direkt anlaufen, wenn sie den Ball verlieren..."
                  className="min-h-[58px] text-xs sm:text-sm font-semibold text-slate-800 bg-white/95 border-emerald-200/80 focus-visible:ring-emerald-500 leading-relaxed resize-y w-full whitespace-pre-wrap break-words"
                  rows={2}
                />

                {/* Formulierungshilfe / Schablone */}
                <div className="bg-white/90 p-2.5 rounded-lg border border-emerald-200/80 text-[11px] text-slate-700 leading-relaxed shadow-2xs space-y-1">
                  <div className="font-semibold text-emerald-900 flex items-center gap-1">
                    <span>💡</span>
                    <span>Formulierungsschablone:</span>
                    <span className="font-normal text-slate-800">
                      „Die Spieler <strong className="text-blue-700">[Handlung]</strong>, indem sie <strong className="text-emerald-700">[beobachtbares Verhalten]</strong> in <strong className="text-amber-700">[konkreter Spielsituation]</strong> umsetzen.“
                    </span>
                  </div>
                  <div className="text-[10.5px] text-slate-600 flex flex-wrap gap-x-2 pt-0.5 border-t border-slate-100">
                    <span className="font-semibold text-slate-700">Beispiel:</span>
                    <span><em>„Die Spieler schaffen Anspielmöglichkeiten, indem sie sich aus dem Deckungsschatten lösen, wenn der Ballführende unter Druck gerät.“</em></span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Notizen / Schwerpunkte</Label>
              <Textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Was ist das Hauptziel dieser Einheit? Worauf soll besonders geachtet werden?"
                className="min-h-[90px]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label>Athletiktraining</Label>
                <Input
                  value={athleticNotes}
                  onChange={e => setAthleticNotes(e.target.value)}
                  placeholder="Inhalte oder Anmerkungen zum Athletiktraining..."
                />
              </div>
              <div className="space-y-2">
                <Label>Torwarttraining</Label>
                <Input
                  value={goalkeeperNotes}
                  onChange={e => setGoalkeeperNotes(e.target.value)}
                  placeholder="Inhalte oder Anmerkungen zum Torwarttraining..."
                />
              </div>
            </div>

            {/* GEPLANTE BRUTTO TRAININGSZEITEN IN KATEGORIEN */}
            <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <Label className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-emerald-600" /> Geplante Brutto Trainingszeit (in Min.)
                  </Label>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Wird automatisch aus den Übungen des Trainingsplans berechnet – kann hier individuell bearbeitet werden.
                  </p>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <span className="text-xs font-extrabold bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-full border border-emerald-200">
                    Gesamt: {(Number(categoryDurations.aufwaermen || 0) + Number(categoryDurations.athletik || 0) + Number(categoryDurations.spielen || 0) + Number(categoryDurations.ueben || 0))} Min.
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5 text-xs gap-1 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 border-slate-200 hover:border-emerald-300 transition-all bg-white"
                    onClick={() => {
                      setIsManualCategoryTimes(false);
                      const computed = calculateCategoryDurationsFromExercises(selectedExerciseIds, exerciseDurations, exercises, exerciseCategories);
                      setCategoryDurations(computed);
                    }}
                    title="Zeiten aus den aktuellen Übungen neu berechnen"
                  >
                    <RefreshCcw className="w-3.5 h-3.5" /> Aus Übungen berechnen
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div className="space-y-1.5 bg-white p-3 rounded-xl border border-amber-200/60 shadow-sm">
                  <Label className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                    🔥 Aufwärmen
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
                      className="pr-12 font-semibold text-slate-800 h-9"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-medium">Min.</span>
                  </div>
                </div>

                <div className="space-y-1.5 bg-white p-3 rounded-xl border border-teal-200/60 shadow-sm">
                  <Label className="text-xs font-bold text-teal-900 flex items-center gap-1.5">
                    🏃 Athletik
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
                      className="pr-12 font-semibold text-slate-800 h-9"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-medium">Min.</span>
                  </div>
                </div>

                <div className="space-y-1.5 bg-white p-3 rounded-xl border border-blue-200/60 shadow-sm">
                  <Label className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                    ⚽ Spielen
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
                      className="pr-12 font-semibold text-slate-800 h-9"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-medium">Min.</span>
                  </div>
                </div>

                <div className="space-y-1.5 bg-white p-3 rounded-xl border border-indigo-200/60 shadow-sm">
                  <Label className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                    🎯 Üben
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
                      className="pr-12 font-semibold text-slate-800 h-9"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-medium">Min.</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <Label className="text-base">Ausgewählte Übungen</Label>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" className="gap-2" onClick={() => setSelectedExerciseIds(prev => [...prev, ["", ""]])}>
                    <Users size={14} /> Gruppen-Split
                  </Button>
                  <Button variant="outline" size="sm" className="gap-2 text-blue-600 border-blue-200 hover:bg-blue-50" onClick={() => {
                    const newId = createNewFreetextId();
                    setSelectedExerciseIds(prev => [...prev, newId]);
                    setExerciseCategories(prev => ({ ...prev, [newId]: 'ueben' }));
                  }}>
                    <FileText size={14} /> Freitext hinzufügen
                  </Button>
                  <Dialog open={isExerciseModalOpen} onOpenChange={setIsExerciseModalOpen}>
                    <DialogTrigger render={<Button variant="outline" size="sm" className="gap-2" />}>
                      <Plus size={14} /> Übung hinzufügen
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[94vw] md:max-w-[90vw] lg:max-w-[85vw] xl:max-w-6xl w-[95vw] h-[92vh] max-h-[92vh] flex flex-col overflow-hidden p-0 rounded-2xl">
                      {/* Header */}
                      <div className="p-4 sm:p-5 border-b border-slate-100 bg-white shrink-0">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <DialogTitle className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
                              Übung zur Einheit hinzufügen
                              {splitTarget && (
                                <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-semibold">
                                  Gruppe {splitTarget.splitIdx + 1}
                                </span>
                              )}
                            </DialogTitle>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Nutze smarte Empfehlungen passend zu deiner Einheit oder wähle aus deiner gesamten Sammlung.
                            </p>
                          </div>

                          {/* Tabs */}
                          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200 shrink-0 self-start sm:self-auto sm:mr-8">
                            <button
                              type="button"
                              onClick={() => setModalActiveTab("recommended")}
                              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                                modalActiveTab === "recommended"
                                  ? "bg-white text-emerald-700 shadow-xs border border-slate-200/60"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                              <span>Smarte Empfehlungen</span>
                              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${modalActiveTab === "recommended" ? "bg-emerald-100 text-emerald-800 font-extrabold" : "bg-slate-200 text-slate-600"}`}>
                                {scoredRecommendedExercises.length}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setModalActiveTab("all")}
                              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                                modalActiveTab === "all"
                                  ? "bg-white text-slate-900 shadow-xs border border-slate-200/60"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              <span>Alle Übungen</span>
                              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${modalActiveTab === "all" ? "bg-slate-900 text-white font-extrabold" : "bg-slate-200 text-slate-600"}`}>
                                {filteredExercises.length}
                              </span>
                            </button>
                          </div>
                        </div>

                        {/* Search & Context Controls */}
                        <div className="mt-3 flex flex-col gap-2">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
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
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          {modalActiveTab === "recommended" ? (
                            <div className="flex flex-col gap-2 pt-1">
                              {hasActiveSessionCriteria && (
                                <div className="flex flex-wrap items-center gap-2 text-xs bg-emerald-50/70 border border-emerald-200/80 rounded-xl px-3 py-2">
                                  <span className="font-bold text-emerald-900 flex items-center gap-1 shrink-0">
                                    <Target className="w-3.5 h-3.5 text-emerald-600" />
                                    Fokus dieser Einheit:
                                  </span>
                                  {gamePhase && (
                                    <span className="inline-flex items-center gap-1 bg-white border border-emerald-200 text-emerald-800 px-2 py-0.5 rounded-md font-medium text-[11px] shadow-2xs">
                                      <span className="text-emerald-500 font-bold">Phase:</span> {gamePhase}
                                    </span>
                                  )}
                                  {principle && (
                                    <span className="inline-flex items-center gap-1 bg-white border border-emerald-200 text-emerald-800 px-2 py-0.5 rounded-md font-medium text-[11px] shadow-2xs">
                                      <span className="text-emerald-500 font-bold">Prinzip:</span> {principle}
                                    </span>
                                  )}
                                  {(learningGoal || weeklyGoal) && (
                                    <span className="inline-flex items-center gap-1 bg-white border border-emerald-200 text-emerald-800 px-2 py-0.5 rounded-md font-medium text-[11px] shadow-2xs">
                                      <span className="text-emerald-500 font-bold">Ziel:</span> {learningGoal || weeklyGoal}
                                    </span>
                                  )}
                                  {dayFunction && (
                                    <span className="inline-flex items-center gap-1 bg-white border border-emerald-200 text-emerald-800 px-2 py-0.5 rounded-md font-medium text-[11px] shadow-2xs">
                                      <span className="text-purple-600 font-bold">Tag:</span> {dayFunction}
                                    </span>
                                  )}
                                </div>
                              )}

                               {/* Quick inspiration chips */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                                  <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap flex items-center gap-1">
                                    <Flame className="w-3 h-3 text-amber-500" />
                                    Schnell-Filter:
                                  </span>
                                  {[
                                    { id: "offensiv", label: "⚽ Offensiv / Aufbau" },
                                    { id: "defensiv", label: "🛡️ Defensiv / Pressing" },
                                    { id: "umschalt", label: "⚡ Umschalten" },
                                    { id: "torschuss", label: "🎯 Torschuss & Abschluss" },
                                    { id: "pass", label: "👟 Passspiel & Kombination" },
                                    { id: "spielform", label: "🏃 Spielformen" }
                                  ].map(chip => {
                                    const isActive = recommendedQuickFilter === chip.id;
                                    return (
                                      <button
                                        key={chip.id}
                                        type="button"
                                        onClick={() => setRecommendedQuickFilter(isActive ? null : chip.id)}
                                        className={`px-2.5 py-1 rounded-lg font-medium whitespace-nowrap text-[11px] transition-all cursor-pointer ${
                                          isActive
                                            ? "bg-emerald-600 text-white shadow-xs font-bold"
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
                                      className="text-[10px] text-slate-500 hover:text-slate-700 underline ml-1 cursor-pointer whitespace-nowrap"
                                    >
                                      Filter zurücksetzen
                                    </button>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5 min-w-[200px] max-w-[320px]">
                                  <label className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">⚽ Spielphase(n):</label>
                                  <GamePhaseSelect
                                    multiple
                                    selectedValues={exerciseFilterGamePhases}
                                    onValuesChange={setExerciseFilterGamePhases}
                                    placeholder="Alle Spielphasen"
                                    variant="compact"
                                    className="border-slate-200 text-xs py-0.5 min-h-[30px]"
                                  />
                                </div>

                                <div className="flex items-center gap-1.5 min-w-[200px] max-w-[320px]">
                                  <label className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">🎯 Prinzip(ien):</label>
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
                              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-2 pt-1">
                                <div className="col-span-2 sm:col-span-1">
                                  <GamePhaseSelect
                                    multiple
                                    selectedValues={exerciseFilterGamePhases}
                                    onValuesChange={setExerciseFilterGamePhases}
                                    placeholder="⚽ Alle Spielphasen"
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
                                <select
                                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                  value={exerciseFilterPlayers}
                                  onChange={(e) => setExerciseFilterPlayers(e.target.value)}
                                >
                                  <option value="all">Alle Spieleranzahlen</option>
                                  {uniquePlayers.map(players => (
                                    <option key={players} value={players}>{players}</option>
                                  ))}
                                </select>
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

                              {(exerciseFilterGamePhases.length > 0 || exerciseFilterCategory !== "all" || exerciseFilterPhase !== "all" || exerciseFilterGoal !== "all" || exerciseFilterType !== "all" || exerciseFilterPlayers !== "all" || exerciseFilterPrinciples.length > 0) && (
                                <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                                  {exerciseFilterGamePhases.length > 0 && exerciseFilterGamePhases.map((phaseItem) => {
                                    const info = resolvePhaseInfo(phaseItem);
                                    const label = info?.subPhase || phaseItem.replace(/^.*:\s*/, "");
                                    const badgeClass = info?.config?.color?.badgePill || "bg-emerald-100 text-emerald-800 border-emerald-200";
                                    return (
                                      <span
                                        key={phaseItem}
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md font-semibold border ${badgeClass}`}
                                      >
                                        <span>⚽</span>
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
                                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md font-semibold border ${
                                          grp ? grp.badgeColor : "bg-blue-100 text-blue-800 border-blue-200"
                                        }`}
                                      >
                                        <span>🎯</span>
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
                                      setExerciseFilterPlayers("all");
                                      setExerciseFilterPrinciples([]);
                                      setExerciseSearch("");
                                    }}
                                    className="text-xs text-slate-500 hover:text-slate-800 underline ml-auto cursor-pointer"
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
                              <p className="text-xs text-slate-500 mb-4">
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
                                const imgUrl = (ex.frames && ex.frames.length > 0)
                                  ? (ex.frames[0].imageCropped || ex.frames[0].image)
                                  : (ex.imageCropped || ex.image);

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
                                        <img
                                          src={imgUrl}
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
                                            <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                                              {Array.isArray(ex.goal) ? ex.goal.join(", ") : ex.goal}
                                            </p>
                                          </div>
                                          {ex.isHidden && (
                                            <span className="text-[9px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-bold uppercase shrink-0">
                                              Versteckt
                                            </span>
                                          )}
                                        </div>

                                        {reasons && reasons.length > 0 && (
                                          <div className="flex flex-wrap gap-1 mt-2">
                                            {reasons.slice(0, 2).map((r, i) => (
                                              <span
                                                key={i}
                                                className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border flex items-center gap-1 ${r.color}`}
                                              >
                                                <Sparkles className="w-2.5 h-2.5 shrink-0 text-amber-600" />
                                                <span className="truncate max-w-[130px]">{r.text}</span>
                                              </span>
                                            ))}
                                          </div>
                                        )}

                                        <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[10px] text-slate-500">
                                          {ex.gamePhase ? (
                                            <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-medium truncate max-w-[120px]">
                                              {ex.gamePhase}
                                            </span>
                                          ) : ex.phase ? (
                                            <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-medium">
                                              {ex.phase}
                                            </span>
                                          ) : null}
                                          {ex.type && (
                                            <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                                              {ex.type}
                                            </span>
                                          )}
                                          <span className="text-slate-400">• {getTrainerName(ex)}</span>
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
                                        className="h-7 px-2 text-[11px] font-semibold text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg flex items-center gap-1.5 cursor-pointer"
                                        title="Übungsvorschau öffnen"
                                      >
                                        <Eye className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>Vorschau</span>
                                      </Button>

                                      <Button
                                        type="button"
                                        size="sm"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleToggleExercise(ex);
                                        }}
                                        className={`h-7 px-3 text-[11px] font-bold rounded-lg transition-all shadow-2xs cursor-pointer ${
                                          isSelected
                                            ? "bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300"
                                            : "bg-emerald-600 hover:bg-emerald-700 text-white"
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
                              <p className="text-xs text-slate-500 mb-2">
                                Bitte passe deine Such- oder Filterkriterien an.
                              </p>
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 pb-4">
                              {filteredExercises.map(ex => {
                                const isSelected = splitTarget
                                  ? false
                                  : isExerciseSelected(ex.id);
                                const imgUrl = (ex.frames && ex.frames.length > 0)
                                  ? (ex.frames[0].imageCropped || ex.frames[0].image)
                                  : (ex.imageCropped || ex.image);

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
                                        <img
                                          src={imgUrl}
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
                                            <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                                              {Array.isArray(ex.goal) ? ex.goal.join(", ") : ex.goal}
                                            </p>
                                          </div>
                                          {ex.isHidden && (
                                            <span className="text-[9px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-bold uppercase shrink-0">
                                              Versteckt
                                            </span>
                                          )}
                                        </div>

                                        <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[10px] text-slate-500">
                                          {ex.gamePhase ? (
                                            <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-medium truncate max-w-[120px]">
                                              {ex.gamePhase}
                                            </span>
                                          ) : ex.phase ? (
                                            <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-medium">
                                              {ex.phase}
                                            </span>
                                          ) : null}
                                          {ex.type && (
                                            <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                                              {ex.type}
                                            </span>
                                          )}
                                          <span className="text-slate-400">• {getTrainerName(ex)}</span>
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
                                        className="h-7 px-2 text-[11px] font-semibold text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg flex items-center gap-1.5 cursor-pointer"
                                        title="Übungsvorschau öffnen"
                                      >
                                        <Eye className="w-3.5 h-3.5 text-emerald-600" />
                                        <span>Vorschau</span>
                                      </Button>

                                      <Button
                                        type="button"
                                        size="sm"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleToggleExercise(ex);
                                        }}
                                        className={`h-7 px-3 text-[11px] font-bold rounded-lg transition-all shadow-2xs cursor-pointer ${
                                          isSelected
                                            ? "bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300"
                                            : "bg-emerald-600 hover:bg-emerald-700 text-white"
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
                      <DialogFooter className="p-3 sm:p-4 border-t bg-white shrink-0 flex sm:justify-between items-center gap-2">
                        <div className="text-xs text-slate-500 hidden sm:block">
                          {selectedExerciseIds.length} Übung{selectedExerciseIds.length === 1 ? "" : "en"} in dieser Einheit ausgewählt
                        </div>
                        <Button onClick={() => setIsExerciseModalOpen(false)} className="rounded-xl px-5 font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer">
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
                <div className="text-center p-8 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50 text-slate-500">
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
                                  className="h-7 w-7 text-slate-500 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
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
                                  className="h-7 w-7 text-slate-500 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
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
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-slate-400 hover:text-red-500 cursor-pointer"
                                onClick={() => setSelectedExerciseIds(prev => prev.filter((_, i) => i !== index))}
                                title="Entfernen"
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                          <div className="flex flex-col md:flex-row gap-3 pl-11">
                            {item.map((splitId, splitIdx) => {
                              if (typeof splitId === 'string' && splitId.startsWith('text:')) {
                                const { title: customText } = parseFreetextExercise(splitId);
                                const currentSketchOrPdf = exerciseSketches[splitId];
                                const isPdf = isPdfDocument(currentSketchOrPdf);
                                return (
                                  <div key={splitIdx} className="flex-1 border border-blue-200 bg-blue-50/30 rounded-md p-2 flex flex-col gap-2">
                                    <div className="text-xs font-semibold text-blue-500 uppercase tracking-wider">Gruppe {splitIdx + 1} (Freitext)</div>
                                    <div className="flex items-start gap-2">
                                      <div className="w-8 h-8 rounded bg-blue-100 flex items-center justify-center shrink-0">
                                        <FileText className="w-4 h-4 text-blue-500" />
                                      </div>
                                      <div className="flex-1">
                                        <Input
                                          value={customText}
                                          onChange={(e) => {
                                            const oldId = splitId;
                                            const newId = updateFreetextTitle(splitId, e.target.value);
                                            if (newId === oldId) return;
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
                                      <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-400 hover:text-red-500" onClick={() => {
                                        setSelectedExerciseIds(prev => {
                                          const newIds = [...prev];
                                          const split = [...(newIds[index] as string[])];
                                          split[splitIdx] = "";
                                          newIds[index] = split;
                                          return newIds;
                                        });
                                      }}>
                                        <X className="w-3 h-3" />
                                      </Button>
                                    </div>
                                    <div className="flex flex-col gap-1 mt-1">
                                      <Input
                                        placeholder="Notizen zum Freitext..."
                                        value={exerciseNotes[splitId] || ""}
                                        onChange={(e) => setExerciseNotes(prev => ({ ...prev, [splitId]: e.target.value }))}
                                        className="h-6 text-[10px] bg-white border-blue-100"
                                      />
                                      <div className="flex gap-1">
                                        <Input
                                          type="number"
                                          min="1"
                                          placeholder="Dauer (Min.)"
                                          value={exerciseDurations[splitId] || ""}
                                          onChange={(e) => setExerciseDurations(prev => ({ ...prev, [splitId]: e.target.value ? Number(e.target.value) : 0 }))}
                                          className="h-6 text-[10px] bg-white border-blue-100 w-1/2"
                                        />
                                        <select
                                          value={exerciseCategories[splitId] || "ueben"}
                                          onChange={(e) => {
                                            setExerciseCategories(prev => ({ ...prev, [splitId]: e.target.value }));
                                          }}
                                          className="h-6 text-[10px] bg-white border border-blue-100 rounded px-1 text-slate-700 w-1/2 focus:outline-none focus:ring-1 focus:ring-blue-400 font-medium"
                                        >
                                          <option value="aufwaermen">🔥 Aufwärmen</option>
                                          <option value="athletik">🏃 Athletik</option>
                                          <option value="spielen">⚽ Spielen</option>
                                          <option value="ueben">🎯 Üben</option>
                                        </select>
                                      </div>
                                      {currentSketchOrPdf ? (
                                        isPdf ? (
                                          <div className="rounded border border-red-200 bg-red-50/50 p-1.5 flex items-center justify-between mt-1">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                              <FileText className="w-3.5 h-3.5 text-red-600 shrink-0" />
                                              <span className="text-[10px] font-bold text-red-800 truncate">PDF angehängt</span>
                                            </div>
                                            <div className="flex gap-1 ml-1 shrink-0">
                                              <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => triggerPdfUpload(splitId)}
                                                className="h-5 text-[9px] px-1 text-red-700 hover:bg-red-100"
                                                title="PDF austauschen"
                                              >
                                                <FileUp size={10} className="mr-0.5" /> Ersetzen
                                              </Button>
                                              <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => {
                                                  setExerciseSketches(prev => { const u = { ...prev }; delete u[splitId]; return u; });
                                                  setExerciseCanvasStates(prev => { const u = { ...prev }; delete u[splitId]; return u; });
                                                }}
                                                className="h-5 text-[9px] px-1 text-rose-600 hover:bg-rose-50"
                                                title="Entfernen"
                                              >
                                                <X size={10} />
                                              </Button>
                                            </div>
                                          </div>
                                        ) : (
                                          <div className="relative group rounded border border-blue-200 bg-white p-1 flex items-center justify-between mt-1">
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
                                                className="h-5 text-[9px] px-1 text-blue-600 hover:bg-blue-50"
                                              >
                                                <PenTool size={10} className="mr-0.5" /> Bearbeiten
                                              </Button>
                                              <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => {
                                                  setExerciseSketches(prev => { const u = { ...prev }; delete u[splitId]; return u; });
                                                  setExerciseCanvasStates(prev => { const u = { ...prev }; delete u[splitId]; return u; });
                                                }}
                                                className="h-5 text-[9px] px-1 text-rose-600 hover:bg-rose-50"
                                              >
                                                <X size={10} />
                                              </Button>
                                            </div>
                                          </div>
                                        )
                                      ) : (
                                        <div className="grid grid-cols-2 gap-1 mt-1">
                                          <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setActiveSketchTarget({ id: splitId, title: customText ? `Skizze: ${customText}` : `Skizze Gruppe ${splitIdx + 1}` })}
                                            className="h-6 text-[10px] border-dashed border-blue-200 text-blue-600 hover:bg-blue-50 bg-white/80 gap-1 px-1"
                                          >
                                            <PenTool size={11} /> Skizze
                                          </Button>
                                          <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => triggerPdfUpload(splitId)}
                                            className="h-6 text-[10px] border-dashed border-red-200 text-red-600 hover:bg-red-50 bg-white/80 gap-1 px-1"
                                            title="PDF als Skizze hinterlegen"
                                          >
                                            <FileUp size={11} /> PDF
                                          </Button>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                );
                              }
                              const ex = exercises.find(e => e.id === splitId);
                              return (
                                <div key={splitIdx} className="flex-1 border border-slate-200 bg-white rounded-md p-2 flex flex-col gap-2">
                                  <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">Gruppe {splitIdx + 1}</div>
                                  {ex ? (
                                    <div className="flex items-start gap-2">
                                      <div className="w-10 h-10 rounded bg-slate-50 border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                                        <img src={(ex.frames && ex.frames.length > 0) ? (ex.frames[0].imageCropped || ex.frames[0].image) : (ex.imageCropped || ex.image)} alt={ex.name} className="max-w-full max-h-full object-contain" />
                                      </div>
                                      <div className="flex-1">
                                        <h4 className="font-semibold text-xs text-slate-900 line-clamp-1">{ex.name}</h4>
                                        <p className="text-[10px] text-slate-500 line-clamp-1">{ex.goal}</p>
                                      </div>
                                      <Button variant="ghost" size="icon" className="h-6 w-6 text-slate-400 hover:text-red-500" onClick={() => {
                                        setSelectedExerciseIds(prev => {
                                          const newIds = [...prev];
                                          const split = [...(newIds[index] as string[])];
                                          split[splitIdx] = "";
                                          newIds[index] = split;
                                          return newIds;
                                        });
                                      }}>
                                        <X className="w-3 h-3" />
                                      </Button>
                                    </div>
                                  ) : (
                                    <div className="flex flex-col gap-1.5 w-full">
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="w-full h-8 text-xs border-dashed"
                                        onClick={() => {
                                          setSplitTarget({ index, splitIdx });
                                          setIsExerciseModalOpen(true);
                                        }}
                                      >
                                        <Plus className="w-2.5 h-2.5 mr-1" /> Übung wählen
                                      </Button>

                                      <div className="relative flex items-center">
                                        <div className="absolute inset-0 flex items-center">
                                          <span className="w-full border-t border-slate-200" />
                                        </div>
                                        <span className="relative flex-shrink-0 mx-auto px-2 text-[9px] font-bold text-slate-400 bg-white uppercase">Oder</span>
                                      </div>

                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="w-full h-8 text-xs border-dashed text-blue-600 border-blue-200 hover:bg-blue-50/50"
                                        onClick={() => {
                                          const newId = createNewFreetextId();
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
                                        <div className="relative group rounded border border-blue-200 bg-blue-50/50 p-1 flex items-center justify-between mt-1">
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
                                              className="h-5 text-[9px] px-1 text-blue-600 hover:bg-blue-50"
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
                                              className="h-5 text-[9px] px-1 text-rose-600 hover:bg-rose-50"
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
                                          className="h-6 text-[10px] w-full mt-1 border-dashed border-blue-200 text-blue-600 hover:bg-blue-50 bg-white/80 gap-1"
                                        >
                                          <PenTool size={11} /> Skizze abwandeln
                                        </Button>
                                      )}
                                      {ex.frames && ex.frames.length > 1 && (
                                        <div className="mt-1">
                                          <div className="text-[10px] font-bold text-slate-500 mb-0.5 block">Anzuzeigendes Bild in geteilter Ansicht:</div>
                                          <div className="flex flex-wrap gap-0.5 bg-slate-100 p-0.5 rounded-lg">
                                            <button
                                              type="button"
                                              onClick={() => setExerciseSelectedFrames(prev => ({ ...prev, [ex.id]: 'all' }))}
                                              className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded transition-all cursor-pointer ${
                                                (exerciseSelectedFrames[ex.id] === undefined || exerciseSelectedFrames[ex.id] === 'all')
                                                  ? 'bg-white text-slate-800 shadow-sm'
                                                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/30'
                                              }`}
                                            >
                                              Alle Bilder
                                            </button>
                                            {ex.frames.map((_, fIdx) => (
                                              <button
                                                key={fIdx}
                                                type="button"
                                                onClick={() => setExerciseSelectedFrames(prev => ({ ...prev, [ex.id]: fIdx }))}
                                                className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded transition-all cursor-pointer ${
                                                  exerciseSelectedFrames[ex.id] === fIdx
                                                    ? 'bg-emerald-500 text-white shadow-sm'
                                                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/30'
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
                                                <span className="text-[10px] font-bold text-slate-700 flex items-center gap-1">
                                                  <ClipboardList className="w-3 h-3 text-emerald-600" /> Ablauf & Coaching
                                                  {hasCustomFields && (
                                                    <span className="text-[8px] font-bold bg-purple-100 text-purple-700 px-1 py-0.2 rounded">Angepasst</span>
                                                  )}
                                                </span>
                                                <Button
                                                  type="button"
                                                  variant="ghost"
                                                  size="sm"
                                                  onClick={() => setExpandedExerciseCustomization(prev => ({ ...prev, [ex.id]: !prev[ex.id] }))}
                                                  className="h-5 text-[9px] px-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                                                >
                                                  {isExpanded ? "Zuklappen" : "Anpassen"}
                                                  <ChevronDown className={`w-2.5 h-2.5 ml-0.5 ${isExpanded ? 'rotate-180' : ''}`} />
                                                </Button>
                                              </div>

                                              {isExpanded && (
                                                <div className="mt-1.5 pt-1.5 border-t border-slate-200 space-y-1.5">
                                                  <p className="text-[9px] text-slate-500">Gilt nur für diese Einheit.</p>
                                                  <div>
                                                    <span className="text-[9px] font-bold text-slate-600 block mb-0.5">Ablauf:</span>
                                                    <Textarea
                                                      rows={2}
                                                      value={exerciseProcedure[ex.id] !== undefined ? exerciseProcedure[ex.id] : (ex.procedure || "")}
                                                      onChange={(e) => setExerciseProcedure(prev => ({ ...prev, [ex.id]: e.target.value }))}
                                                      placeholder="Ablauf..."
                                                      className="text-[10px] bg-white h-14"
                                                    />
                                                  </div>
                                                  <div>
                                                    <span className="text-[9px] font-bold text-slate-600 block mb-0.5">Coachingpunkte:</span>
                                                    <Textarea
                                                      rows={2}
                                                      value={exerciseCoaching[ex.id] !== undefined ? exerciseCoaching[ex.id] : (ex.coaching || "")}
                                                      onChange={(e) => setExerciseCoaching(prev => ({ ...prev, [ex.id]: e.target.value }))}
                                                      placeholder="Coaching..."
                                                      className="text-[10px] bg-white h-14"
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
                                                      className="h-5 text-[9px] px-1 text-rose-600 hover:bg-rose-50 w-full"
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
                      const isPdf = isPdfDocument(currentSketchOrPdf);
                      return (
                        <div
                          key={`custom-${index}`}
                          className={`flex flex-col p-3 border rounded-lg bg-blue-50 shadow-sm transition-colors ${draggedIndex === index ? 'opacity-50 border-blue-500' : 'border-blue-200 hover:border-blue-300'}`}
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
                              <div className="w-12 h-12 rounded bg-white border border-blue-100 flex items-center justify-center shrink-0">
                                <FileText className="w-6 h-6 text-blue-400" />
                              </div>
                              <div className="flex-1">
                                <Label className="text-[10px] text-blue-600 font-bold uppercase mb-1 block">Freitext Übung</Label>
                                <Input
                                  value={customText}
                                  onChange={(e) => {
                                    const oldId = id;
                                    const newId = updateFreetextTitle(id, e.target.value);
                                    if (newId === oldId) return;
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
                                  className="h-7 w-7 text-slate-500 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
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
                                  className="h-7 w-7 text-slate-500 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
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
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-slate-400 hover:text-red-500 cursor-pointer"
                                onClick={() => setSelectedExerciseIds(prev => prev.filter((_, i) => i !== index))}
                                title="Entfernen"
                              >
                                <X className="w-4 h-4" />
                              </Button>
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
                                className="h-8 text-xs bg-white/50 border border-blue-100 rounded-md px-2 text-slate-700 font-medium focus:outline-none focus:ring-1 focus:ring-blue-400"
                              >
                                <option value="aufwaermen">🔥 Aufwärmen</option>
                                <option value="athletik">🏃 Athletik</option>
                                <option value="spielen">⚽ Spielen</option>
                                <option value="ueben">🎯 Üben</option>
                              </select>
                              <div className="flex items-center gap-1">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setActiveSketchTarget({ id, title: customText ? `Skizze: ${customText}` : "Skizze für Freitext" })}
                                  className="h-8 text-xs border-dashed border-blue-200 text-blue-600 hover:bg-blue-100/50 bg-white gap-1"
                                >
                                  <PenTool size={13} />
                                  {currentSketchOrPdf && !isPdf ? "Skizze bearbeiten" : "Skizze zeichnen"}
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => triggerPdfUpload(id)}
                                  className="h-8 text-xs border-dashed border-red-200 text-red-600 hover:bg-red-50 bg-white gap-1"
                                  title="PDF-Dokument als Skizze hinterlegen"
                                >
                                  <FileUp size={13} />
                                  {currentSketchOrPdf && isPdf ? "PDF ersetzen" : "PDF hochladen"}
                                </Button>
                              </div>
                            </div>
                          </div>
                          {currentSketchOrPdf && (
                            isPdf ? (
                              <div className="mt-2 pl-12 flex flex-col gap-2">
                                <div className="flex items-center justify-between bg-white border border-red-200 rounded-xl p-3 shadow-2xs">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-lg bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                                      <FileText className="w-5 h-5" />
                                    </div>
                                    <div className="min-w-0">
                                      <span className="text-sm font-bold text-slate-900 block truncate">
                                        {customText ? `PDF-Dokument: ${customText}` : "Angehängtes PDF-Dokument"}
                                      </span>
                                      <span className="text-xs text-slate-500">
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
                                      className="h-7 text-xs text-red-700 hover:bg-red-50 border-red-200"
                                    >
                                      <FileUp size={12} className="mr-1" /> Ersetzen
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {
                                        setExerciseSketches(prev => { const u = { ...prev }; delete u[id]; return u; });
                                        setExerciseCanvasStates(prev => { const u = { ...prev }; delete u[id]; return u; });
                                      }}
                                      className="h-7 text-xs text-rose-600 hover:bg-rose-50"
                                    >
                                      <X size={12} /> Entfernen
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="mt-2 pl-12 flex items-center justify-between bg-white border border-blue-100 rounded-lg p-2">
                                <div className="flex items-center gap-3">
                                  <img
                                    src={currentSketchOrPdf}
                                    alt="Skizze"
                                    className="max-h-20 max-w-[200px] object-contain rounded border border-slate-100 cursor-pointer"
                                    onClick={() => setActiveSketchTarget({ id, title: customText ? `Skizze: ${customText}` : "Skizze für Freitext" })}
                                  />
                                  <span className="text-xs text-slate-500 italic">Skizze ist an diese Freitext-Übung angehängt</span>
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
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setExerciseSketches(prev => { const u = { ...prev }; delete u[id]; return u; });
                                      setExerciseCanvasStates(prev => { const u = { ...prev }; delete u[id]; return u; });
                                    }}
                                    className="h-7 text-xs text-rose-600 hover:bg-rose-50"
                                  >
                                    <X size={12} /> Entfernen
                                  </Button>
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
                            <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-sm font-bold text-slate-500 shrink-0">
                              {index + 1}
                            </div>
                            <div className="w-12 h-12 rounded bg-slate-50 border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                              <img src={(ex.frames && ex.frames.length > 0) ? (ex.frames[0].imageCropped || ex.frames[0].image) : (ex.imageCropped || ex.image)} alt={ex.name} className="max-w-full max-h-full object-contain" />
                            </div>
                            <div>
                              <h4 className="font-semibold text-sm text-slate-900">{ex.name}</h4>
                              <p className="text-xs text-slate-500">{ex.phase} • {ex.goal}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <div className="flex items-center bg-white rounded-lg p-0.5 border border-slate-200 shadow-2xs">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-slate-500 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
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
                                className="h-7 w-7 text-slate-500 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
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
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-slate-400 hover:text-red-500 cursor-pointer"
                              onClick={() => setSelectedExerciseIds(prev => prev.filter((_, i) => i !== index))}
                              title="Entfernen"
                            >
                              <X className="w-4 h-4" />
                            </Button>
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
                                className="max-h-16 max-w-[160px] object-contain rounded border border-slate-200 bg-white cursor-pointer"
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
                                <span className="text-[11px] text-slate-500">Gilt nur für diese Trainingseinheit.</span>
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
                                    className="h-6 text-[11px] px-2 text-blue-600 hover:bg-blue-100/50"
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
                                    className="h-6 text-[11px] px-2 text-rose-600 hover:bg-rose-50"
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
                            <div className="text-xs font-bold text-slate-500">Anzuzeigendes Bild in geteilter Ansicht:</div>
                            <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-xl w-fit">
                              <button
                                type="button"
                                onClick={() => setExerciseSelectedFrames(prev => ({ ...prev, [id]: 'all' }))}
                                className={`text-[11px] font-extrabold px-3 py-1 rounded-lg transition-all cursor-pointer ${
                                  (exerciseSelectedFrames[id] === undefined || exerciseSelectedFrames[id] === 'all')
                                    ? 'bg-white text-slate-800 shadow-sm'
                                    : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/50'
                                }`}
                              >
                                Alle Bilder
                              </button>
                              {ex.frames.map((_, fIdx) => (
                                <button
                                  key={fIdx}
                                  type="button"
                                  onClick={() => setExerciseSelectedFrames(prev => ({ ...prev, [id]: fIdx }))}
                                  className={`text-[11px] font-extrabold px-3 py-1 rounded-lg transition-all cursor-pointer ${
                                    exerciseSelectedFrames[id] === fIdx
                                      ? 'bg-emerald-500 text-white shadow-sm'
                                      : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/50'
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
                                      <ClipboardList className="w-3.5 h-3.5 text-emerald-600" /> Ablauf & Coachingpunkte
                                    </span>
                                    {hasCustomFields ? (
                                      <span className="text-[10px] bg-purple-100 text-purple-700 font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-purple-600 animate-pulse"></span>
                                        Für diese Einheit angepasst
                                      </span>
                                    ) : (
                                      <span className="text-[10px] text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded-full font-medium">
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
                                        className="h-6 text-[10px] px-2 text-rose-600 hover:bg-rose-50 cursor-pointer"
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
                                      className={`h-6 text-[11px] px-2.5 rounded-lg border gap-1 cursor-pointer font-medium ${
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
                                    <div className="text-[11px] text-slate-600 bg-white p-2 rounded-lg border border-slate-200 flex items-start gap-1.5">
                                      <span className="text-emerald-600 shrink-0 font-bold">ℹ️</span>
                                      <span>Änderungen an Ablauf und Coachingpunkten gelten <strong>nur für diese Trainingseinheit</strong> und verändern <strong>nicht</strong> die Original-Übung in der Übungssammlung.</span>
                                    </div>

                                    {/* Ablauf Field */}
                                    <div className="space-y-1">
                                      <div className="flex items-center justify-between">
                                        <Label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                                          <ClipboardList className="w-3 h-3 text-emerald-600" /> Ablauf der Übung (für diese Einheit):
                                        </Label>
                                        {isCustomProcedure && (
                                          <span className="text-[9px] text-purple-600 font-bold">● Angepasst für Einheit</span>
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
                                        <Label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                                          <Megaphone className="w-3 h-3 text-purple-600" /> Coachingpunkte (für diese Einheit):
                                        </Label>
                                        {isCustomCoaching && (
                                          <span className="text-[9px] text-purple-600 font-bold">● Angepasst für Einheit</span>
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

            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                {(periodizationLink || openedFromPeriodization || onNavigateToPeriodization) && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleBackToDramaturgy}
                    className="gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 border-slate-300 hover:bg-slate-50 cursor-pointer rounded-xl h-9"
                    id="btn-back-to-dramaturgy-footer"
                  >
                    <ChevronLeft className="w-4 h-4 text-emerald-600" />
                    Zurück zur Wochendramaturgie
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-3">
                <Button variant="outline" onClick={handleCancel}>Abbrechen</Button>
                <Button onClick={handleSave} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                  Einheit speichern
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : viewType === "week" ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-md p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-4">
            <div className="flex items-center gap-2 font-sans select-none">
              <Button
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
              <Button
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
                className="text-xs text-emerald-600 hover:text-emerald-700 font-semibold cursor-pointer"
              >
                Diese Woche
              </Button>
            </div>

            <div className="text-xs text-slate-500 font-semibold">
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
                        : "bg-white border-slate-250 hover:border-slate-300"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between pb-1.5 border-b border-slate-100 mb-2 select-none">
                        <div>
                          <p className="text-[10px] font-black uppercase text-slate-400 tracking-wider">
                            {dayNames[index]}
                          </p>
                          <p className="text-xs font-black text-slate-800">
                            {dayDate.getDate()}. {dayDate.toLocaleString('de-DE', { month: 'short' })}
                          </p>
                        </div>
                        {isToday && (
                          <span className="text-[9px] font-bold bg-emerald-600 text-white rounded px-1.5 py-0.5">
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
                              className={`px-2 py-1.5 text-[10px] font-semibold rounded-lg ${tc.bg} border ${tc.border} ${tc.text} transition-all flex flex-col gap-0.5 cursor-pointer shadow-sm`}
                              title={`${session.team ? `${session.team} • ` : ""}${session.date}`}
                            >
                              <span className="truncate font-extrabold">{session.team || session.title || "Training"}</span>
                              {(session.dayFunction || session.learningGoal) && (
                                <span className="text-[8px] font-bold truncate opacity-85 flex items-center gap-1">
                                  <span className={`w-1 h-1 rounded-full ${tc.dot}`} />
                                  {session.dayFunction || session.learningGoal}
                                </span>
                              )}
                            </div>
                          );
                        })}
                        {daySessions.length === 0 && (
                          <p className="text-[9px] text-slate-400 italic font-medium py-3 text-center select-none">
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
                      className="w-full text-[9px] h-6 mt-2 text-emerald-600 border border-dashed border-emerald-250 hover:bg-emerald-50 hover:border-emerald-300 gap-1 font-bold cursor-pointer"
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
              <Button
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
              <Button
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
                className="text-xs text-emerald-600 hover:text-emerald-700 font-semibold cursor-pointer"
              >
                Heute
              </Button>
            </div>

            <div className="text-xs text-slate-500 font-medium">
              Tipp: Klicke auf ein Datum, um direkt eine Einheit für diesen Tag zu planen.
            </div>
          </div>

          {/* Weekday headers */}
          <div className="grid grid-cols-7 gap-2 mb-2 text-center text-xs font-bold text-slate-500">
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
                      setDate(dayDateStr);
                      if (filterTeams.length === 1) setTeam(filterTeams[0]);
                      setIsCreating(true);
                    }}
                    className={`min-h-[110px] md:min-h-[130px] p-2 rounded-xl border transition-all flex flex-col justify-between group cursor-pointer ${
                      isCurrentMonth
                        ? cellIsToday
                          ? "bg-slate-50 border-emerald-500 ring-1 ring-emerald-500/20"
                          : "bg-white border-slate-200 hover:border-slate-300 hover:shadow-sm"
                        : "bg-slate-50/40 border-slate-100 text-slate-400 pointer-events-none opacity-50"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-bold leading-none w-6 h-6 flex items-center justify-center rounded-full ${
                          cellIsToday
                            ? "bg-emerald-600 text-white"
                            : "text-slate-700"
                        }`}
                      >
                        {dayDate.getDate()}
                      </span>

                      <span className="opacity-0 group-hover:opacity-100 transition-opacity text-emerald-600">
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
                            className={`px-1.5 py-1 text-[10px] leading-tight font-semibold rounded ${tc.bg} border ${tc.border} ${tc.text} transition-colors flex flex-col select-none shadow-[0_0.5px_1px_rgba(0,0,0,0.05)] cursor-pointer`}
                            title={`${session.team ? `${session.team} • ` : ""}${session.date}`}
                          >
                            <span className="truncate font-bold">{session.team || session.title || "Training"}</span>
                            {(session.dayFunction || session.learningGoal) && (
                              <span className="text-[8px] font-bold truncate opacity-85">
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
          {filteredSessions.length === 0 ? (
            <div className="col-span-full text-center py-12 bg-white rounded-xl border border-slate-200 shadow-sm">
              <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-900 mb-1">Keine Trainingseinheiten gefunden</h3>
              <p className="text-slate-500 mb-4">Passe deine Filter an oder erstelle eine neue Einheit.</p>
              <Button onClick={() => setIsCreating(true)} variant="outline">Erste Einheit erstellen</Button>
            </div>
          ) : (
            filteredSessions.map(session => (
              <Card key={session.id} className="overflow-hidden flex flex-col cursor-pointer hover:border-emerald-300 transition-colors" onClick={() => { setSelectedSession(session); setCurrentExerciseIndex(0); setSessionDetailTab("exercises"); }}>
                <CardHeader className="bg-slate-50 border-b border-slate-100 pb-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-lg text-slate-900 line-clamp-1">
                        {session.team ? session.team : (session.title || "Trainingseinheit")}
                      </CardTitle>
                      <div className="flex items-center gap-3 mt-1">
                        <CardDescription className="flex items-center gap-1 font-semibold text-slate-700">
                          <Calendar className="w-3 h-3 text-emerald-600" />
                          {new Date(session.date + (session.date.includes('T') ? '' : 'T00:00:00')).toLocaleDateString('de-DE', { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' })}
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
                            <CardDescription className="flex items-center gap-1">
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
                          <div className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-bold text-slate-700 max-w-full truncate">
                            {phaseData?.icon && <span>{phaseData.icon}</span>}
                            <span className="truncate">{parsed.mainPhase || session.gamePhase}</span>
                            {parsed.subPhases.length > 0 && (
                              <>
                                <span className="text-slate-400">›</span>
                                <span className="text-slate-500 font-medium truncate">{parsed.subPhases.join(", ")}</span>
                              </>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                    <div className="flex gap-1 -mt-1 -mr-2" onClick={e => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-slate-400 hover:text-cyan-600"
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
                        className="h-8 w-8 text-slate-400 hover:text-emerald-600"
                        title="Datenbankfreien Direkt-Link kopieren"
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
                            message: "Der datenbankfreie Freigabelink wurde in die Zwischenablage kopiert. Er benötigt kein Login und keine Datenbankberechtigungen.",
                            type: 'success'
                          });
                        }}
                      >
                        <Share2 className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-blue-600" onClick={() => handleEditClick(session)}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      {(isSuperuser || (user?.uid && session.createdBy === user.uid)) && (
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-red-500" onClick={() => setDeleteId(session.id)}>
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
                          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1"><FileText className="w-3 h-3"/> Notizen</p>
                          <p className="text-sm text-slate-700 line-clamp-3">{session.notes}</p>
                        </div>
                      )}
                      {session.athleticNotes && (
                        <div className="bg-amber-50/80 p-2 rounded-lg border border-amber-200/60 text-xs">
                          <span className="font-bold text-amber-900">🏃 Athletiktraining: </span>
                          <span className="text-amber-800">{session.athleticNotes}</span>
                        </div>
                      )}
                      {session.goalkeeperNotes && (
                        <div className="bg-purple-50/80 p-2 rounded-lg border border-purple-200/60 text-xs">
                          <span className="font-bold text-purple-900">🧤 Torwarttraining: </span>
                          <span className="text-purple-800">{session.goalkeeperNotes}</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="mt-auto">
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Übungen ({(session.exerciseIds || []).length})</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(session.exerciseIds || []).slice(0, 5).map((item, idx) => {
                        if (!item) return null;
                        if (Array.isArray(item)) {
                          return (
                            <div key={idx} className="w-8 h-8 rounded bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600" title="Gruppen-Split">
                              <Users className="w-4 h-4" />
                            </div>
                          );
                        }
                        const id = item as string;
                        if (typeof id !== 'string') return null;
                        const ex = exercises.find(e => e.id === id);
                        return ex ? (
                          <div key={idx} className="w-8 h-8 rounded bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center" title={ex.name}>
                            <img src={ex.imageCropped || ex.image} alt={ex.name} className="max-w-full max-h-full object-contain" />
                          </div>
                        ) : (
                          <div key={idx} className="w-8 h-8 rounded bg-slate-100 border border-slate-200 flex items-center justify-center text-xs text-slate-400">?</div>
                        );
                      })}
                      {(session.exerciseIds || []).length > 5 && (
                        <div className="w-8 h-8 rounded bg-slate-50 border border-slate-200 flex items-center justify-center text-xs font-medium text-slate-500">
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
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Trainingseinheit löschen</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {(() => {
              const sessionToDelete = sessions.find(s => s.id === deleteId);
              const canDelete = isSuperuser || (user?.uid && sessionToDelete?.createdBy === user.uid);
              if (canDelete) {
                return (
                  <p className="text-sm text-slate-600">
                    Bist du sicher, dass du diese Trainingseinheit endgültig löschen möchtest? Diese Aktion kann nicht rückgängig gemacht werden.
                  </p>
                );
              }
              return (
                <p className="text-sm text-red-500 font-semibold bg-red-50 border border-red-100 p-3 rounded-xl leading-relaxed">
                  Nur der Ersteller dieser Einheit und der Superuser sind berechtigt, diese zu löschen.
                </p>
              );
            })()}
            {deleteErrorMsg && <p className="text-xs text-red-500 font-semibold bg-red-50 border border-red-200 p-2.5 rounded-xl leading-relaxed">{deleteErrorMsg}</p>}
          </div>
          <DialogFooter>
            {(() => {
              const sessionToDelete = sessions.find(s => s.id === deleteId);
              const canDelete = isSuperuser || (user?.uid && sessionToDelete?.createdBy === user.uid);
              if (canDelete) {
                return (
                  <>
                    <Button variant="outline" onClick={() => { setDeleteId(null); setDeletePassword(""); setDeleteError(false); setDeleteErrorMsg(""); }}>Abbrechen</Button>
                    <Button variant="destructive" onClick={confirmDelete}>Löschen</Button>
                  </>
                );
              }
              return (
                <Button variant="outline" onClick={() => { setDeleteId(null); setDeletePassword(""); setDeleteError(false); setDeleteErrorMsg(""); }}>Schließen</Button>
              );
            })()}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditPasswordModalOpen} onOpenChange={setIsEditPasswordModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Passwort erforderlich</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-slate-500">Bitte gib das Passwort ein, um diese Einheit zu bearbeiten.</p>
            <Input
              type="password"
              placeholder="Passwort"
              value={editPassword}
              onChange={(e) => setEditPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && confirmEditPassword()}
            />
            {editError && <p className="text-sm text-red-500">Falsches Passwort.</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditPasswordModalOpen(false)}>Abbrechen</Button>
            <Button onClick={confirmEditPassword}>Weiter</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isNewTeamPasswordModalOpen} onOpenChange={setIsNewTeamPasswordModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Neue Mannschaft erstellen</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-slate-500">Du erstellst eine neue Mannschaft ({team}). Bitte vergib ein Passwort, um zukünftig die Einheiten dieser Mannschaft zu schützen.</p>
            <Input
              type="password"
              placeholder="Passwort für die Mannschaft"
              value={newTeamPassword}
              onChange={(e) => setNewTeamPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && confirmNewTeamPassword()}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsNewTeamPasswordModalOpen(false)}>Abbrechen</Button>
            <Button onClick={confirmNewTeamPassword}>Speichern</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CONFLICT RESOLUTION MODAL: WOCHENDRAMATURGIE & EINHEITENPLANUNG */}
      <Dialog open={isConflictModalOpen} onOpenChange={setIsConflictModalOpen}>
        <DialogContent className="max-w-xl p-6 rounded-3xl bg-white border shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <SlidersHorizontal className="text-purple-600 w-5 h-5 shrink-0" />
              Planungsabgleich: Wochendramaturgie & Einheit
            </DialogTitle>
          </DialogHeader>

          {conflictState && (
            <div className="space-y-4 pt-2 text-left">
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-xs text-amber-900">
                <p className="font-bold">
                  Für den {conflictState.day.dayName}, {conflictState.day.date || date} ({team}) existieren abweichende Angaben in der Wochendramaturgie (KW {conflictState.week.calendarWeek || conflictState.week.weekNumber}).
                </p>
                <p className="mt-1 text-amber-800 font-medium">
                  Bitte wähle, welche Werte führend übernommen werden sollen:
                </p>
              </div>

              {/* Comparison table */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-50/50">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 font-extrabold border-b border-slate-200">
                      <th className="py-2.5 px-3 text-left">Merkmal</th>
                      <th className="py-2.5 px-3 text-left bg-purple-50/60 text-purple-950">Wochendramaturgie</th>
                      <th className="py-2.5 px-3 text-left bg-emerald-50/60 text-emerald-950">Trainingseinheit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {conflictState.conflicts.map((c, i) => (
                      <tr key={i} className="hover:bg-white transition-colors">
                        <td className="py-2.5 px-3 font-bold text-slate-700">{c.label}</td>
                        <td className="py-2.5 px-3 text-purple-900 font-medium bg-purple-50/20">{c.periodizationValue}</td>
                        <td className="py-2.5 px-3 text-emerald-900 font-bold bg-emerald-50/20">{c.sessionValue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <Button
                  onClick={async () => {
                    const savedConflictState = conflictState;
                    setIsConflictModalOpen(false);
                    setConflictState(null);
                    await performSave(savedConflictState.teamPasswordToSave, 'sync_from_session', savedConflictState);
                  }}
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl h-10 text-xs shadow-xs cursor-pointer justify-between px-4"
                >
                  <span>1. Werte aus Einheit übernehmen</span>
                  <span className="text-[10px] opacity-80 font-normal">Aktualisiert Einheit & Wochendramaturgie</span>
                </Button>

                <Button
                  onClick={async () => {
                    const savedConflictState = conflictState;
                    setIsConflictModalOpen(false);
                    setConflictState(null);
                    await performSave(savedConflictState.teamPasswordToSave, 'sync_from_periodization', savedConflictState);
                  }}
                  variant="outline"
                  className="w-full border-purple-300 bg-purple-50 hover:bg-purple-100 text-purple-900 font-black rounded-xl h-10 text-xs cursor-pointer justify-between px-4"
                >
                  <span>2. Wochendramaturgie als führend übernehmen</span>
                  <span className="text-[10px] opacity-80 font-normal">Übernimmt Werte der Periodisierung</span>
                </Button>

                <Button
                  onClick={async () => {
                    const savedConflictState = conflictState;
                    setIsConflictModalOpen(false);
                    setConflictState(null);
                    await performSave(savedConflictState.teamPasswordToSave, 'skip_sync', savedConflictState);
                  }}
                  variant="ghost"
                  className="w-full text-slate-500 hover:text-slate-800 hover:bg-slate-100 font-semibold rounded-xl h-8 text-xs cursor-pointer"
                >
                  3. Beides beibehalten (nicht synchronisieren)
                </Button>
              </div>
            </div>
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
        onClose={() => setActiveSketchTarget(null)}
        title={activeSketchTarget?.title || "Skizze für Freitext erstellen"}
        initialCanvasState={activeSketchTarget ? exerciseCanvasStates[activeSketchTarget.id] : undefined}
        onSave={(sketchImage, canvasState) => {
          if (!activeSketchTarget) return;
          const targetId = activeSketchTarget.id;
          setExerciseSketches(prev => ({ ...prev, [targetId]: sketchImage }));
          setExerciseCanvasStates(prev => ({ ...prev, [targetId]: canvasState }));
        }}
      />

      {/* Hidden file input for freetext PDF upload */}
      <input
        type="file"
        ref={hiddenPdfInputRef}
        onChange={onPdfFileSelected}
        accept="application/pdf,.pdf"
        className="hidden"
      />
    </div>
  );
}

