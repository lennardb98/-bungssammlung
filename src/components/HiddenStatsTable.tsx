import React, { useEffect, useState, useMemo } from 'react';
import { subscribeToExercises, subscribeToSessions, subscribeToTeams } from '@/lib/db';
import { Exercise, TrainingSession, Team } from '@/types';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from './AuthProvider';
import { 
  Users, 
  BarChart3, 
  Clock, 
  Target, 
  Flame, 
  Sparkles, 
  ChevronDown, 
  ChevronRight, 
  Eye, 
  Search, 
  Printer, 
  Shield, 
  Activity, 
  Dumbbell, 
  Zap, 
  Layers, 
  Filter, 
  Calendar,
  X,
  TrendingUp,
  Brain,
  Award,
  FileSpreadsheet
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ExercisePreviewDialog } from './ExercisePreviewDialog';
import { SessionAuditCsvModal } from './SessionAuditCsvModal';
import { TACTICAL_PRINCIPLES_DATA } from '../lib/principles';
import { GAME_PHASES_DATA, parseGamePhase } from '../lib/gamePhases';

type TimeRange = 'all' | '30days' | '90days' | 'season';
type SubTab = 'tactics' | 'load' | 'exercises' | 'comparison';

export interface SessionPhaseResult {
  mainPhases: string[];
  subPhases: string[];
}

/**
 * Extracts and normalizes game phases directly from a single TrainingSession,
 * with fallback to the exercises contained in that session if unassigned.
 */
export function getSessionGamePhases(session: TrainingSession, exercises: Exercise[]): SessionPhaseResult {
  const mainPhases = new Set<string>();
  const subPhases = new Set<string>();

  if (session.gamePhase && session.gamePhase.trim()) {
    const parsed = parseGamePhase(session.gamePhase);
    if (parsed.mainPhase) {
      const norm = parsed.mainPhase === "Standards" ? "Standardsituationen" : parsed.mainPhase;
      mainPhases.add(norm);
    }
    if (parsed.phases && parsed.phases.length > 0) {
      parsed.phases.forEach(p => {
        const norm = p.mainPhase === "Standards" ? "Standardsituationen" : p.mainPhase;
        if (norm) mainPhases.add(norm);
        p.subPhases.forEach(s => subPhases.add(s));
      });
    }
    if (parsed.includeStandards) {
      mainPhases.add("Standardsituationen");
      parsed.standardSubPhases.forEach(s => subPhases.add(s));
    }
    parsed.subPhases.forEach(s => subPhases.add(s));
  }

  // Fallback to exercises assigned to this session if session itself has no explicit game phase
  if (mainPhases.size === 0 && session.exerciseIds && session.exerciseIds.length > 0) {
    const rawIds: string[] = [];
    session.exerciseIds.forEach(item => {
      if (Array.isArray(item)) rawIds.push(...item);
      else if (item) rawIds.push(item);
    });

    const phaseCounts: Record<string, number> = {};
    rawIds.forEach(id => {
      const cleanId = id.split('-split-')[0];
      const ex = exercises.find(e => e.id === id || e.id === cleanId);
      if (ex) {
        const rawPhase = ex.gamePhase || ex.phase;
        if (rawPhase) {
          const parsedEx = parseGamePhase(rawPhase);
          if (parsedEx.mainPhase) {
            const norm = parsedEx.mainPhase === "Standards" ? "Standardsituationen" : parsedEx.mainPhase;
            phaseCounts[norm] = (phaseCounts[norm] || 0) + 1;
            parsedEx.subPhases.forEach(s => subPhases.add(s));
          }
        }
      }
    });

    // Take the dominant phase from the exercises in this session
    const sorted = Object.entries(phaseCounts).sort((a, b) => b[1] - a[1]);
    if (sorted.length > 0) {
      mainPhases.add(sorted[0][0]);
    }
  }

  return {
    mainPhases: Array.from(mainPhases),
    subPhases: Array.from(subPhases)
  };
}

const GAME_PHASE_CONFIG: Record<string, { label: string; icon: string; bg: string; text: string; bar: string; badge: string; border: string }> = {
  "Mit Ball": { 
    label: "Mit Ball", 
    icon: "⚽", 
    bg: "bg-emerald-50/70 text-emerald-800", 
    text: "text-emerald-700", 
    bar: "bg-emerald-500",
    badge: "bg-emerald-100 text-emerald-900 border-emerald-300",
    border: "border-emerald-200"
  },
  "Gegen den Ball": { 
    label: "Gegen den Ball", 
    icon: "🛡️", 
    bg: "bg-rose-50/70 text-rose-800", 
    text: "text-rose-700", 
    bar: "bg-rose-500",
    badge: "bg-rose-100 text-rose-900 border-rose-300",
    border: "border-rose-200"
  },
  "Umschalten nach Ballgewinn": { 
    label: "Umschalten nach Ballgewinn", 
    icon: "⚡", 
    bg: "bg-amber-50/70 text-amber-900", 
    text: "text-amber-700", 
    bar: "bg-amber-500",
    badge: "bg-amber-100 text-amber-950 border-amber-300",
    border: "border-amber-200"
  },
  "Umschalten nach Ballverlust": { 
    label: "Umschalten nach Ballverlust", 
    icon: "🔄", 
    bg: "bg-blue-50/70 text-blue-900", 
    text: "text-blue-700", 
    bar: "bg-blue-500",
    badge: "bg-blue-100 text-blue-900 border-blue-300",
    border: "border-blue-200"
  },
  "Standardsituationen": { 
    label: "Standardsituationen", 
    icon: "🎯", 
    bg: "bg-purple-50/70 text-purple-900", 
    text: "text-purple-700", 
    bar: "bg-purple-500",
    badge: "bg-purple-100 text-purple-900 border-purple-300",
    border: "border-purple-200"
  },
};

