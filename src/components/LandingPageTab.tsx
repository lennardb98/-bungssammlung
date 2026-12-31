import React, { useState, useEffect, useMemo } from "react";
import { useAuth } from "./AuthProvider";
import { subscribeToPeriodizationPlans, subscribeToSessions, updateSession, subscribeToClubSettings, subscribeToExercises, savePeriodizationPlan, subscribeToTeams } from "@/lib/db";
import { PeriodizationPlan, TrainingSession, MesoWeek, ClubSetting, Exercise, Team } from "@/types";
import { findCurrentOrClosestWeekId, isWeekCurrent, getCalculatedDateForDay, getISOWeekNumber, formatDateGerman } from "./PeriodizationTab";
import { getEffectiveWeekKw, getWeekMondayIso, addDaysIso, getTodayISOWeek } from "../lib/dateUtils";
import { ReadOnlyWeeklyDramaturgyTable } from "./ReadOnlyWeeklyDramaturgyTable";
import { NextTraining } from "./NextTraining";
import { findLastSession, isSameTeam } from "../lib/nextTraining";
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
    // Kunden mit Abo sehen kein Bild eines fremden Vereins
    if (profile?.plan) return null;
    // Fallback to SV Meppen or any club setting that has a background image
    const meppen = clubSettings.find(s => s.verein.toLowerCase().includes("meppen") && s.backgroundImage);
    if (meppen) return meppen;
    return clubSettings.find((s) => Boolean(s.backgroundImage)) || null;
  }, [clubSettings, profile?.verein, profile?.plan]);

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

  // Mannschaft der Startseite: zuletzt gewählte, sonst die eigene, sonst die erste mit Einheiten
  const [chosenTeam, setChosenTeam] = useState<string>(() => {
    try {
      return localStorage.getItem("landing_team") || "";
    } catch {
      return "";
    }
  });
  const teamOptions = useMemo(() => {
    const names: string[] = [];
    const add = (name?: string | null) => {
      const clean = (name || "").trim();
      if (clean && !names.some((n) => isSameTeam(n, clean))) names.push(clean);
    };
    allowedPeriodizationTeams.forEach(add);
    if (canSeeAllPeriodizations) {
      teams.forEach((t) => add(t.name));
      plans.forEach((p) => add(p.team));
    }
    sessions.forEach((s) => add(s.team));
    const own = (profile?.team || "").trim();
    return names.sort((a, b) => Number(isSameTeam(b, own)) - Number(isSameTeam(a, own)) || a.localeCompare(b, "de", { numeric: true }));
  }, [allowedPeriodizationTeams, canSeeAllPeriodizations, teams, plans, sessions, profile?.team]);
  const activeTeam = teamOptions.find((t) => isSameTeam(t, chosenTeam)) || teamOptions[0] || "";

  const handleChooseTeam = (team: string) => {
    setChosenTeam(team);
    setSelectedCockpitWeekId(null);
    try {
      localStorage.setItem("landing_team", team);
    } catch {}
  };

  // Plan der gewählten Mannschaft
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

    // Mannschaft bekannt: nur ihr Plan, sonst stünde unter ihrem Namen der Plan einer anderen
    if (activeTeam) return permittedPlans.find((p) => isSameTeam(p.team, activeTeam)) || null;
    return permittedPlans[0] || null;
  }, [plans, activeTeam, canSeeAllPeriodizations, allowedPeriodizationTeams]);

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

  // Letzte beendete Einheit der Mannschaft für den Rückblick
  const recentSession = useMemo(() => {
    const now = new Date();
    return findLastSession(sessions, activeTeam, todayStr, now.getHours() * 60 + now.getMinutes());
  }, [sessions, activeTeam, todayStr]);

  // Preload reflection if session changes
  useEffect(() => {
    if (recentSession) {
      setReflectionPositive(recentSession.reflection?.positive || "");
      setReflectionImprovement(recentSession.reflection?.improvement || "");
      setReflectionTakeaway(recentSession.reflection?.takeaway || "");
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
        dayName: matchDay?.dayName || "",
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
        opponent: currentWeekMatch.focus || "",
        date: matchDate,
        transferGoal: currentWeek.learningGoal || currentWeek.tacticalFocus,
        opponentDemands: currentWeekMatch.notes,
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
            opponent: week.nextMatchdayTransfer?.nextMatch || match.focus || "",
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
        reflection: {
          positive: reflectionPositive.trim(),
          improvement: reflectionImprovement.trim(),
          takeaway: reflectionTakeaway.trim(),
        },
      });
      setReflectionSavedSuccess(true);
      setTimeout(() => setReflectionSavedSuccess(false), 3000);
    } catch (err) {
      console.error("Fehler beim Speichern der Reflexion:", err);
    } finally {
      setIsSavingReflection(false);
    }
  };

  // Neue Einheit für die gewählte Mannschaft, auf Wunsch mit Datum
  const handlePlanUnit = (date?: string) => {
    if (onPlanSessionDirect) onPlanSessionDirect({ team: activeTeam, date: date || todayStr });
    else onNavigateTab("sessions");
  };

  return (
    <div className="relative space-y-6 md:space-y-8 pb-12 animate-in fade-in duration-300 text-left">
      {/* 1. KOPF: MANNSCHAFT, DATUM, NEUE EINHEIT */}
      <header className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-3 mb-4 sm:mb-5">
        {/* Vereinsfoto als dezentes Banner im Kopfbereich (statt Seitenhintergrund) */}
        {activeClubSetting?.backgroundImage && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden md:block overflow-hidden rounded-2xl">
            <div
              className="absolute inset-y-0 right-0 w-2/3 bg-cover bg-center"
              style={{ backgroundImage: `url(${activeClubSetting.backgroundImage})` }}
            />
            <div className="absolute inset-0 bg-gradient-to-r from-white from-40% via-white/85 to-white/10" />
          </div>
        )}
        <div className={`relative min-w-0 ${activeClubSetting?.backgroundImage ? "md:p-4" : ""}`}>
          <h1 className="sr-only">Übersicht</h1>
          {teamOptions.length > 1 ? (
            <select
              value={activeTeam}
              onChange={(e) => handleChooseTeam(e.target.value)}
              aria-label="Mannschaft wählen"
              className="max-w-full h-11 -ml-2 pl-1 pr-2 text-2xl font-bold tracking-tight text-slate-900 bg-transparent rounded-lg cursor-pointer truncate focus-visible:outline-2 focus-visible:outline-emerald-700"
            >
              {teamOptions.map((t) => (
                <option key={t} value={t} className="text-base font-medium">{t}</option>
              ))}
            </select>
          ) : (
            <p className="text-2xl font-bold tracking-tight text-slate-900 truncate">{activeTeam || `Hallo ${userName || "Trainer"}`}</p>
          )}
          <p className="text-sm text-slate-600">
            {new Date(`${todayStr}T12:00:00`).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })}
          </p>
        </div>

        <div className={`relative flex items-center gap-2 ${activeClubSetting?.backgroundImage ? "md:p-4" : ""}`}>
          <Button
            variant="outline"
            onClick={() => onNavigateTab("designer")}
            className="hidden sm:inline-flex h-10 px-3 rounded-lg border-slate-200 bg-white text-slate-700 cursor-pointer gap-1.5"
          >
            <PenTool className="w-4 h-4" />
            Taktiktafel
          </Button>
          <Button
            variant="outline"
            onClick={() => onNavigateTab("periodization")}
            className="hidden sm:inline-flex h-10 px-3 rounded-lg border-slate-200 bg-white text-slate-700 cursor-pointer gap-1.5"
          >
            <Layers className="w-4 h-4" />
            Wochenplan
          </Button>
          <Button
            onClick={() => handlePlanUnit()}
            className="h-10 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Neue Einheit
          </Button>
        </div>
      </header>

      {/* 2. NÄCHSTES TRAINING */}
      <NextTraining
        team={activeTeam}
        sessions={sessions}
        exercises={exercises}
        plan={activePlan}
        todayIso={todayStr}
        loading={!sessionsLoaded}
        onOpen={setSelectedSessionForDetail}
        onPlan={handlePlanUnit}
      />

      {/* Umschalter für Vereinsadmins: diese Mannschaft oder alle */}
      {canSwitchToCalendar && (
        <div role="group" aria-label="Ansicht" className="flex w-full sm:w-fit bg-slate-100 p-1 rounded-lg border border-slate-200/70">
          {([["cockpit", activeTeam ? `Woche ${activeTeam}` : "Woche"], ["calendar", "Alle Mannschaften"]] as const).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              aria-pressed={landingViewMode === mode}
              onClick={() => handleViewModeChange(mode)}
              className={`flex-1 sm:flex-none min-w-0 truncate h-9 px-4 rounded-lg text-sm transition-colors cursor-pointer ${
                landingViewMode === mode ? "bg-white text-slate-900 font-semibold shadow-2xs" : "text-slate-600 font-medium hover:text-slate-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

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
                  <span className="bg-slate-100 text-slate-700 tabular-nums font-semibold text-2xs px-2 py-0.5 rounded-lg border border-slate-200/70">
                    KW {currentKW}{currentWeekRange ? ` · ${currentWeekRange}` : ""}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 font-normal mt-0.5">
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
                <span className="text-xs tabular-nums font-bold text-slate-800 px-2 min-w-[4.5rem] text-center">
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
              <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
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
                  <p className="text-2xs text-slate-500">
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
                <ChevronRight className="w-3 h-3 text-slate-500" />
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
                    <span className="text-2xs tabular-nums font-medium text-slate-600 bg-white px-1.5 py-0.5 rounded-lg border border-slate-200/70">
                      {recentSession.date ? recentSession.date.split("-").reverse().join(".") : "Datum unbestimmt"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-2xs text-slate-600 font-medium">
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
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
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
                  <Button size="sm" onClick={() => onNavigateTab("sessions")} className="bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg gap-1.5 cursor-pointer">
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
              <span className="text-2xs text-slate-500 font-medium">
                {reflectionSavedSuccess ? (
                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Reflexion gespeichert!
                  </span>
                ) : (
                  "Steht danach in der Einheit unter „Rückblick“"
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
                  <p className="text-2xs text-slate-500">
                    Gegner, Matchplan-Fokus & Belastungstransfer
                  </p>
                </div>
              </div>
              {daysUntilMatch !== null && (
                <span className={`text-2xs font-semibold px-2 py-0.5 rounded-lg border ${
                  daysUntilMatch === 0
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : daysUntilMatch > 0
                    ? "bg-slate-100 text-slate-700 border-slate-200"
                    : "bg-slate-50 text-slate-600 border-slate-200"
                }`}>
                  {daysUntilMatch === 0 ? "Heute Spieltag" : daysUntilMatch > 0 ? `In ${daysUntilMatch} Tagen` : "Vergangenes Spiel"}
                </span>
              )}
            </div>

            {nextMatchday ? (
              <div className="space-y-3">
                {/* Match Banner Card */}
                <div className="p-3.5 bg-slate-50/60 rounded-lg border border-slate-200/70 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-lg border border-rose-100">
                      Matchday{nextMatchday.dayName ? ` • ${nextMatchday.dayName}` : ""}
                    </span>
                    <span className="text-xs tabular-nums font-medium text-slate-600">
                      {nextMatchday.date ? nextMatchday.date.split("-").reverse().join(".") : "Datum laut Wochenplan"}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 pt-0.5">
                    <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-xs shrink-0">
                      VS
                    </div>
                    <div className="space-y-0.5 overflow-hidden">
                      <h4 className="text-sm font-bold text-slate-900 truncate">
                        {nextMatchday.opponent || "Gegner noch offen"}
                      </h4>
                      {nextMatchday.opponent && (
                        <p className="text-xs text-slate-600 truncate">
                          {activePlan?.team || "Unsere Mannschaft"} vs. {nextMatchday.opponent}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Nur, was wirklich im Wochenplan steht */}
                <div className="space-y-2">
                  {nextMatchday.transferGoal?.trim() && (
                    <div className="p-2.5 bg-slate-50/50 rounded-lg border border-slate-200/60 space-y-0.5">
                      <div className="text-2xs font-medium text-slate-600 flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-amber-500" />
                        Taktischer Transfer-Schwerpunkt:
                      </div>
                      <p className="text-xs font-medium text-slate-900">{nextMatchday.transferGoal}</p>
                    </div>
                  )}

                  {nextMatchday.opponentDemands?.trim() ? (
                    <div className="p-2.5 bg-slate-50/50 rounded-lg border border-slate-200/60 space-y-0.5">
                      <div className="text-2xs font-medium text-slate-600 flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-blue-500" />
                        Gegner-Anforderungen & Matchplan-Notizen:
                      </div>
                      <p className="text-xs text-slate-700">{nextMatchday.opponentDemands}</p>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-600">Noch keine Notizen zum Gegner im Wochenplan.</p>
                  )}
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
            <span className="text-2xs text-slate-500 font-medium">
              Aus Sektion F des NLZ-Wochenplans
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onNavigateTab("periodization")}
              className="text-xs font-medium text-slate-700 border-slate-200 hover:bg-slate-50 rounded-lg h-7.5 px-3 cursor-pointer gap-1.5"
            >
              <span>Matchplan im Cockpit ansehen</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
            </Button>
          </div>
        </section>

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
