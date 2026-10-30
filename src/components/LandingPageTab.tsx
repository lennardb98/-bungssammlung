import React, { useState, useEffect, useMemo } from "react";
import { useAuth } from "./AuthProvider";
import { subscribeToPeriodizationPlans, subscribeToSessions, updateSession, subscribeToClubSettings, subscribeToExercises, savePeriodizationPlan, subscribeToTeams } from "@/lib/db";
import { PeriodizationPlan, TrainingSession, MesoWeek, ClubSetting, Exercise, Team } from "@/types";
import { findCurrentOrClosestWeekId, getCalculatedDateForDay, getISOWeekNumber, formatDateGerman } from "./PeriodizationTab";
import { ReadOnlyWeeklyDramaturgyTable } from "./ReadOnlyWeeklyDramaturgyTable";
import { SessionDetailModal } from "./SessionDetailModal";
import { VereinsAdminCalendarView } from "./VereinsAdminCalendarView";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Calendar,
  Layers,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Clock,
  Swords,
  Shield,
  Activity,
  Flame,
  MessageSquare,
  Lightbulb,
  Check,
  ChevronRight,
  ChevronLeft,
  PenTool,
  Folder,
  Trophy,
  AlertCircle,
  HelpCircle,
  Zap,
  Save,
  SlidersHorizontal,
  Plus,
  Minus,
  CalendarDays,
  RotateCcw
} from "lucide-react";

interface LandingPageTabProps {
  onNavigateTab: (tab: string) => void;
  userName?: string;
  userRole?: string;
  onPlanSessionDirect?: (prefillData: any) => void;
  onEditSessionDirect?: (sessionId: string) => void;
}