export function HiddenStatsTable({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { user, profile } = useAuth();

  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);

  // Selection states
  const [selectedTeam, setSelectedTeam] = useState<string>('');
  const [timeRange, setTimeRange] = useState<TimeRange>('all');
  const [activeTab, setActiveTab] = useState<SubTab>('tactics');

  // Exercise list controls
  const [exerciseSearch, setExerciseSearch] = useState('');
  const [expandedGoals, setExpandedGoals] = useState<Record<string, boolean>>({});
  const [expandedPhases, setExpandedPhases] = useState<Record<string, boolean>>({});
  const [selectedEx, setSelectedEx] = useState<Exercise | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isAuditOpen, setIsAuditOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const unsubSessions = subscribeToSessions((data) => setSessions(data));
    const unsubExercises = subscribeToExercises((data) => setExercises(data));
    const unsubTeams = subscribeToTeams((data) => setTeams(data));

    return () => {
      if (unsubSessions) unsubSessions();
      if (unsubExercises) unsubExercises();
      if (unsubTeams) unsubTeams();
    };
  }, [isOpen]);

  // Extract all distinct teams available from sessions & teams collection
  const distinctTeams = useMemo(() => {
    const names = new Set<string>();
    
    // Add known teams from teams collection
    teams.forEach(t => {
      if (t.name?.trim()) names.add(t.name.trim());
    });

    // Add teams found in sessions
    sessions.forEach(s => {
      if (s.team?.trim()) names.add(s.team.trim());
    });

    const list = Array.from(names).sort((a, b) => a.localeCompare(b));
    return list;
  }, [sessions, teams]);

  // Initialize selectedTeam once teams are loaded
  useEffect(() => {
    if (!selectedTeam && distinctTeams.length > 0) {
      // Prioritize trainer's assigned team if available
      const userTeam = profile?.team?.trim();
      if (userTeam && distinctTeams.includes(userTeam)) {
        setSelectedTeam(userTeam);
      } else {
        // Otherwise pick the team with the most sessions
        const teamCounts: Record<string, number> = {};
        sessions.forEach(s => {
          const t = s.team?.trim();
          if (t) teamCounts[t] = (teamCounts[t] || 0) + 1;
        });
        const topTeam = distinctTeams.sort((a, b) => (teamCounts[b] || 0) - (teamCounts[a] || 0))[0];
        setSelectedTeam(topTeam || distinctTeams[0]);
      }
    }
  }, [distinctTeams, selectedTeam, profile, sessions]);

  // Filter sessions by selected team and time range
  const filteredSessions = useMemo(() => {
    if (!selectedTeam) return [];

    const now = Date.now();
    const DAY_MS = 24 * 60 * 60 * 1000;

    return sessions.filter(session => {
      // 1. Strict Team separation
      const sessionTeam = (session.team || '').trim().toLowerCase();
      if (sessionTeam !== selectedTeam.toLowerCase()) {
        return false;
      }

      // 2. Time range filtering
      if (timeRange === 'all') return true;

      const sessionDateMs = session.date 
        ? new Date(session.date.includes('T') ? session.date : `${session.date}T00:00:00`).getTime()
        : session.createdAt || 0;

      if (timeRange === '30days') {
        return now - sessionDateMs <= 30 * DAY_MS;
      }
      if (timeRange === '90days') {
        return now - sessionDateMs <= 90 * DAY_MS;
      }
      if (timeRange === 'season') {
        return now - sessionDateMs <= 365 * DAY_MS;
      }
      return true;
    });
  }, [sessions, selectedTeam, timeRange]);

  // Calculate comprehensive metrics for the selected team
  const teamMetrics = useMemo(() => {
    const totalSessions = filteredSessions.length;
    let totalMinutes = 0;

    // Intensity counts
    const intensities: Record<string, number> = { High: 0, Medium: 0, Low: 0, Recovery: 0 };
    // Cognitive load counts
    const cognitiveLoads: Record<string, number> = { Hoch: 0, Mittel: 0, Niedrig: 0 };
    // Strict session-based game phase tracking
    const STANDARD_PHASE_KEYS = [
      "Mit Ball",
      "Gegen den Ball",
      "Umschalten nach Ballgewinn",
      "Umschalten nach Ballverlust",
      "Standardsituationen"
    ];

    const gamePhaseSessions: Record<string, { count: number; sessions: TrainingSession[]; subPhasesCount: Record<string, number> }> = {};
    STANDARD_PHASE_KEYS.forEach(k => {
      gamePhaseSessions[k] = { count: 0, sessions: [], subPhasesCount: {} };
    });
    const sessionsWithoutPhase: TrainingSession[] = [];

    // Tactical principles
    const principles: Record<string, number> = {};
    // Exercise IDs and frequency: exId -> count
    const exerciseUsage: Record<string, number> = {};
    // Categories duration sum: aufwaermen, spielen, ueben, athletik
    const categoryTotals = { aufwaermen: 0, ueben: 0, spielen: 0, athletik: 0 };

    filteredSessions.forEach(session => {
      const dur = Number(session.durationMinutes) || 90;
      totalMinutes += dur;

      // Intensity
      const rawInt = session.intensity || 'Medium';
      if (intensities[rawInt] !== undefined) {
        intensities[rawInt]++;
      } else {
        intensities['Medium']++;
      }

      // Cognitive load
      const cog = session.cognitiveLoad;
      if (cog && cognitiveLoads[cog] !== undefined) {
        cognitiveLoads[cog]++;
      }

      // STRICT SESSION-BASED GAME PHASE EVALUATION (Each session is the exact basis)
      const { mainPhases, subPhases } = getSessionGamePhases(session, exercises);
      if (mainPhases.length === 0) {
        sessionsWithoutPhase.push(session);
      } else {
        mainPhases.forEach(ph => {
          if (!gamePhaseSessions[ph]) {
            gamePhaseSessions[ph] = { count: 0, sessions: [], subPhasesCount: {} };
          }
          gamePhaseSessions[ph].count++;
          gamePhaseSessions[ph].sessions.push(session);
          subPhases.forEach(sp => {
            gamePhaseSessions[ph].subPhasesCount[sp] = (gamePhaseSessions[ph].subPhasesCount[sp] || 0) + 1;
          });
        });
      }

      // Principle
      if (session.principle?.trim()) {
        const pr = session.principle.trim();
        principles[pr] = (principles[pr] || 0) + 1;
      }

      // Category durations
      if (session.categoryDurations) {
        categoryTotals.aufwaermen += Number(session.categoryDurations.aufwaermen) || 0;
        categoryTotals.ueben += Number(session.categoryDurations.ueben) || 0;
        categoryTotals.spielen += Number(session.categoryDurations.spielen) || 0;
        categoryTotals.athletik += Number(session.categoryDurations.athletik) || 0;
      }

      // Exercises
      (session.exerciseIds || []).forEach(item => {
        const ids = Array.isArray(item) ? item : [item];
        ids.forEach(rawId => {
          if (!rawId) return;
          const cleanId = rawId.split('-split-')[0];
          exerciseUsage[cleanId] = (exerciseUsage[cleanId] || 0) + 1;
        });
      });
    });

    const uniqueExercisesCount = Object.keys(exerciseUsage).length;
    const avgDuration = totalSessions > 0 ? Math.round(totalMinutes / totalSessions) : 0;
    const totalHours = Math.round((totalMinutes / 60) * 10) / 10;

    // Top Game Phase strictly based on session counts
    const sortedPhases = Object.entries(gamePhaseSessions).sort((a, b) => b[1].count - a[1].count);
    const topGamePhase = sortedPhases[0] && sortedPhases[0][1].count > 0 
      ? sortedPhases[0][0] 
      : (filteredSessions.length > 0 ? 'Noch kein Schwerpunkt' : 'Keine Einheiten');

    // Top Principle
    const sortedPrinciples = (Object.entries(principles) as [string, number][]).sort((a, b) => b[1] - a[1]);
    const topPrinciple = sortedPrinciples[0] ? sortedPrinciples[0][0] : 'Noch keine Angabe';

    return {
      totalSessions,
      totalMinutes,
      totalHours,
      avgDuration,
      intensities,
      cognitiveLoads,
      gamePhaseSessions,
      sessionsWithoutPhase,
      principles,
      exerciseUsage,
      uniqueExercisesCount,
      categoryTotals,
      topGamePhase,
      topPrinciple
    };
  }, [filteredSessions, exercises]);

  // Group exercises by goal for the selected team
  const exercisesByGoal = useMemo<Record<string, { count: number; exercises: { id: string; name: string; count: number; exercise?: Exercise }[] }>>(() => {
    const result: Record<string, { count: number; exercises: { id: string; name: string; count: number; exercise?: Exercise }[] }> = {};

    (Object.entries(teamMetrics.exerciseUsage) as [string, number][]).forEach(([exId, count]) => {
      const exercise = exercises.find(e => e.id === exId);
      if (!exercise) return;

      if (exerciseSearch.trim()) {
        const query = exerciseSearch.toLowerCase();
        const matchesName = exercise.name?.toLowerCase().includes(query);
        const matchesGoal = Array.isArray(exercise.goal)
          ? exercise.goal.some(g => g.toLowerCase().includes(query))
          : exercise.goal?.toLowerCase().includes(query);
        if (!matchesName && !matchesGoal) return;
      }

      const goals = Array.isArray(exercise.goal) && exercise.goal.length > 0
        ? exercise.goal
        : [exercise.goal || 'Allgemeines Training'];

      goals.forEach(goal => {
        const key = goal.trim() || 'Allgemeines Training';
        if (!result[key]) {
          result[key] = { count: 0, exercises: [] };
        }
        result[key].count += count;
        result[key].exercises.push({
          id: exId,
          name: exercise.name,
          count,
          exercise
        });
      });
    });

    // Sort exercises within each goal by frequency
    Object.keys(result).forEach(key => {
      result[key].exercises.sort((a, b) => b.count - a.count);
    });

    return result;
  }, [teamMetrics.exerciseUsage, exercises, exerciseSearch]);

  // Top 10 most used exercises by this team
  const topExercisesList = useMemo(() => {
    return (Object.entries(teamMetrics.exerciseUsage) as [string, number][])
      .map(([id, count]) => {
        const exercise = exercises.find(e => e.id === id);
        return {
          id,
          count,
          exercise,
          name: exercise?.name || 'Übung'
        };
      })
      .filter((item): item is { id: string; count: number; exercise: Exercise; name: string } => item.exercise !== undefined)
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [teamMetrics.exerciseUsage, exercises]);

  // Tactical Principles Comparison: Which defined club principles are trained vs. untrained for this team
  const principlesAnalysis = useMemo(() => {
    const allPrinciplesList: { name: string; phase: string; count: number }[] = [];

    TACTICAL_PRINCIPLES_DATA.forEach(group => {
      group.principles.forEach(p => {
        // Match either full text or main name
        let count = 0;
        (Object.entries(teamMetrics.principles) as [string, number][]).forEach(([prName, prCount]) => {
          if (
            prName.toLowerCase().includes(p.name.toLowerCase()) || 
            (p.fullText && prName.toLowerCase().includes(p.fullText.toLowerCase()))
          ) {
            count += prCount;
          }
        });
        allPrinciplesList.push({
          name: p.fullText || p.name,
          phase: group.phase,
          count
        });
      });
    });

    const trained = allPrinciplesList.filter(p => p.count > 0).sort((a, b) => b.count - a.count);
    const untrained = allPrinciplesList.filter(p => p.count === 0);

    return { trained, untrained };
  }, [teamMetrics.principles]);

  // Cross-team comparison stats
  const crossTeamStats = useMemo(() => {
    return distinctTeams.map(teamName => {
      const teamSessions = sessions.filter(s => (s.team || '').trim().toLowerCase() === teamName.toLowerCase());
      const sessionCount = teamSessions.length;
      let totalMins = 0;
      const exSet = new Set<string>();
      const phasesCount: Record<string, number> = {};

      teamSessions.forEach(s => {
        totalMins += Number(s.durationMinutes) || 90;
        const { mainPhases } = getSessionGamePhases(s, exercises);
        mainPhases.forEach(p => {
          phasesCount[p] = (phasesCount[p] || 0) + 1;
        });
        (s.exerciseIds || []).forEach(item => {
          const ids = Array.isArray(item) ? item : [item];
          ids.forEach(id => {
            if (id) exSet.add(id.split('-split-')[0]);
          });
        });
      });

      const topPhase = Object.entries(phasesCount).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
      const avgDur = sessionCount > 0 ? Math.round(totalMins / sessionCount) : 0;
      const latestDate = teamSessions
        .map(s => s.date)
        .filter(Boolean)
        .sort()
        .pop();

      return {
        team: teamName,
        sessionCount,
        totalHours: Math.round((totalMins / 60) * 10) / 10,
        avgDur,
        uniqueExercises: exSet.size,
        topPhase,
        latestDate: latestDate ? new Date(latestDate.includes('T') ? latestDate : `${latestDate}T00:00:00`).toLocaleDateString('de-DE') : '-'
      };
    }).sort((a, b) => b.sessionCount - a.sessionCount);
  }, [distinctTeams, sessions]);

  const toggleGoal = (goal: string) => {
    setExpandedGoals(prev => ({
      ...prev,
      [goal]: !prev[goal]
    }));
  };

  const handleExClick = (exercise: Exercise) => {
    setSelectedEx(exercise);
    setIsPreviewOpen(true);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="max-w-5xl w-[96vw] max-h-[92vh] flex flex-col p-0 overflow-hidden rounded-2xl border border-slate-200/80 shadow-xl bg-slate-50/40 gap-0">
        
        {/* Header Bar */}
        <div className="bg-white px-6 py-4 shrink-0 border-b border-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-medium text-slate-500">
                CoachCanvas Analytics Cockpit · Team-spezifische Auswertung
              </p>
              <DialogTitle className="text-lg font-bold tracking-tight text-slate-900 mt-0.5">
                Trainings-DNA & Auswertung
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                Präzise Analysen von Spielphasen, Belastungsprofilen und Übungsschwerpunkten – strikt getrennt nach Mannschaften.
              </DialogDescription>
            </div>

            {/* Quick Actions (CSV Audit, Print & Close) */}
            <div className="flex items-center gap-2 self-end sm:self-start shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsAuditOpen(true)}
                className="border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-xl h-8.5 gap-1.5 cursor-pointer"
                title="Feld-Nutzungs- & Übungs-Audit als CSV exportieren"
              >
                <FileSpreadsheet size={13} className="text-emerald-600" />
                <span className="hidden sm:inline">CSV-Audit (Rework)</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium rounded-xl h-8.5 gap-1.5 cursor-pointer"
                title="Drucken / PDF-Export"
              >
                <Printer size={13} />
                <span className="hidden sm:inline">Drucken</span>
              </Button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Schließen"
              >
                <X size={18} />
              </button>
            </div>
          </div>
        </div>

        {/* 1. SEPARATED TEAM SELECTOR STRIP */}
        <div className="bg-slate-50/70 px-6 py-3 border-b border-slate-100 shrink-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
              <Shield size={12} className="text-emerald-600" />
              Mannschaft auswählen (strikte Datentrennung)
            </span>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {distinctTeams.length} {distinctTeams.length === 1 ? 'Team erfasst' : 'Teams erfasst'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
            {distinctTeams.map((teamName) => {
              const isSelected = selectedTeam === teamName && activeTab !== 'comparison';
              const count = sessions.filter(s => (s.team || '').trim().toLowerCase() === teamName.toLowerCase()).length;
              return (
                <button
                  key={teamName}
                  onClick={() => {
                    setSelectedTeam(teamName);
                    if (activeTab === 'comparison') setActiveTab('tactics');
                  }}
                  className={`px-3 py-1.5 rounded-xl font-medium text-xs flex items-center gap-1.5 shrink-0 transition-all border cursor-pointer tabular-nums ${
                    isSelected
                      ? "bg-slate-900 text-white border-slate-900 shadow-2xs font-semibold"
                      : "bg-white text-slate-700 border-slate-200/80 hover:bg-slate-100/70"
                  }`}
                >
                  <Users size={13} className={isSelected ? "text-emerald-400" : "text-slate-400"} />
                  <span>{teamName}</span>
                  <span className={`text-[11px] font-mono ${
                    isSelected ? "text-slate-300" : "text-slate-400"
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}

            {/* Direct Tab to Multi-Team Comparison */}
            <button
              onClick={() => setActiveTab('comparison')}
              className={`px-3 py-1.5 rounded-xl font-medium text-xs flex items-center gap-1.5 shrink-0 transition-all border cursor-pointer ${
                activeTab === 'comparison'
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs font-semibold"
                  : "bg-white text-slate-700 border-slate-200/80 hover:bg-slate-100/70"
              }`}
            >
              <TrendingUp size={13} />
              <span>Mannschafts-Vergleich</span>
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">

          {activeTab === 'comparison' ? (
            /* TAB: MULTI-TEAM COMPARISON */
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                    <TrendingUp className="text-indigo-600" size={20} />
                    Vereins- & Jahrgangsvergleich (NLZ-Übersicht)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Gegenüberstellung aller Mannschaften zur Sicherung der Vereinsphilosophie und Trainingskontinuität.
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <Table>
                  <TableHeader className="bg-slate-50/80">
                    <TableRow>
                      <TableHead className="font-bold text-xs text-slate-700">Mannschaft</TableHead>
                      <TableHead className="font-bold text-xs text-slate-700 text-center">Einheiten</TableHead>
                      <TableHead className="font-bold text-xs text-slate-700 text-center">Gesamtzeit</TableHead>
                      <TableHead className="font-bold text-xs text-slate-700 text-center">Ø Dauer</TableHead>
                      <TableHead className="font-bold text-xs text-slate-700 text-center">Übungs-Varianz</TableHead>
                      <TableHead className="font-bold text-xs text-slate-700">Top-Spielphase</TableHead>
                      <TableHead className="font-bold text-xs text-slate-700 text-right">Letztes Training</TableHead>
                      <TableHead className="font-bold text-xs text-slate-700 text-right">Aktion</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {crossTeamStats.map((item) => (
                      <TableRow key={item.team} className="hover:bg-slate-50/60 tabular-nums">
                        <TableCell className="font-semibold text-slate-900">
                          {item.team}
                        </TableCell>
                        <TableCell className="text-center font-semibold text-slate-700 font-mono">
                          {item.sessionCount}
                        </TableCell>
                        <TableCell className="text-center text-xs font-medium text-slate-600">
                          {item.totalHours} Std.
                        </TableCell>
                        <TableCell className="text-center text-xs font-medium text-slate-600">
                          {item.avgDur} Min.
                        </TableCell>
                        <TableCell className="text-center font-medium text-xs text-emerald-700">
                          {item.uniqueExercises} Übungen
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[11px] font-semibold bg-slate-50">
                            {item.topPhase}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right text-xs text-slate-500">
                          {item.latestDate}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setSelectedTeam(item.team);
                              setActiveTab('tactics');
                            }}
                            className="text-xs font-bold text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50 h-7 px-2.5"
                          >
                            Details <ChevronRight size={13} />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          ) : (
            /* ACTIVE TEAM DASHBOARD */
            <div className="space-y-6">
              {/* Context & Timeframe Filter Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-black text-sm shrink-0">
                    <Shield size={18} />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 leading-tight">
                      Aktives Team: {selectedTeam}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Alle folgenden Kennzahlen beziehen sich exklusiv auf die {teamMetrics.totalSessions} Einheiten dieses Teams.
                    </p>
                  </div>
                </div>

                {/* Time range switcher */}
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl shrink-0 self-start sm:self-center">
                  {(['all', '30days', '90days', 'season'] as TimeRange[]).map((range) => {
                    const labels: Record<TimeRange, string> = {
                      all: "Gesamt",
                      '30days': "30 Tage",
                      '90days': "90 Tage",
                      season: "Saison"
                    };
                    const isSelected = timeRange === range;
                    return (
                      <button
                        key={range}
                        onClick={() => setTimeRange(range)}
                        className={`text-xs px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                          isSelected
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {labels[range]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* KPI CARDS FOR SELECTED TEAM */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
                <div className="bg-white p-4 rounded-xl border border-slate-200/80">
                  <div className="flex items-center justify-between text-slate-500 mb-1.5">
                    <span className="text-[11px] font-medium">Einheiten</span>
                    <Calendar size={15} className="text-emerald-600" />
                  </div>
                  <div className="text-2xl font-bold text-slate-900">
                    {teamMetrics.totalSessions}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    im gewählten Zeitraum
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200/80">
                  <div className="flex items-center justify-between text-slate-500 mb-1.5">
                    <span className="text-[11px] font-medium">Netto-Trainingszeit</span>
                    <Clock size={15} className="text-blue-600" />
                  </div>
                  <div className="text-2xl font-bold text-slate-900">
                    {teamMetrics.totalHours} <span className="text-sm font-medium text-slate-500">Std.</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Ø {teamMetrics.avgDuration} Min. pro Einheit
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200/80">
                  <div className="flex items-center justify-between text-slate-500 mb-1.5">
                    <span className="text-[11px] font-medium">Übungs-Varianz</span>
                    <Dumbbell size={15} className="text-purple-600" />
                  </div>
                  <div className="text-2xl font-bold text-slate-900">
                    {teamMetrics.uniqueExercisesCount}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    verschiedene Übungen eingesetzt
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200/80">
                  <div className="flex items-center justify-between text-slate-500 mb-1.5">
                    <span className="text-[11px] font-medium">Haupt-Fokus</span>
                    <Target size={15} className="text-amber-500" />
                  </div>
                  <div className="text-sm font-bold text-slate-900 truncate" title={teamMetrics.topGamePhase}>
                    {teamMetrics.topGamePhase}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 truncate" title={teamMetrics.topPrinciple}>
                    {teamMetrics.topPrinciple !== 'Noch keine Angabe' ? `Prinzip: ${teamMetrics.topPrinciple}` : 'Kein Prinzip zugeordnet'}
                  </div>
                </div>
              </div>

              {/* TAB SELECTOR */}
              <div className="flex items-center gap-1.5 border-b border-slate-200 pb-2">
                <button
                  onClick={() => setActiveTab('tactics')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    activeTab === 'tactics'
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Target size={14} />
                  <span>1. Spielphasen & Spielprinzipien</span>
                </button>

                <button
                  onClick={() => setActiveTab('load')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    activeTab === 'load'
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Activity size={14} />
                  <span>2. Belastung & Zeiten</span>
                </button>

                <button
                  onClick={() => setActiveTab('exercises')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    activeTab === 'exercises'
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Dumbbell size={14} />
                  <span>3. Übungs-Hitliste & Schwerpunkte</span>
                </button>
              </div>

              {/* TAB 1: TACTICS & GAME PHASES */}
              {activeTab === 'tactics' && (
                <div className="space-y-6">
                  {/* Game Phases Breakdown strictly based on Sessions */}
                  <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="font-black text-slate-900 text-sm sm:text-base flex items-center gap-2">
                          <Target className="text-emerald-600 shrink-0" size={18} />
                          Spielphasen-Verteilung (Grundlage: {teamMetrics.totalSessions} Einheiten)
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Jede einzelne Trainingseinheit von {selectedTeam} bildet die Berechnungsgrundlage – 1 Einheit = 1 Zählung (keine Wochen oder Rahmenpläne).
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 self-start sm:self-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                          <Calendar size={12} className="text-emerald-600" />
                          Einheiten-Basis: {teamMetrics.totalSessions} Trainings
                        </span>
                      </div>
                    </div>

                    <div className="space-y-3 pt-1">
                      {Object.keys(GAME_PHASE_CONFIG).map((phaseKey) => {
                        const config = GAME_PHASE_CONFIG[phaseKey];
                        const data = teamMetrics.gamePhaseSessions[phaseKey] || { count: 0, sessions: [], subPhasesCount: {} };
                        const count = data.count;
                        const pct = teamMetrics.totalSessions > 0
                          ? Math.round((count / teamMetrics.totalSessions) * 100)
                          : 0;
                        const isExpanded = expandedPhases[phaseKey];
                        const subPhasesEntries = (Object.entries(data.subPhasesCount) as [string, number][]).sort((a, b) => b[1] - a[1]);

                        return (
                          <div 
                            key={phaseKey} 
                            className={`rounded-2xl border transition-all ${
                              count > 0 ? "bg-slate-50/50 border-slate-200/80" : "bg-slate-50/30 border-slate-100 opacity-70"
                            }`}
                          >
                            <div className="p-3.5 space-y-2">
                              {/* Header Row */}
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-lg shrink-0">{config.icon}</span>
                                  <div>
                                    <span className="text-xs sm:text-sm font-black text-slate-900">
                                      {config.label}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 self-end sm:self-center">
                                  <span className="text-xs text-slate-600 font-semibold font-mono">
                                    <span className="font-black text-slate-900 text-sm">{count}</span> von {teamMetrics.totalSessions} Einheiten
                                  </span>
                                  <Badge className={`${config.badge} font-mono font-black text-xs px-2 py-0.5 border`}>
                                    {pct}%
                                  </Badge>

                                  {count > 0 && (
                                    <button
                                      onClick={() => setExpandedPhases(prev => ({ ...prev, [phaseKey]: !prev[phaseKey] }))}
                                      className="p-1 rounded-lg hover:bg-slate-200/60 text-slate-500 hover:text-slate-800 transition-colors ml-1 cursor-pointer"
                                      title={isExpanded ? "Einheiten verbergen" : "Einheiten auflisten"}
                                    >
                                      {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Progress bar */}
                              <div className="h-2 w-full bg-slate-200/60 rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${config.bar} transition-all duration-500`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>

                              {/* Sub-phases distribution in these sessions */}
                              {subPhasesEntries.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Unterphasen in Einheiten:
                                  </span>
                                  {subPhasesEntries.slice(0, 5).map(([subName, subCount]) => (
                                    <span 
                                      key={subName}
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-medium text-slate-700 shadow-2xs"
                                    >
                                      <span>{subName}</span>
                                      <span className="font-bold font-mono text-emerald-700">{subCount}x</span>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Expandable list of exact training sessions with this phase */}
                            <AnimatePresence>
                              {isExpanded && count > 0 && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.15 }}
                                  className="overflow-hidden border-t border-slate-200/60 bg-white rounded-b-2xl"
                                >
                                  <div className="p-3 space-y-2">
                                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider px-1">
                                      {count} Trainingseinheiten mit Schwerpunkt „{phaseKey}“:
                                    </div>
                                    <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto pr-1">
                                      {data.sessions.map((s, idx) => {
                                        const sessionDate = s.date 
                                          ? new Date(s.date.includes('T') ? s.date : `${s.date}T00:00:00`).toLocaleDateString('de-DE') 
                                          : (s.createdAt ? new Date(s.createdAt).toLocaleDateString('de-DE') : 'Datum n.a.');
                                        const exerciseCount = (s.exerciseIds || []).length;
                                        const dur = s.durationMinutes || 90;

                                        return (
                                          <div key={s.id || idx} className="py-2 px-2 flex items-center justify-between gap-3 text-xs hover:bg-slate-50 rounded-lg">
                                            <div className="min-w-0 flex items-center gap-2.5">
                                              <span className="font-mono font-bold text-slate-500 shrink-0 text-[11px] bg-slate-100 px-1.5 py-0.5 rounded">
                                                {sessionDate}
                                              </span>
                                              <div className="min-w-0">
                                                <div className="font-bold text-slate-800 truncate">
                                                  {s.learningGoal || s.weeklyGoal || s.notes || `Trainingseinheit #${idx + 1}`}
                                                </div>
                                                {s.principle && (
                                                  <div className="text-[10px] text-emerald-700 truncate">
                                                    Prinzip: {s.principle}
                                                  </div>
                                                )}
                                              </div>
                                            </div>

                                            <div className="flex items-center gap-2 shrink-0 text-[11px] text-slate-500 font-mono">
                                              <span>{dur} Min.</span>
                                              <span>•</span>
                                              <span className="text-slate-700 font-semibold">{exerciseCount} Übungen</span>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}

                      {/* Sessions without assigned game phase */}
                      {teamMetrics.sessionsWithoutPhase.length > 0 && (
                        <div className="p-3.5 rounded-2xl bg-slate-50 border border-dashed border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 text-slate-600">
                            <span className="text-base">⚪</span>
                            <div>
                              <span className="font-bold text-slate-800">
                                Ohne definierte Spielphase: {teamMetrics.sessionsWithoutPhase.length} Einheiten
                              </span>
                              <span className="text-slate-500 ml-1.5 text-[11px]">
                                ({teamMetrics.totalSessions > 0 ? Math.round((teamMetrics.sessionsWithoutPhase.length / teamMetrics.totalSessions) * 100) : 0}% aller Einheiten)
                              </span>
                            </div>
                          </div>
                          <span className="text-[10px] text-slate-400 font-medium">
                            Tipp: Im Einheiten-Editor Spielphase hinterlegen
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Principles Ranking: Trained vs Untrained */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Top Trained Principles */}
                    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
                      <h4 className="font-black text-slate-900 text-sm flex items-center gap-2">
                        <Award className="text-amber-500" size={16} />
                        Trainierte Spielprinzipien ({principlesAnalysis.trained.length})
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Diese Prinzipien wurden in den Einheiten von {selectedTeam} bereits gefördert:
                      </p>

                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {principlesAnalysis.trained.length === 0 ? (
                          <p className="text-xs text-slate-400 italic py-4 text-center">
                            Bisher keine spezifischen Spielprinzipien in den Einheiten hinterlegt.
                          </p>
                        ) : (
                          principlesAnalysis.trained.map((p, idx) => (
                            <div key={idx} className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                              <div className="flex items-center gap-2 min-w-0 pr-2">
                                <span className="w-5 h-5 rounded-md bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-[10px] shrink-0">
                                  {idx + 1}
                                </span>
                                <span className="font-bold text-slate-800 truncate" title={p.name}>
                                  {p.name}
                                </span>
                              </div>
                              <Badge className="bg-emerald-600 text-white font-bold text-[10px] shrink-0">
                                {p.count}x trainiert
                              </Badge>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Untrained Principles / Opportunity Radar */}
                    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
                      <h4 className="font-black text-slate-900 text-sm flex items-center gap-2">
                        <Sparkles className="text-indigo-600" size={16} />
                        Noch ungenutzte Prinzipien ({principlesAnalysis.untrained.length})
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Taktische Impulse aus der Vereinsphilosophie für die nächsten Trainingswochen:
                      </p>

                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {principlesAnalysis.untrained.slice(0, 8).map((p, idx) => (
                          <div key={idx} className="flex items-center justify-between p-2 rounded-xl bg-slate-50/60 border border-slate-100 text-xs">
                            <span className="font-semibold text-slate-700 truncate pr-2" title={p.name}>
                              {p.name}
                            </span>
                            <Badge variant="outline" className="text-[10px] text-slate-400 border-slate-200 shrink-0">
                              0x genutzt
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: LOAD & TIME PROFILE */}
              {activeTab === 'load' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Intensity Distribution */}
                    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
                      <h4 className="font-black text-slate-900 text-sm flex items-center gap-2">
                        <Flame className="text-rose-500" size={16} />
                        Körperliche Belastung (Intensität)
                      </h4>
                      <p className="text-xs text-slate-500">
                        Wie hoch war die physische Intensität in den Trainingseinheiten von {selectedTeam}?
                      </p>

                      <div className="space-y-3">
                        {[
                          { label: "High (Hoch)", key: "High", bar: "bg-rose-500" },
                          { label: "Medium (Mittel)", key: "Medium", bar: "bg-amber-500" },
                          { label: "Low (Niedrig)", key: "Low", bar: "bg-emerald-500" },
                          { label: "Recovery (Regeneration)", key: "Recovery", bar: "bg-blue-500" }
                        ].map(item => {
                          const count = teamMetrics.intensities[item.key] || 0;
                          const pct = teamMetrics.totalSessions > 0
                            ? Math.round((count / teamMetrics.totalSessions) * 100)
                            : 0;
                          return (
                            <div key={item.key} className="space-y-1">
                              <div className="flex items-center justify-between text-xs font-bold">
                                <span>{item.label}</span>
                                <span className="font-mono text-slate-600">{count}x ({pct}%)</span>
                              </div>
                              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                                <div className={`h-full ${item.bar}`} style={{ width: `${pct}%` }} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Cognitive Load */}
                    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
                      <h4 className="font-black text-slate-900 text-sm flex items-center gap-2">
                        <Brain className="text-indigo-600" size={16} />
                        Kognitive Belastung (Entscheidungsdruck)
                      </h4>
                      <p className="text-xs text-slate-500">
                        Erfasste kognitive Beanspruchung der Spieler in den Übungsformen:
                      </p>

                      <div className="space-y-3">
                        {[
                          { label: "Hoch (Hohe Wahrnehmung / Stress)", key: "Hoch", bar: "bg-purple-500" },
                          { label: "Mittel (Reguläre Spielformen)", key: "Mittel", bar: "bg-blue-500" },
                          { label: "Niedrig (Wiederholungen / Technik)", key: "Niedrig", bar: "bg-teal-500" }
                        ].map(item => {
                          const count = teamMetrics.cognitiveLoads[item.key] || 0;
                          const pct = teamMetrics.totalSessions > 0
                            ? Math.round((count / teamMetrics.totalSessions) * 100)
                            : 0;
                          return (
                            <div key={item.key} className="space-y-1">
                              <div className="flex items-center justify-between text-xs font-bold">
                                <span>{item.label}</span>
                                <span className="font-mono text-slate-600">{count}x ({pct}%)</span>
                              </div>
                              <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                                <div className={`h-full ${item.bar}`} style={{ width: `${pct}%` }} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Net Time breakdown by Training Category */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
                    <h4 className="font-black text-slate-900 text-sm flex items-center gap-2">
                      <Clock className="text-blue-600" size={16} />
                      Netto-Zeiteinteilung nach Trainingskategorien
                    </h4>
                    <p className="text-xs text-slate-500">
                      Verteilung der Trainingsminuten auf dem Platz für {selectedTeam}:
                    </p>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: "Aufwärmen", mins: teamMetrics.categoryTotals.aufwaermen, color: "text-amber-600 bg-amber-50 border-amber-200" },
                        { label: "Üben (Hauptteil I)", mins: teamMetrics.categoryTotals.ueben, color: "text-blue-600 bg-blue-50 border-blue-200" },
                        { label: "Spielen (Hauptteil II)", mins: teamMetrics.categoryTotals.spielen, color: "text-emerald-600 bg-emerald-50 border-emerald-200" },
                        { label: "Athletik", mins: teamMetrics.categoryTotals.athletik, color: "text-purple-600 bg-purple-50 border-purple-200" }
                      ].map(cat => (
                        <div key={cat.label} className={`p-4 rounded-xl border ${cat.color}`}>
                          <div className="text-[11px] font-bold uppercase tracking-wider opacity-80">
                            {cat.label}
                          </div>
                          <div className="text-xl font-black mt-1">
                            {cat.mins} <span className="text-xs font-semibold">Minuten</span>
                          </div>
                          <div className="text-[10px] opacity-75 mt-0.5">
                            {Math.round((cat.mins / 60) * 10) / 10} Gesamtstunden
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: EXERCISES & GOALS (UPGRADED VERSION OF ORIGINAL) */}
              {activeTab === 'exercises' && (
                <div className="space-y-6">
                  {/* Top 10 Exercises of this team */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-black text-slate-900 text-sm flex items-center gap-2">
                          <Award className="text-amber-500" size={16} />
                          Meistgenutzte Übungen von {selectedTeam} (Top 10)
                        </h4>
                        <p className="text-xs text-slate-500">
                          Die absoluten Dauerbrenner auf dem Platz – klicke auf eine Übung für die Detailgrafik.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {topExercisesList.map((item, idx) => (
                        <div
                          key={item.id}
                          onClick={() => item.exercise && handleExClick(item.exercise)}
                          className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-emerald-50/50 border border-slate-200/80 transition-all cursor-pointer group"
                        >
                          <div className="flex items-center gap-3 min-w-0 pr-2">
                            <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-black text-xs shrink-0">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <h5 className="font-bold text-slate-900 text-xs truncate group-hover:text-emerald-700">
                                {item.name}
                              </h5>
                              <span className="text-[10px] text-slate-400">
                                {item.exercise?.type || 'Übung'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <Badge className="bg-slate-900 text-white font-bold text-xs">
                              {item.count}x
                            </Badge>
                            <Eye size={14} className="text-slate-400 group-hover:text-emerald-600 transition-colors" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Exercises grouped by Training Goal (Original view upgraded) */}
                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h4 className="font-black text-slate-900 text-sm flex items-center gap-2">
                          <Layers className="text-indigo-600" size={16} />
                          Übungen nach Trainingsziel ({Object.keys(exercisesByGoal).length} Ziele)
                        </h4>
                        <p className="text-xs text-slate-500">
                          Strukturierte Aufschlüsselung der Einheiten von {selectedTeam} nach Übungsschwerpunkten.
                        </p>
                      </div>

                      {/* Search in Goals / Exercises */}
                      <div className="relative w-full sm:w-64">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <Input
                          placeholder="Übung oder Ziel filtern..."
                          value={exerciseSearch}
                          onChange={(e) => setExerciseSearch(e.target.value)}
                          className="pl-8.5 h-8.5 text-xs rounded-xl border-slate-200"
                        />
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      {Object.keys(exercisesByGoal).length === 0 ? (
                        <p className="text-xs text-slate-400 text-center py-6">
                          Keine Übungen für den aktuellen Filter gefunden.
                        </p>
                      ) : (
                        (Object.entries(exercisesByGoal) as [string, { count: number; exercises: { id: string; name: string; count: number; exercise?: Exercise }[] }][])
                          .sort((a, b) => b[1].count - a[1].count)
                          .map(([goal, goalData]) => {
                            const isExpanded = expandedGoals[goal];
                            return (
                              <div key={goal} className="bg-slate-50/70 border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                                <button
                                  onClick={() => toggleGoal(goal)}
                                  className="w-full flex items-center justify-between p-3 hover:bg-slate-100/80 transition-colors text-left cursor-pointer"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0 pr-2">
                                    {isExpanded ? (
                                      <ChevronDown className="text-emerald-600 shrink-0" size={16} />
                                    ) : (
                                      <ChevronRight className="text-slate-400 shrink-0" size={16} />
                                    )}
                                    <span className="font-bold text-slate-800 text-xs truncate">
                                      {goal}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider hidden sm:inline">
                                      Häufigkeit:
                                    </span>
                                    <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full text-xs font-bold">
                                      {goalData.count}x
                                    </span>
                                  </div>
                                </button>

                                <AnimatePresence>
                                  {isExpanded && (
                                    <motion.div
                                      initial={{ height: 0, opacity: 0 }}
                                      animate={{ height: 'auto', opacity: 1 }}
                                      exit={{ height: 0, opacity: 0 }}
                                      transition={{ duration: 0.15 }}
                                      className="overflow-hidden"
                                    >
                                      <div className="p-3 pt-0 border-t border-slate-200/60 bg-white">
                                        <Table>
                                          <TableHeader>
                                            <TableRow className="border-none hover:bg-transparent">
                                              <TableHead className="h-7 text-[10px] uppercase font-bold text-slate-400">Übungsname</TableHead>
                                              <TableHead className="h-7 text-[10px] uppercase font-bold text-slate-400 text-right">Einsätze</TableHead>
                                            </TableRow>
                                          </TableHeader>
                                          <TableBody>
                                            {goalData.exercises.map((item, idx) => (
                                              <TableRow
                                                key={idx}
                                                className="hover:bg-emerald-50/50 border-slate-100 cursor-pointer group"
                                                onClick={() => item.exercise && handleExClick(item.exercise)}
                                              >
                                                <TableCell className="py-2 text-xs font-semibold text-slate-700">
                                                  <div className="flex items-center gap-2">
                                                    <span>{item.name}</span>
                                                    <Eye className="w-3.5 h-3.5 text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                                                  </div>
                                                </TableCell>
                                                <TableCell className="py-2 text-xs text-right font-mono font-bold text-slate-600">
                                                  {item.count}
                                                </TableCell>
                                              </TableRow>
                                            ))}
                                          </TableBody>
                                        </Table>
                                      </div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            );
                          })
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>

      {/* Exercise Detail Graphic Modal */}
      <ExercisePreviewDialog
        exercise={selectedEx}
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
      />

      {/* Feature Rework CSV Audit Modal */}
      <SessionAuditCsvModal
        isOpen={isAuditOpen}
        onClose={() => setIsAuditOpen(false)}
        sessions={sessions}
      />
    </Dialog>
  );
}
