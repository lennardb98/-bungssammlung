import React, { useState, useEffect, useMemo } from "react";
import { useAuth } from "./AuthProvider";
import { subscribeToPeriodizationPlans, subscribeToSessions, updateSession, subscribeToClubSettings, subscribeToExercises, savePeriodizationPlan, subscribeToTeams } from "@/lib/db";
import { PeriodizationPlan, TrainingSession, MesoWeek, ClubSetting, Exercise, Team } from "@/types";
import { findCurrentOrClosestWeekId, isWeekCurrent, getCalculatedDateForDay, getISOWeekNumber, formatDateGerman } from "./PeriodizationTab";
import { getEffectiveWeekKw, getWeekMondayIso, addDaysIso, getTodayISOWeek } from "../lib/dateUtils";
import { ReadOnlyWeeklyDramaturgyTable } from "./ReadOnlyWeeklyDramaturgyTable";
import { SessionDetailModal } from "./SessionDetailModal";
import { VereinsAdminCalendarView } from "./VereinsAdminCalendarView";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingState } from "./EmptyState";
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
  const [sessionsLoaded, setSessionsLoaded] = useState(false);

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
      setSessionsLoaded(true);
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
    return String(getEffectiveWeekKw(currentWeek, activePlan?.startDate));
  }, [currentWeek, activePlan?.startDate]);

  // Datumsbereich Mo–So der angezeigten Woche (z. B. „30.11. – 06.12.“)
  const currentWeekRange = useMemo(() => {
    if (!currentWeek) return "";
    const monday = getWeekMondayIso(currentWeek, activePlan?.startDate);
    if (!monday) return "";
    const fmt = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
    return `${fmt(monday)} – ${fmt(addDaysIso(monday, 6))}`;
  }, [currentWeek, activePlan?.startDate]);

  // Hat der Plan für die echte aktuelle KW gar keine Woche?
  const showsOtherWeekThanToday = !!currentWeek && !selectedCockpitWeekId && !isWeekCurrent(currentWeek, activePlan?.startDate);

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
      {/* ========================================================================= */}
      {/* 1. HEADER & GREETING BAR */}
      {/* ========================================================================= */}
      <div className="relative overflow-hidden rounded-2xl px-4 py-4 sm:px-5 bg-white border border-slate-200/80 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Vereinsfoto als dezentes Banner im Kopfbereich (statt Seitenhintergrund) */}
        {activeClubSetting?.backgroundImage && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div
              className="absolute inset-y-0 right-0 w-full md:w-2/3 bg-cover bg-center"
              style={{ backgroundImage: `url(${activeClubSetting.backgroundImage})` }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-white via-white/95 to-white/80 md:from-40% md:via-white/85 md:to-white/10" />
          </div>
        )}
        <div className="relative space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
            <span className={`inline-flex items-center gap-1.5 font-semibold ${
              canSwitchToCalendar && landingViewMode === "calendar" ? "text-blue-700" : "text-emerald-700"
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${
                canSwitchToCalendar && landingViewMode === "calendar" ? "bg-blue-600" : "bg-emerald-600"
              }`} />
              {canSwitchToCalendar && landingViewMode === "calendar" ? "Mannschafts-Tabellen" : "Trainer-Cockpit"}
            </span>
            {canSwitchToCalendar && (
              <>
                <span className="text-slate-300">•</span>
                <span className="text-amber-800 font-semibold">Vereinsadmin</span>
              </>
            )}
            {profile?.team && (
              <>
                <span className="text-slate-300">•</span>
                <span className="text-slate-700 font-medium">{profile.team}</span>
              </>
            )}
            {(profile?.verein || activeClubSetting?.verein) && (
              <>
                <span className="text-slate-300">•</span>
                <span className="text-slate-500">{profile?.verein || activeClubSetting?.verein}</span>
              </>
            )}
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            Willkommen zurück, {userName || "Trainer"}!
          </h1>
          <p className="text-sm text-slate-500 font-normal max-w-2xl leading-snug">
            {canSwitchToCalendar && landingViewMode === "calendar"
              ? "Tagesaktuelle Übersicht der Wochenziele und der 4-Tage-Trainingsdramaturgie für jede Mannschaft."
              : "Hier ist deine aktuelle Wochen-Übersicht, der jüngste Einheiten-Rückblick und der Ausblick auf den nächsten Matchday."}
          </p>
        </div>

        {/* View Mode Toggle & Quick Actions */}
        <div className="relative flex flex-wrap items-center gap-2 pt-1 md:pt-0 shrink-0">
          {/* Toggle for Vereinsadmin */}
          {canSwitchToCalendar && (
            <div className="flex items-center bg-slate-100/90 p-0.5 rounded-lg border border-slate-200/70 mr-1">
              <button
                type="button"
                onClick={() => handleViewModeChange("calendar")}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  landingViewMode === "calendar"
                    ? "bg-white text-slate-900 shadow-2xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-blue-600" />
                <span>Mannschaften</span>
              </button>
              <button
                type="button"
                onClick={() => handleViewModeChange("cockpit")}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  landingViewMode === "cockpit"
                    ? "bg-white text-slate-900 shadow-2xs font-semibold"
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
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs rounded-lg h-8 px-3 shadow-2xs cursor-pointer gap-1.5"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Neue Einheit</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onNavigateTab("periodization")}
            className="border-slate-200 hover:bg-slate-50 text-slate-700 font-medium text-xs rounded-lg h-8 px-3 cursor-pointer gap-1.5"
          >
            <Layers className="w-3.5 h-3.5 text-slate-500" />
            <span>Wochenplan</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => onNavigateTab("designer")}
            className="text-slate-600 hover:text-slate-900 hover:bg-slate-100 font-medium text-xs rounded-lg h-8 px-2.5 cursor-pointer gap-1.5 hidden sm:flex"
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
      <section className="relative z-10 bg-white rounded-xl border border-slate-200/70 shadow-2xs overflow-hidden p-4 md:p-5 space-y-4">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="p-1.5 rounded-lg bg-slate-100 text-slate-700">
              <Layers className="w-4 h-4" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight">
                  Wochendramaturgie
                </h2>
                {currentWeek && (
                  <span className="bg-slate-100 text-slate-700 font-mono font-semibold text-[11px] px-2 py-0.5 rounded-lg border border-slate-200/70">
                    KW {currentKW}{currentWeekRange ? ` · ${currentWeekRange}` : ""}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 font-normal mt-0.5">
                {activePlan ? (
                  <>Plan: <strong className="font-semibold text-slate-700">{activePlan.title}</strong> {activePlan.team ? `(${activePlan.team})` : ""} • Verlauf der Trainingstage</>
                ) : loading ? (
                  "Plan wird geladen …"
                ) : (
                  "Kein aktiver Periodisierungsplan vorhanden. Erstelle einen in der Wochenplanung."
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Week Selector buttons */}
            {activePlan?.weeks && activePlan.weeks.length > 1 && currentWeek && (
              <div className="flex items-center gap-1 bg-slate-100/90 p-0.5 rounded-lg border border-slate-200/70">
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
                <span className="text-xs font-mono font-bold text-slate-800 px-2 min-w-[4.5rem] text-center">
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
              className="text-xs font-medium text-slate-700 border-slate-200 hover:bg-slate-50 self-start sm:self-auto cursor-pointer gap-1.5 rounded-lg h-8 px-2.5 shrink-0"
            >
              <span>In der Wochenplanung öffnen</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            </Button>
          </div>
        </div>

        {/* Wochendramaturgie Nicht-bearbeitbare Tabelle */}
        {activePlan && currentWeek ? (
          <div className="w-full">
            {showsOtherWeekThanToday && (
              <p className="mb-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Für die aktuelle KW {getTodayISOWeek().kw} ist im Plan noch keine Woche angelegt – angezeigt wird die nächstgelegene Woche (KW {currentKW}).
              </p>
            )}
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
        ) : loading ? (
          <LoadingState compact label="Wochendramaturgie wird geladen …" />
        ) : (
          <div className="bg-slate-50 rounded-xl border border-dashed border-slate-200">
            <EmptyState
              compact
              icon={<Layers className="w-5 h-5" />}
              title="Noch keine Wochendramaturgie"
              description="Sobald ein Periodisierungsplan für deine Mannschaft aktiv ist, siehst du hier die Belastung der Woche."
              actions={
                <Button size="sm" variant="outline" onClick={() => onNavigateTab("periodization")} className="rounded-lg gap-1.5 cursor-pointer">
                  <Layers className="w-4 h-4" />
                  Wochenplanung öffnen
                </Button>
              }
            />
          </div>
        )}
      </section>

      {/* ========================================================================= */}
      {/* 3. ZWEISPALTIGES MODUL: RÜCKBLICK & REFLEXION + MATCHDAY-AUSBLICK */}
      {/* ========================================================================= */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-4">
        
        {/* LINKS: RÜCKBLICK & REFLEXION ZUR LETZTEN TRAININGSEINHEIT */}
        <section className="bg-white rounded-xl border border-slate-200/70 shadow-2xs p-4 md:p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-slate-100 text-slate-700">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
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
                className="text-xs text-slate-600 hover:text-slate-900 font-medium hover:bg-slate-100 h-7 px-2 cursor-pointer gap-1"
              >
                <span>Zum Kalender</span>
                <ChevronRight className="w-3 h-3 text-slate-400" />
              </Button>
            </div>

            {recentSession ? (
              <div className="space-y-3">
                {/* Session Summary Card */}
                <div className="p-3 bg-slate-50/60 rounded-lg border border-slate-200/60 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {recentSession.title || "Trainingseinheit"}
                    </span>
                    <span className="text-[11px] font-mono font-medium text-slate-500 bg-white px-1.5 py-0.5 rounded-lg border border-slate-200/70">
                      {recentSession.date ? recentSession.date.split("-").reverse().join(".") : "Datum unbestimmt"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-medium">
                    {recentSession.team && (
                      <span className="text-emerald-700 font-semibold">
                        Team {recentSession.team}
                      </span>
                    )}
                    {recentSession.gamePhase && (
                      <>
                        <span className="text-slate-300">•</span>
                        <span>{recentSession.gamePhase}</span>
                      </>
                    )}
                    {recentSession.exerciseIds && (
                      <>
                        <span className="text-slate-300">•</span>
                        <span>{recentSession.exerciseIds.length} Übungen</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Reflection Guided Questions */}
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      1. Was hat in Bezug auf das Hauptlernziel besonders gut funktioniert?
                    </label>
                    <textarea
                      rows={2}
                      value={reflectionPositive}
                      onChange={(e) => setReflectionPositive(e.target.value)}
                      placeholder="z.B. Hohe Passschärfe im Aufbau, schnelles Nachrücken nach Ballgewinn..."
                      className="w-full text-xs p-2.5 rounded-lg border border-slate-200 bg-slate-50/40 focus:bg-white focus:border-slate-400 transition-colors outline-none resize-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                      <HelpCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      2. Wo gab es noch Anpassungsbedarf (Spieler / Gruppen)?
                    </label>
                    <textarea
                      rows={2}
                      value={reflectionImprovement}
                      onChange={(e) => setReflectionImprovement(e.target.value)}
                      placeholder="z.B. Abstände zwischen 6er und Innenverteidiger waren phasenweise zu groß..."
                      className="w-full text-xs p-2.5 rounded-lg border border-slate-200 bg-slate-50/40 focus:bg-white focus:border-slate-400 transition-colors outline-none resize-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
                      <Lightbulb className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      3. Schlüssel-Erkenntnis / Konsequenz für die nächste Einheit:
                    </label>
                    <textarea
                      rows={2}
                      value={reflectionTakeaway}
                      onChange={(e) => setReflectionTakeaway(e.target.value)}
                      placeholder="z.B. Im nächsten Einstiegsspiel direkt engeren Raum wählen und Vororientierung coachen..."
                      className="w-full text-xs p-2.5 rounded-lg border border-slate-200 bg-slate-50/40 focus:bg-white focus:border-slate-400 transition-colors outline-none resize-none"
                    />
                  </div>
                </div>
              </div>
            ) : !sessionsLoaded ? (
              <LoadingState compact label="Einheiten werden geladen …" />
            ) : (
              <EmptyState
                compact
                icon={<Calendar className="w-5 h-5" />}
                title="Noch keine Trainingseinheiten"
                description="Plane deine erste Einheit, dann erscheint hier der Rückblick darauf."
                actions={
                  <Button size="sm" onClick={() => onNavigateTab("sessions")} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg gap-1.5 cursor-pointer">
                    <Calendar className="w-4 h-4" />
                    Erste Einheit planen
                  </Button>
                }
              />
            )}
          </div>

          {/* Reflection Save Action */}
          {recentSession && (
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] text-slate-400 font-medium">
                {reflectionSavedSuccess ? (
                  <span className="text-emerald-600 font-semibold flex items-center gap-1">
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
                className="bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs rounded-lg h-7.5 px-3 cursor-pointer gap-1.5 shadow-2xs"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSavingReflection ? "Speichern..." : "Reflexion speichern"}</span>
              </Button>
            </div>
          )}
        </section>

        {/* RECHTS: AUSBLICK AUF DEN NÄCHSTEN MATCHDAY */}
        <section className="bg-white rounded-xl border border-slate-200/70 shadow-2xs p-4 md:p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-slate-100 text-slate-700">
                  <Swords className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Ausblick auf den nächsten Matchday
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Gegner, Matchplan-Fokus & Belastungstransfer
                  </p>
                </div>
              </div>
              {daysUntilMatch !== null && (
                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg border ${
                  daysUntilMatch === 0
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : daysUntilMatch > 0
                    ? "bg-slate-100 text-slate-700 border-slate-200"
                    : "bg-slate-50 text-slate-500 border-slate-200"
                }`}>
                  {daysUntilMatch === 0 ? "⚡ Heute Spieltag" : daysUntilMatch > 0 ? `In ${daysUntilMatch} Tagen` : "Vergangenes Spiel"}
                </span>
              )}
            </div>

            {nextMatchday ? (
              <div className="space-y-3">
                {/* Match Banner Card */}
                <div className="p-3.5 bg-slate-50/60 rounded-lg border border-slate-200/70 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-lg border border-rose-100">
                      Matchday • {nextMatchday.dayName}
                    </span>
                    <span className="text-xs font-mono font-medium text-slate-500">
                      {nextMatchday.date ? nextMatchday.date.split("-").reverse().join(".") : "Datum laut Wochenplan"}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 pt-0.5">
                    <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-xs shrink-0">
                      VS
                    </div>
                    <div className="space-y-0.5 overflow-hidden">
                      <h4 className="text-sm font-bold text-slate-900 truncate">
                        {nextMatchday.opponent}
                      </h4>
                      <p className="text-xs text-slate-500 truncate">
                        {activePlan?.team || "Unsere Mannschaft"} vs. {nextMatchday.opponent}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Matchplan Focus & Opponent Demands */}
                <div className="space-y-2">
                  <div className="p-2.5 bg-slate-50/50 rounded-lg border border-slate-200/60 space-y-0.5">
                    <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-amber-500" />
                      Taktischer Transfer-Schwerpunkt:
                    </div>
                    <p className="text-xs font-medium text-slate-900">
                      {nextMatchday.transferGoal || "Umsetzung des Wochenziels unter Wettkampfbedingungen"}
                    </p>
                  </div>

                  <div className="p-2.5 bg-slate-50/50 rounded-lg border border-slate-200/60 space-y-0.5">
                    <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-blue-500" />
                      Gegner-Anforderungen & Matchplan-Notizen:
                    </div>
                    <p className="text-xs text-slate-700">
                      {nextMatchday.opponentDemands || "Kompaktes Zentrum halten, schnelle Verlagerungen nach Balleroberung forcieren."}
                    </p>
                  </div>
                </div>
              </div>
            ) : loading ? (
              <LoadingState compact label="Spielplan wird geladen …" />
            ) : (
              <EmptyState
                compact
                icon={<Swords className="w-5 h-5" />}
                title="Kein Spiel geplant"
                description="Trage das nächste Spiel in der Wochenplanung ein, dann siehst du hier Gegner und Matchplan."
                actions={
                  <Button size="sm" variant="outline" onClick={() => onNavigateTab("periodization")} className="rounded-lg gap-1.5 cursor-pointer">
                    <Layers className="w-4 h-4" />
                    Zur Wochenplanung
                  </Button>
                }
              />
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
              className="text-xs font-medium text-slate-700 border-slate-200 hover:bg-slate-50 rounded-lg h-7.5 px-3 cursor-pointer gap-1.5"
            >
              <span>Matchplan im Cockpit ansehen</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            </Button>
          </div>
        </section>

      </div>

      {/* ========================================================================= */}
      {/* 4. SCHNELLE ZUGRIFFSLEISTE AUF DIE HAUPTBEREICHE */}
      {/* ========================================================================= */}
      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
        <Card
          onClick={() => onNavigateTab("browse")}
          className="p-3.5 rounded-xl bg-white border border-slate-200/70 hover:border-slate-300 hover:shadow-xs transition-all cursor-pointer group flex items-center gap-3"
        >
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 group-hover:bg-slate-200/70 transition-colors">
            <Folder className="w-4 h-4" />
          </div>
          <div className="overflow-hidden">
            <div className="text-xs font-semibold text-slate-900 group-hover:text-emerald-700 transition-colors truncate">
              Übungssammlung
            </div>
            <div className="text-[11px] text-slate-400 truncate">Katalog & Filter</div>
          </div>
        </Card>

        <Card
          onClick={() => onNavigateTab("sessions")}
          className="p-3.5 rounded-xl bg-white border border-slate-200/70 hover:border-slate-300 hover:shadow-xs transition-all cursor-pointer group flex items-center gap-3"
        >
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 group-hover:bg-slate-200/70 transition-colors">
            <Calendar className="w-4 h-4" />
          </div>
          <div className="overflow-hidden">
            <div className="text-xs font-semibold text-slate-900 group-hover:text-emerald-700 transition-colors truncate">
              Kalender
            </div>
            <div className="text-[11px] text-slate-400 truncate">Planer & PDF-Export</div>
          </div>
        </Card>

        <Card
          onClick={() => onNavigateTab("periodization")}
          className="p-3.5 rounded-xl bg-white border border-slate-200/70 hover:border-slate-300 hover:shadow-xs transition-all cursor-pointer group flex items-center gap-3"
        >
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 group-hover:bg-slate-200/70 transition-colors">
            <Layers className="w-4 h-4" />
          </div>
          <div className="overflow-hidden">
            <div className="text-xs font-semibold text-slate-900 group-hover:text-emerald-700 transition-colors truncate">
              Wochenplanung
            </div>
            <div className="text-[11px] text-slate-400 truncate">NLZ Wochencockpit</div>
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