export const LandingPageTab: React.FC<LandingPageTabProps> = ({
  onNavigateTab,
  userName,
  userRole,
  onPlanSessionDirect,
  onEditSessionDirect,
}) => {
  const { user, profile, isVereinsadmin, isSuperuser } = useAuth();
  const [plans, setPlans] = useState<PeriodizationPlan[]>([]);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [clubSettings, setClubSettings] = useState<ClubSetting[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);

  // Vereinsadmin or Superuser toggle between standard Cockpit and Vereins-Kalender
  const canSwitchToCalendar = Boolean(isVereinsadmin || isSuperuser || profile?.role === "vereinsadmin");

  const [landingViewMode, setLandingViewMode] = useState<"cockpit" | "calendar">(() => {
    try {
      const saved = localStorage.getItem("landing_view_mode_admin");
      if (saved === "cockpit" || saved === "calendar") return saved;
    } catch {}
    return "calendar";
  });

  const handleViewModeChange = (mode: "cockpit" | "calendar") => {
    setLandingViewMode(mode);
    try {
      localStorage.setItem("landing_view_mode_admin", mode);
    } catch {}
  };

  // Reflection state
  const [reflectionPositive, setReflectionPositive] = useState("");
  const [reflectionImprovement, setReflectionImprovement] = useState("");
  const [reflectionTakeaway, setReflectionTakeaway] = useState("");
  const [isSavingReflection, setIsSavingReflection] = useState(false);
  const [reflectionSavedSuccess, setReflectionSavedSuccess] = useState(false);

  // Session detail modal state
  const [selectedSessionForDetail, setSelectedSessionForDetail] = useState<TrainingSession | null>(null);

  // Subscriptions
  useEffect(() => {
    setLoading(true);
    const unsubPlans = subscribeToPeriodizationPlans((loadedPlans) => {
      setPlans(loadedPlans);
      setLoading(false);
    });
    const unsubSessions = subscribeToSessions((loadedSessions) => {
      setSessions(loadedSessions);
    });
    const unsubExercises = subscribeToExercises((loadedExercises) => {
      setExercises(loadedExercises);
    });
    const unsubClubSettings = subscribeToClubSettings((loadedSettings) => {
      setClubSettings(loadedSettings);
    });
    const unsubTeams = subscribeToTeams((loadedTeams) => {
      setTeams(loadedTeams);
    });

    return () => {
      unsubPlans();
      unsubSessions();
      unsubExercises();
      unsubClubSettings();
      unsubTeams();
    };
  }, []);

  // Club background setting for the current user's verein
  const activeClubSetting = useMemo(() => {
    if (!clubSettings || clubSettings.length === 0) return null;
    if (profile?.verein?.trim()) {
      const match = clubSettings.find(
        (s) => s.verein.toLowerCase().trim() === profile.verein?.toLowerCase().trim() && s.backgroundImage
      );
      if (match) return match;
    }
    // Fallback to SV Meppen or any club setting that has a background image
    const meppen = clubSettings.find(s => s.verein.toLowerCase().includes("meppen") && s.backgroundImage);
    if (meppen) return meppen;
    return clubSettings.find((s) => Boolean(s.backgroundImage)) || null;
  }, [clubSettings, profile?.verein]);

  // Periodization visibility permissions for LandingPage
  // Superusers always see all plans. Admins, Vereinsadmins and Coaches only see their assigned/unlocked teams unless canSeeAllPeriodizations is explicitly granted.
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

  // Determine active plan (prioritize user team, then fallback to newest unlocked)
  const activePlan = useMemo(() => {
    if (!plans || plans.length === 0) return null;
    const permittedPlans = canSeeAllPeriodizations
      ? plans
      : plans.filter(p => {
          if (!p.team) return false;
          const norm = p.team.trim().toLowerCase();
          return allowedPeriodizationTeams.some(t => t.trim().toLowerCase() === norm);
        });

    if (permittedPlans.length === 0) return null;

    if (profile?.team) {
      const teamPlan = permittedPlans.find(
        (p) => p.team?.toLowerCase().trim() === profile.team?.toLowerCase().trim()
      );
      if (teamPlan) return teamPlan;
    }
    return permittedPlans[0] || null;
  }, [plans, profile?.team, canSeeAllPeriodizations, allowedPeriodizationTeams]);

  // Selected week for cockpit navigation (if coach switches week)
  const [selectedCockpitWeekId, setSelectedCockpitWeekId] = useState<string | null>(null);

  // Determine current week in the active plan
  const currentWeek = useMemo<MesoWeek | null>(() => {
    if (!activePlan || !activePlan.weeks || activePlan.weeks.length === 0) return null;
    if (selectedCockpitWeekId) {
      const found = activePlan.weeks.find((w) => w.id === selectedCockpitWeekId);
      if (found) return found;
    }
    const currentWeekId = findCurrentOrClosestWeekId(activePlan);
    const week = activePlan.weeks.find((w) => w.id === currentWeekId);
    return week || activePlan.weeks[0];
  }, [activePlan, selectedCockpitWeekId]);

  // Calculated KW for the selected week
  const currentKW = useMemo(() => {
    if (!currentWeek) return "";
    if (currentWeek.calendarWeek) return currentWeek.calendarWeek;
    if (activePlan?.startDate) {
      const monDate = getCalculatedDateForDay(activePlan.startDate, currentWeek.weekNumber, "Montag");
      const isoKw = getISOWeekNumber(monDate);
      if (isoKw) return isoKw;
    }
    return String(currentWeek.weekNumber);
  }, [currentWeek, activePlan?.startDate]);

  // Today string
  const todayStr = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }, []);

  // Most recent session (either closest past or upcoming)
  const recentSession = useMemo(() => {
    if (!sessions || sessions.length === 0) return null;
    
    // Sort sessions by date descending
    const sorted = [...sessions].sort((a, b) => {
      const dateA = a.date || "";
      const dateB = b.date || "";
      return dateB.localeCompare(dateA);
    });

    // If user has a team, prioritize team sessions
    if (profile?.team) {
      const teamSession = sorted.find(
        (s) => s.team?.toLowerCase().trim() === profile.team?.toLowerCase().trim()
      );
      if (teamSession) return teamSession;
    }

    return sorted[0];
  }, [sessions, profile?.team]);

  // Preload reflection if session changes
  useEffect(() => {
    if (recentSession) {
      // Parse notes or existing reflections if stored
      setReflectionPositive(recentSession.notes || "");
      setReflectionImprovement(recentSession.athleticNotes || "");
      setReflectionTakeaway(recentSession.goalkeeperNotes || "");
    }
  }, [recentSession?.id]);

  // Next Matchday data (from current or upcoming weeks)
  const nextMatchday = useMemo(() => {
    if (!activePlan || !activePlan.weeks) return null;

    // First check current week's nextMatchdayTransfer or days
    if (currentWeek?.nextMatchdayTransfer?.nextMatch) {
      const transfer = currentWeek.nextMatchdayTransfer;
      const matchDay = currentWeek.trainingDays?.find((d) => d.type === "match");
      const matchDate =
        transfer.matchdayDate ||
        matchDay?.date ||
        (activePlan.startDate && matchDay
          ? getCalculatedDateForDay(activePlan.startDate, currentWeek.weekNumber, matchDay.dayName)
          : "");

      return {
        opponent: transfer.nextMatch,
        date: matchDate,
        transferGoal: transfer.transferGoal,
        opponentDemands: transfer.opponentDemands,
        weekNumber: currentWeek.weekNumber,
        dayName: matchDay?.dayName || "Samstag",
      };
    }

    // Find any match in training days of current week
    const currentWeekMatch = currentWeek?.trainingDays?.find((d) => d.type === "match");
    if (currentWeekMatch) {
      const matchDate =
        currentWeekMatch.date ||
        (activePlan.startDate
          ? getCalculatedDateForDay(activePlan.startDate, currentWeek.weekNumber, currentWeekMatch.dayName)
          : "");
      return {
        opponent: currentWeekMatch.focus || "Meisterschaftsspiel",
        date: matchDate,
        transferGoal: currentWeek.learningGoal || currentWeek.tacticalFocus,
        opponentDemands: currentWeekMatch.notes || "Wettkampfspiel unter realen Bedingungen",
        weekNumber: currentWeek.weekNumber,
        dayName: currentWeekMatch.dayName,
      };
    }

    // Check future weeks
    for (const week of activePlan.weeks) {
      if (week.weekNumber >= (currentWeek?.weekNumber || 1)) {
        const match = week.trainingDays?.find((d) => d.type === "match");
        if (match) {
          const matchDate =
            match.date ||
            (activePlan.startDate
              ? getCalculatedDateForDay(activePlan.startDate, week.weekNumber, match.dayName)
              : "");
          return {
            opponent: week.nextMatchdayTransfer?.nextMatch || match.focus || "Ligaspiel",
            date: matchDate,
            transferGoal: week.nextMatchdayTransfer?.transferGoal || week.learningGoal,
            opponentDemands: week.nextMatchdayTransfer?.opponentDemands || match.notes,
            weekNumber: week.weekNumber,
            dayName: match.dayName,
          };
        }
      }
    }

    return null;
  }, [activePlan, currentWeek]);

  // Calculate days until next match
  const daysUntilMatch = useMemo(() => {
    if (!nextMatchday?.date) return null;
    try {
      const matchT = new Date(`${nextMatchday.date}T12:00:00`).getTime();
      const todayT = new Date(`${todayStr}T12:00:00`).getTime();
      const diffDays = Math.round((matchT - todayT) / (1000 * 60 * 60 * 24));
      return diffDays;
    } catch {
      return null;
    }
  }, [nextMatchday?.date, todayStr]);

  // Handle saving reflection notes to the session
  const handleSaveReflection = async () => {
    if (!recentSession) return;
    setIsSavingReflection(true);
    try {
      await updateSession(recentSession.id, {
        notes: reflectionPositive.trim(),
        athleticNotes: reflectionImprovement.trim(),
        goalkeeperNotes: reflectionTakeaway.trim(),
      });
      setReflectionSavedSuccess(true);
      setTimeout(() => setReflectionSavedSuccess(false), 3000);
    } catch (err) {
      console.error("Fehler beim Speichern der Reflexion:", err);
    } finally {
      setIsSavingReflection(false);
    }
  };

  return (
    <div className="relative space-y-6 md:space-y-8 pb-12 animate-in fade-in duration-300 text-left">
      {/* Dynamic Club Background Wallpaper */}
      {activeClubSetting?.backgroundImage && (
        <div 
          className="fixed inset-0 pointer-events-none z-0 transition-opacity duration-700 ease-in-out"
          style={{
            backgroundImage: `url(${activeClubSetting.backgroundImage})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            opacity: activeClubSetting.overlayOpacity !== undefined ? activeClubSetting.overlayOpacity : 0.35,
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-b from-slate-900/35 via-slate-900/15 to-slate-900/45 pointer-events-none" />
        </div>
      )}
      
      {/* ========================================================================= */}
      {/* 1. HEADER & GREETING BAR */}
      {/* ========================================================================= */}
      <div className={`relative z-10 rounded-2xl p-5 md:p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 ${
        activeClubSetting?.backgroundImage ? "bg-white/95 backdrop-blur-md" : "bg-white"
      }`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className={`text-xs font-black uppercase tracking-wider px-2.5 py-1 rounded-full border ${
              canSwitchToCalendar && landingViewMode === "calendar"
                ? "text-blue-700 bg-blue-50 border-blue-200/80"
                : "text-emerald-600 bg-emerald-50 border-emerald-200/60"
            }`}>
              {canSwitchToCalendar && landingViewMode === "calendar" ? "Mannschafts-Tabellen" : "Trainer-Cockpit"}
            </span>
            {canSwitchToCalendar && (
              <span className="text-xs font-extrabold text-amber-800 bg-amber-50 border border-amber-200/70 px-2.5 py-0.5 rounded-full">
                Vereinsadmin
              </span>
            )}
            {profile?.team && (
              <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-full flex items-center gap-1">
                ⚽ {profile.team}
              </span>
            )}
            {(profile?.verein || activeClubSetting?.verein) && (
              <span className="text-xs font-semibold text-slate-500 bg-slate-100/80 px-2.5 py-1 rounded-full flex items-center gap-1">
                🏟️ {profile?.verein || activeClubSetting?.verein}
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Willkommen zurück, {userName || "Trainer"}!
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 font-medium">
            {canSwitchToCalendar && landingViewMode === "calendar"
              ? "Tagesaktuelle Übersicht der Wochenziele und der 4-Tage-Trainingsdramaturgie für jede Mannschaft."
              : "Hier ist deine aktuelle Wochen-Übersicht, der jüngste Einheiten-Rückblick und der Ausblick auf den nächsten Matchday."}
          </p>
        </div>

        {/* View Mode Toggle & Quick Actions */}
        <div className="flex flex-wrap items-center gap-2 pt-1 md:pt-0 shrink-0">
          {/* Toggle for Vereinsadmin */}
          {canSwitchToCalendar && (
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/90 shadow-2xs mr-1">
              <button
                type="button"
                onClick={() => handleViewModeChange("calendar")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  landingViewMode === "calendar"
                    ? "bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/60"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-blue-600" />
                <span>Mannschaften</span>
              </button>
              <button
                type="button"
                onClick={() => handleViewModeChange("cockpit")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  landingViewMode === "cockpit"
                    ? "bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/60"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                <span>Trainer-Cockpit</span>
              </button>
            </div>
          )}

          <Button
            size="sm"
            onClick={() => onNavigateTab("sessions")}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl h-9 px-3.5 shadow-xs cursor-pointer gap-1.5"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Neue Einheit</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onNavigateTab("periodization")}
            className="border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-xl h-9 px-3.5 cursor-pointer gap-1.5"
          >
            <Layers className="w-3.5 h-3.5 text-emerald-600" />
            <span>Wochenplan</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onNavigateTab("designer")}
            className="text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 font-semibold text-xs rounded-xl h-9 px-3 cursor-pointer gap-1.5 hidden sm:flex"
          >
            <PenTool className="w-3.5 h-3.5 text-slate-400" />
            <span>Taktiktafel</span>
          </Button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VEREINSADMIN KALENDER-ANSICHT VS. KLASSISCHES TRAINER-COCKPIT */}
      {/* ========================================================================= */}
      {canSwitchToCalendar && landingViewMode === "calendar" ? (
        <div className="relative z-10">
          <VereinsAdminCalendarView
            sessions={sessions}
            exercises={exercises}
            plans={plans}
            teams={teams}
            userProfile={profile}
            isSuperuser={isSuperuser}
            onNavigateTab={onNavigateTab}
            onPlanSessionDirect={onPlanSessionDirect}
            onEditSessionDirect={onEditSessionDirect}
          />
        </div>
      ) : (
        <>
      {/* ========================================================================= */}
      {/* 2. WOCHEN-COCKPIT: NUR WOCHENDRAMATURGIE (BOX E AUS PERIODISIERUNGS-TAB) */}
      {/* ========================================================================= */}
      <section className="relative z-10 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-4 md:p-6 space-y-4">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <span className="p-1.5 rounded-lg bg-emerald-600 text-white shadow-xs">
              <Layers className="w-4 h-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                  Wochendramaturgie
                </h2>
                {currentWeek && (
                  <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 font-extrabold text-[11px] border-emerald-200">
                    KW {currentKW}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {activePlan ? (
                  <>Plan: <strong>{activePlan.title}</strong> {activePlan.team ? `(${activePlan.team})` : ""} • Verlauf der Trainingstage</>
                ) : (
                  "Kein aktiver Periodisierungsplan vorhanden. Erstelle einen im Periodisierungs-Tab."
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Week Selector buttons */}
            {activePlan?.weeks && activePlan.weeks.length > 1 && currentWeek && (
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80">
                <button
                  type="button"
                  disabled={activePlan.weeks.findIndex((w) => w.id === currentWeek.id) <= 0}
                  onClick={() => {
                    const idx = activePlan.weeks.findIndex((w) => w.id === currentWeek.id);
                    if (idx > 0) setSelectedCockpitWeekId(activePlan.weeks[idx - 1].id);
                  }}
                  className="p-1 rounded-lg hover:bg-white text-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  title="Vorherige Kalenderwoche"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-black text-slate-800 px-2 min-w-[5rem] text-center">
                  KW {currentKW}
                </span>
                <button
                  type="button"
                  disabled={activePlan.weeks.findIndex((w) => w.id === currentWeek.id) >= activePlan.weeks.length - 1}
                  onClick={() => {
                    const idx = activePlan.weeks.findIndex((w) => w.id === currentWeek.id);
                    if (idx < activePlan.weeks.length - 1) setSelectedCockpitWeekId(activePlan.weeks[idx + 1].id);
                  }}
                  className="p-1 rounded-lg hover:bg-white text-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  title="Nächste Kalenderwoche"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <Button
              size="sm"
              variant="outline"
              onClick={() => onNavigateTab("periodization")}
              className="text-xs font-bold text-emerald-700 bg-emerald-50/70 border-emerald-200 hover:bg-emerald-100 self-start sm:self-auto cursor-pointer gap-1.5 rounded-xl h-9 px-3 shrink-0"
            >
              <span>Im Periodisierungs-Tab öffnen</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        {/* Wochendramaturgie Nicht-bearbeitbare Tabelle */}
        {activePlan && currentWeek ? (
          <div className="w-full">
            <ReadOnlyWeeklyDramaturgyTable
              week={currentWeek}
              planTitle={activePlan.title}
              planTeam={activePlan.team || ""}
              planStartDate={activePlan.startDate}
              planId={activePlan.id}
              calculatedIsoKw={currentKW}
              allSessions={sessions}
              onPlanSessionDirect={onPlanSessionDirect}
              onEditSessionDirect={onEditSessionDirect}
              onViewSession={(s) => setSelectedSessionForDetail(s)}
              onOpenInPeriodizationTab={() => onNavigateTab("periodization")}
            />
          </div>
        ) : (
          <div className="p-8 text-center text-slate-400 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
            Keine Daten für die Wochendramaturgie gefunden.
          </div>
        )}
      </section>

      {/* ========================================================================= */}
      {/* 3. ZWEISPALTIGES MODUL: RÜCKBLICK & REFLEXION + MATCHDAY-AUSBLICK */}
      {/* ========================================================================= */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* LINKS: RÜCKBLICK & REFLEXION ZUR LETZTEN TRAININGSEINHEIT */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-blue-600 text-white shadow-xs">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Rückblick & Trainer-Reflexion
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Jüngste Trainingseinheit & systematische Ableitungen
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onNavigateTab("sessions")}
                className="text-xs text-blue-600 font-bold hover:bg-blue-50 h-8 cursor-pointer gap-1"
              >
                <span>Alle Einheiten</span>
                <ChevronRight className="w-3 h-3" />
              </Button>
            </div>

            {recentSession ? (
              <div className="space-y-4">
                {/* Session Summary Card */}
                <div className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/80 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-slate-900 truncate">
                      {recentSession.title || "Trainingseinheit"}
                    </span>
                    <span className="text-[10px] font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                      {recentSession.date ? recentSession.date.split("-").reverse().join(".") : "Datum unbestimmt"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-medium">
                    {recentSession.team && (
                      <span className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-bold">
                        ⚽ {recentSession.team}
                      </span>
                    )}
                    {recentSession.gamePhase && (
                      <span className="bg-slate-200/70 text-slate-700 px-1.5 py-0.5 rounded">
                        {recentSession.gamePhase}
                      </span>
                    )}
                    {recentSession.exerciseIds && (
                      <span>{recentSession.exerciseIds.length} Übungen</span>
                    )}
                  </div>
                </div>

                {/* Reflection Guided Questions */}
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      1. Was hat in Bezug auf das Hauptlernziel besonders gut funktioniert?
                    </label>
                    <textarea
                      rows={2}
                      value={reflectionPositive}
                      onChange={(e) => setReflectionPositive(e.target.value)}
                      placeholder="z.B. Hohe Passschärfe im Aufbau, schnelles Nachrücken nach Ballgewinn..."
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-blue-500 transition-all outline-none resize-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <HelpCircle className="w-3.5 h-3.5 text-amber-600" />
                      2. Wo gab es noch Anpassungsbedarf (Spieler / Gruppen)?
                    </label>
                    <textarea
                      rows={2}
                      value={reflectionImprovement}
                      onChange={(e) => setReflectionImprovement(e.target.value)}
                      placeholder="z.B. Abstände zwischen 6er und Innenverteidiger waren phasenweise zu groß..."
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-blue-500 transition-all outline-none resize-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Lightbulb className="w-3.5 h-3.5 text-blue-600" />
                      3. Schlüssel-Erkenntnis / Konsequenz für die nächste Einheit:
                    </label>
                    <textarea
                      rows={2}
                      value={reflectionTakeaway}
                      onChange={(e) => setReflectionTakeaway(e.target.value)}
                      placeholder="z.B. Im nächsten Einstiegsspiel direkt engeren Raum wählen und Vororientierung coachen..."
                      className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:border-blue-500 transition-all outline-none resize-none"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center text-slate-400 text-xs">
                Noch keine Trainingseinheiten vorhanden. Erstelle deine erste Einheit im Tab "Einheiten".
              </div>
            )}
          </div>

          {/* Reflection Save Action */}
          {recentSession && (
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] text-slate-400 font-medium">
                {reflectionSavedSuccess ? (
                  <span className="text-emerald-600 font-bold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Reflexion gespeichert!
                  </span>
                ) : (
                  "Wird in den Einheiten-Notizen synchronisiert"
                )}
              </span>

              <Button
                size="sm"
                onClick={handleSaveReflection}
                disabled={isSavingReflection}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl h-8.5 px-4 cursor-pointer gap-1.5 shadow-xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSavingReflection ? "Speichern..." : "Reflexion speichern"}</span>
              </Button>
            </div>
          )}
        </section>

        {/* RECHTS: AUSBLICK AUF DEN NÄCHSTEN MATCHDAY */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 md:p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-rose-600 text-white shadow-xs">
                  <Swords className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Ausblick auf den nächsten Matchday
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Gegner, Matchplan-Fokus & Belastungstransfer
                  </p>
                </div>
              </div>
              {daysUntilMatch !== null && (
                <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full border ${
                  daysUntilMatch === 0
                    ? "bg-rose-100 text-rose-800 border-rose-300 animate-pulse"
                    : daysUntilMatch > 0
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-slate-100 text-slate-600 border-slate-200"
                }`}>
                  {daysUntilMatch === 0 ? "⚡ Heute Spieltag!" : daysUntilMatch > 0 ? `In ${daysUntilMatch} Tagen` : "Vergangenes Spiel"}
                </span>
              )}
            </div>

            {nextMatchday ? (
              <div className="space-y-4">
                {/* Match Banner Card */}
                <div className="p-4 bg-gradient-to-br from-rose-500/10 via-rose-500/5 to-slate-50 rounded-2xl border border-rose-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-rose-700 bg-rose-100/80 px-2 py-0.5 rounded">
                      Matchday • {nextMatchday.dayName}
                    </span>
                    <span className="text-xs font-bold text-slate-600">
                      {nextMatchday.date ? nextMatchday.date.split("-").reverse().join(".") : "Datum laut Wochenplan"}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center font-black shadow-xs shrink-0">
                      VS
                    </div>
                    <div className="space-y-0.5 overflow-hidden">
                      <h4 className="text-base font-black text-slate-900 truncate">
                        {nextMatchday.opponent}
                      </h4>
                      <p className="text-xs text-slate-500 font-semibold truncate">
                        {activePlan?.team || "Unsere Mannschaft"} vs. {nextMatchday.opponent}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Matchplan Focus & Opponent Demands */}
                <div className="space-y-3">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 space-y-1">
                    <div className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      Taktischer Transfer-Schwerpunkt:
                    </div>
                    <p className="text-xs font-semibold text-slate-900">
                      {nextMatchday.transferGoal || "Umsetzung des Wochenziels unter Wettkampfbedingungen"}
                    </p>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 space-y-1">
                    <div className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-blue-500" />
                      Gegner-Anforderungen & Matchplan-Notizen:
                    </div>
                    <p className="text-xs text-slate-700">
                      {nextMatchday.opponentDemands || "Kompaktes Zentrum halten, schnelle Verlagerungen nach Balleroberung forcieren."}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 text-center text-slate-400 text-xs">
                Kein bevorstehendes Spiel in den aktuellen Periodisierungsdaten hinterlegt.
              </div>
            )}
          </div>

          {/* Next Match CTA */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <span className="text-[11px] text-slate-400 font-medium">
              Aus Sektion F des NLZ-Wochenplans
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onNavigateTab("periodization")}
              className="text-xs font-bold text-rose-700 bg-rose-50/70 border-rose-200 hover:bg-rose-100 rounded-xl h-8.5 px-4 cursor-pointer gap-1.5"
            >
              <span>Matchplan im Cockpit ansehen</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </section>

      </div>

      {/* ========================================================================= */}
      {/* 4. SCHNELLE ZUGRIFFSLEISTE AUF DIE HAUPTBEREICHE */}
      {/* ========================================================================= */}
      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
        <Card
          onClick={() => onNavigateTab("browse")}
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-emerald-500 hover:shadow-md transition-all cursor-pointer group flex items-center gap-3"
        >
          <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <Folder className="w-4 h-4" />
          </div>
          <div className="overflow-hidden">
            <div className="text-xs font-black text-slate-900 group-hover:text-emerald-700 transition-colors truncate">
              Übungssammlung
            </div>
            <div className="text-[10px] text-slate-400 truncate">Katalog & Filter</div>
          </div>
        </Card>

        <Card
          onClick={() => onNavigateTab("sessions")}
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-blue-500 hover:shadow-md transition-all cursor-pointer group flex items-center gap-3"
        >
          <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <Calendar className="w-4 h-4" />
          </div>
          <div className="overflow-hidden">
            <div className="text-xs font-black text-slate-900 group-hover:text-blue-700 transition-colors truncate">
              Trainingseinheiten
            </div>
            <div className="text-[10px] text-slate-400 truncate">Planer & PDF-Export</div>
          </div>
        </Card>

        <Card
          onClick={() => onNavigateTab("periodization")}
          className="p-4 rounded-xl bg-white border border-slate-200 hover:border-amber-500 hover:shadow-md transition-all cursor-pointer group flex items-center gap-3"
        >
          <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
            <Layers className="w-4 h-4" />
          </div>
          <div className="overflow-hidden">
            <div className="text-xs font-black text-slate-900 group-hover:text-amber-700 transition-colors truncate">
              Periodisierung
            </div>
            <div className="text-[10px] text-slate-400 truncate">NLZ Wochencockpit</div>
          </div>
        </Card>
      </div>
      </>
      )}

      {/* Session Detail Modal for clicked sessions */}
      {selectedSessionForDetail && (
        <SessionDetailModal
          session={selectedSessionForDetail}
          isOpen={Boolean(selectedSessionForDetail)}
          onClose={() => setSelectedSessionForDetail(null)}
          onEditSession={(s) => {
            setSelectedSessionForDetail(null);
            onEditSessionDirect?.(s.id);
          }}
          exercises={exercises}
          plans={plans}
        />
      )}

    </div>
  );
};
