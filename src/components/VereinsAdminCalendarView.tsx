import React, { useState, useMemo, useRef, useEffect } from "react";
import { TrainingSession, Exercise, PeriodizationPlan, Team, UserProfile, WeeklyTrainingDay, MesoWeek } from "@/types";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { getTeamColors } from "./SessionsTab";
import { formatDateGerman, getISOWeekNumber, getCalculatedDateForDay, findCurrentOrClosestWeekId } from "./PeriodizationTab";
import { getSessionShareLink } from "../lib/shareUtils";
import { SharedSessionView } from "./SharedSessionView";
import { SessionDetailModal } from "./SessionDetailModal";
import {
  Calendar,
  Clock,
  ExternalLink,
  Eye,
  Target,
  Sparkles,
  Layers,
  Activity,
  Swords,
  Shield,
  Trophy,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Check,
  X,
  Filter,
  Search,
  Plus,
  Users,
  Info,
  CalendarDays,
  Flame,
  Zap,
  ArrowRight,
  HeartPulse
} from "lucide-react";

interface VereinsAdminCalendarViewProps {
  sessions: TrainingSession[];
  exercises: Exercise[];
  plans: PeriodizationPlan[];
  teams: Team[];
  userProfile: UserProfile | null;
  isSuperuser: boolean;
  onNavigateTab: (tab: string) => void;
  onPlanSessionDirect?: (prefillData: any) => void;
  onEditSessionDirect?: (sessionId: string) => void;
}

const GERMAN_DAYS = [
  { key: 1, name: "Montag", short: "Mo" },
  { key: 2, name: "Dienstag", short: "Di" },
  { key: 3, name: "Mittwoch", short: "Mi" },
  { key: 4, name: "Donnerstag", short: "Do" },
  { key: 5, name: "Freitag", short: "Fr" },
  { key: 6, name: "Samstag", short: "Sa" },
  { key: 0, name: "Sonntag", short: "So" },
];

function normalizeDateStr(d?: string): string {
  if (!d) return "";
  const trimmed = d.trim();
  if (trimmed.includes("T")) {
    return trimmed.split("T")[0];
  }
  if (trimmed.includes(".")) {
    const parts = trimmed.split(".");
    if (parts.length === 3) {
      const day = parts[0].padStart(2, "0");
      const month = parts[1].padStart(2, "0");
      const year = parts[2];
      return `${year}-${month}-${day}`;
    }
  }
  return trimmed;
}

function formatDateToISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

interface TargetDayInfo {
  offset: number;
  date: Date;
  isoDate: string;
  dayName: string;
  short: string;
  isToday: boolean;
  label: string;
  formattedDate: string;
}

export const VereinsAdminCalendarView: React.FC<VereinsAdminCalendarViewProps> = ({
  sessions,
  exercises,
  plans,
  teams,
  userProfile,
  isSuperuser,
  onNavigateTab,
  onPlanSessionDirect,
  onEditSessionDirect,
}) => {
  const [selectedTeams, setSelectedTeams] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isTeamDropdownOpen, setIsTeamDropdownOpen] = useState(false);
  const teamDropdownRef = useRef<HTMLDivElement>(null);
  const [selectedSharedSession, setSelectedSharedSession] = useState<TrainingSession | null>(null);

  // Close team dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (teamDropdownRef.current && !teamDropdownRef.current.contains(e.target as Node)) {
        setIsTeamDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleToggleTeam = (teamName: string) => {
    setSelectedTeams((prev) =>
      prev.includes(teamName) ? prev.filter((t) => t !== teamName) : [...prev, teamName]
    );
  };

  const handleSelectOnlyTeam = (teamName: string) => {
    if (selectedTeams.length === 1 && selectedTeams[0] === teamName) {
      setSelectedTeams([]);
    } else {
      setSelectedTeams([teamName]);
    }
  };

  const handleSelectAllTeams = () => {
    setSelectedTeams([]);
  };

  const handleResetFilters = () => {
    setSelectedTeams([]);
    setSearchQuery("");
  };

  // 1. Calculate the 4 target days: Today and the following 3 days
  const targetDays = useMemo<TargetDayInfo[]>(() => {
    const list: TargetDayInfo[] = [];
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    for (let offset = 0; offset <= 3; offset++) {
      const d = new Date(now);
      d.setDate(now.getDate() + offset);
      const isoDate = formatDateToISO(d);
      const dayIndex = d.getDay();
      const match = GERMAN_DAYS.find((gd) => gd.key === dayIndex) || GERMAN_DAYS[0];

      const dayNum = String(d.getDate()).padStart(2, "0");
      const monthNum = String(d.getMonth() + 1).padStart(2, "0");
      const yearNum = d.getFullYear();

      list.push({
        offset,
        date: d,
        isoDate,
        dayName: match.name,
        short: match.short,
        isToday: offset === 0,
        label: offset === 0 ? "Heute" : offset === 1 ? "Morgen" : `In ${offset} Tagen`,
        formattedDate: `${dayNum}.${monthNum}.${yearNum}`,
      });
    }
    return list;
  }, []);

  // 2. Determine all teams available to this admin
  const availableTeams = useMemo(() => {
    const allAvailable = Array.from(
      new Set([
        ...teams.map((t) => t.name?.trim()).filter(Boolean),
        ...sessions.map((s) => s.team?.trim()).filter(Boolean),
        ...plans.map((p) => p.team?.trim()).filter(Boolean),
      ])
    ) as string[];

    if (isSuperuser || userProfile?.canSeeAllSessions) {
      return allAvailable.sort((a, b) => a.localeCompare(b, "de", { numeric: true }));
    }

    const allowed = new Set<string>();
    if (userProfile?.team?.trim()) allowed.add(userProfile.team.trim());
    if (userProfile?.assignedTeams) {
      userProfile.assignedTeams.forEach((t) => t?.trim() && allowed.add(t.trim()));
    }
    if (userProfile?.visibleSessionTeams) {
      userProfile.visibleSessionTeams.forEach((t) => t?.trim() && allowed.add(t.trim()));
    }
    if (userProfile?.visiblePeriodizationTeams) {
      userProfile.visiblePeriodizationTeams.forEach((t) => t?.trim() && allowed.add(t.trim()));
    }

    if (allowed.size === 0) {
      return allAvailable.sort((a, b) => a.localeCompare(b, "de", { numeric: true }));
    }

    return Array.from(allowed).sort((a, b) => a.localeCompare(b, "de", { numeric: true }));
  }, [teams, sessions, plans, isSuperuser, userProfile]);

  // Filter teams by selectedTeams and search input
  const filteredTeams = useMemo(() => {
    let list = availableTeams;

    if (selectedTeams.length > 0) {
      list = list.filter((t) => selectedTeams.includes(t));
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((t) => t.toLowerCase().includes(q));
    }

    return list;
  }, [availableTeams, selectedTeams, searchQuery]);

  // Current ISO Calendar Week for today
  const currentKW = useMemo(() => {
    const todayISO = targetDays[0]?.isoDate;
    return todayISO ? getISOWeekNumber(todayISO) : null;
  }, [targetDays]);

  // 3. Extract team-specific plan, week, weekly goal, and 4-day items
  const teamTablesData = useMemo(() => {
    return filteredTeams.map((teamName) => {
      // Find periodization plan for this team
      const teamPlan = plans.find(
        (p) => p.team?.toLowerCase().trim() === teamName.toLowerCase().trim()
      ) || null;

      // Determine current or active week in the plan
      let activeWeek: MesoWeek | null = null;
      if (teamPlan && teamPlan.weeks && teamPlan.weeks.length > 0) {
        const todayISO = targetDays[0]?.isoDate;

        // 1. Direct match: Check if any week has training days with today's date
        activeWeek =
          teamPlan.weeks.find((w) =>
            w.trainingDays?.some((td) => normalizeDateStr(td.date) === todayISO)
          ) || null;

        // 2. Check if calculated date range covers today
        if (!activeWeek && teamPlan.startDate) {
          activeWeek =
            teamPlan.weeks.find((w) => {
              const mon = getCalculatedDateForDay(teamPlan.startDate!, w.weekNumber, "Montag");
              const sun = getCalculatedDateForDay(teamPlan.startDate!, w.weekNumber, "Sonntag");
              return mon && sun && todayISO >= mon && todayISO <= sun;
            }) || null;
        }

        // 3. Fallback: match by calendar week or closest week helper
        if (!activeWeek) {
          if (currentKW) {
            const normalizedCurrentKW = String(currentKW).replace(/^KW\s*/i, "").trim();
            activeWeek =
              teamPlan.weeks.find((w) => {
                if (w.calendarWeek != null) {
                  const wKw = String(w.calendarWeek).replace(/^KW\s*/i, "").trim();
                  if (wKw === normalizedCurrentKW) return true;
                }
                return String(w.weekNumber) === normalizedCurrentKW;
              }) || null;
          }
        }

        if (!activeWeek) {
          const closestId = findCurrentOrClosestWeekId(teamPlan);
          activeWeek = teamPlan.weeks.find((w) => w.id === closestId) || teamPlan.weeks[0];
        }
      }

      // Determine Wochenziel (Weekly Goal)
      let wochenziel = "";
      if (activeWeek) {
        wochenziel =
          activeWeek.learningGoal?.trim() ||
          activeWeek.tacticalFocus?.trim() ||
          (activeWeek as any).weeklyGoal?.trim() ||
          activeWeek.notes?.trim() ||
          "";
      }

      // If still empty, check if any session of this team in this period has a weeklyGoal
      if (!wochenziel) {
        const teamSessionWithGoal = sessions.find(
          (s) =>
            s.team?.toLowerCase().trim() === teamName.toLowerCase().trim() &&
            s.weeklyGoal?.trim()
        );
        if (teamSessionWithGoal?.weeklyGoal) {
          wochenziel = teamSessionWithGoal.weeklyGoal.trim();
        }
      }

      // Build data for each of the 4 target days
      const daysData = targetDays.map((dayInfo) => {
        // Find matching TrainingDay in the plan for this team
        let matchedDay: WeeklyTrainingDay | null = null;
        if (teamPlan && teamPlan.weeks) {
          // 1. Direct date check across weeks
          for (const week of teamPlan.weeks) {
            const found = week.trainingDays?.find(
              (td) => normalizeDateStr(td.date) === dayInfo.isoDate
            );
            if (found) {
              matchedDay = found;
              break;
            }
          }

          // 2. Check calculated date if startDate exists
          if (!matchedDay && teamPlan.startDate) {
            for (const week of teamPlan.weeks) {
              const calcDate = getCalculatedDateForDay(
                teamPlan.startDate,
                week.weekNumber,
                dayInfo.dayName
              );
              if (calcDate === dayInfo.isoDate) {
                const found = week.trainingDays?.find(
                  (td) => td.dayName.toLowerCase() === dayInfo.dayName.toLowerCase()
                );
                if (found) {
                  matchedDay = found;
                  break;
                }
              }
            }
          }

          // 3. Fallback: day with same weekday name in the activeWeek (only if dayInfo falls into activeWeek)
          if (!matchedDay && activeWeek && activeWeek.trainingDays) {
            const mon = teamPlan.startDate ? getCalculatedDateForDay(teamPlan.startDate, activeWeek.weekNumber, "Montag") : "";
            const sun = teamPlan.startDate ? getCalculatedDateForDay(teamPlan.startDate, activeWeek.weekNumber, "Sonntag") : "";
            const isInWeek = (!mon || !sun) || (dayInfo.isoDate >= mon && dayInfo.isoDate <= sun);
            if (isInWeek) {
              matchedDay =
                activeWeek.trainingDays.find(
                  (td) => td.dayName.toLowerCase() === dayInfo.dayName.toLowerCase()
                ) || null;
            }
          }
        }

        // Find matching sessions on this date for this team
        const matchedSessions = sessions.filter((s) => {
          if (s.team?.toLowerCase().trim() !== teamName.toLowerCase().trim()) {
            return false;
          }
          const sDate = normalizeDateStr(s.date);
          if (sDate) {
            // Strict date match when date is specified
            return sDate === dayInfo.isoDate;
          }
          // Fallback if session has no date set
          if (matchedDay?.sessionIds && matchedDay.sessionIds.includes(s.id)) return true;
          if (s.periodizationLink?.dayId && matchedDay?.id && s.periodizationLink.dayId === matchedDay.id) {
            return true;
          }
          return false;
        });

        const primarySession = matchedSessions[0] || null;

        // Determine Schwerpunkttag
        let schwerpunkttag = "";
        let schwerpunktType: "training" | "match" | "rest" | "other" = "other";

        if (typeof matchedDay?.dayFunction === "string" && matchedDay.dayFunction.trim()) {
          schwerpunkttag = matchedDay.dayFunction.trim();
        } else if (typeof primarySession?.dayFunction === "string" && primarySession.dayFunction.trim()) {
          schwerpunkttag = primarySession.dayFunction.trim();
        } else if (typeof matchedDay?.focus === "string" && matchedDay.focus.trim()) {
          schwerpunkttag = matchedDay.focus.trim();
        } else if (matchedDay?.type === "match") {
          schwerpunkttag = "Matchday (Wettkampf)";
          schwerpunktType = "match";
        } else if (matchedDay?.type === "rest") {
          schwerpunkttag = "Regeneration / Ruhetag";
          schwerpunktType = "rest";
        } else if (typeof primarySession?.topic === "string" && primarySession.topic.trim()) {
          schwerpunkttag = primarySession.topic.trim();
        } else if (primarySession) {
          schwerpunkttag = "Trainingstag (Einheit angesetzt)";
          schwerpunktType = "training";
        } else {
          schwerpunkttag = "Kein Schwerpunkt hinterlegt";
        }

        const schwerpunktLower = String(schwerpunkttag).toLowerCase();
        if (matchedDay?.type === "match" || schwerpunktLower.includes("match") || schwerpunktLower.includes("spiel")) {
          schwerpunktType = "match";
        } else if (matchedDay?.type === "rest" || schwerpunktLower.includes("regen") || schwerpunktLower.includes("frei")) {
          schwerpunktType = "rest";
        } else if (primarySession || matchedDay?.type === "training" || schwerpunktLower.includes("schwerpunkt")) {
          schwerpunktType = "training";
        }

        // Determine Tagesziel
        let tagesziel = "";
        if (typeof matchedDay?.dailyGoal === "string" && matchedDay.dailyGoal.trim()) {
          tagesziel = matchedDay.dailyGoal.trim();
        } else if (typeof matchedDay?.learningGoal === "string" && matchedDay.learningGoal.trim()) {
          tagesziel = matchedDay.learningGoal.trim();
        } else if (typeof primarySession?.learningGoal === "string" && primarySession.learningGoal.trim()) {
          tagesziel = primarySession.learningGoal.trim();
        } else if (typeof primarySession?.topic === "string" && primarySession.topic.trim()) {
          tagesziel = primarySession.topic.trim();
        } else if (typeof matchedDay?.focus === "string" && matchedDay.focus.trim()) {
          tagesziel = matchedDay.focus.trim();
        } else if (matchedDay?.type === "match") {
          tagesziel = "Wettkampfspiel unter realen Bedingungen";
        } else if (matchedDay?.type === "rest") {
          tagesziel = "Regeneration, physische & mentale Erholung";
        } else if (typeof primarySession?.title === "string" && primarySession.title.trim()) {
          tagesziel = primarySession.title.trim();
        } else {
          tagesziel = "Kein spezifisches Tagesziel hinterlegt";
        }

        return {
          dayInfo,
          matchedDay,
          matchedSessions,
          primarySession,
          schwerpunkttag,
          schwerpunktType,
          tagesziel,
        };
      });

      return {
        teamName,
        teamPlan,
        activeWeek,
        wochenziel: wochenziel || "Kein spezifisches Wochenziel hinterlegt",
        daysData,
      };
    });
  }, [filteredTeams, plans, targetDays, currentKW, sessions]);

  const isFiltered = selectedTeams.length > 0 || searchQuery.trim().length > 0;

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-300">
      {/* Search & Team Filter Bar */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700 shadow-2xs shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                  Mannschafts-Cockpit
                </h2>
                <Badge variant="outline" className="bg-blue-50 text-blue-800 border-blue-200 font-extrabold text-xs px-2 py-0.5">
                  {filteredTeams.length} von {availableTeams.length} {availableTeams.length === 1 ? "Mannschaft" : "Mannschaften"}
                </Badge>
                {currentKW && (
                  <Badge variant="outline" className="bg-slate-100 text-slate-700 border-slate-200 font-bold text-xs px-2 py-0.5">
                    KW {currentKW}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Wochenziele und Trainingsdramaturgie für Heute & die folgenden 3 Tage pro Mannschaft.
              </p>
            </div>
          </div>

          {/* Filter Controls */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {/* Multi-Select Team Dropdown */}
            <div className="relative" ref={teamDropdownRef}>
              <button
                type="button"
                onClick={() => setIsTeamDropdownOpen(!isTeamDropdownOpen)}
                className={`flex items-center justify-between gap-2 px-3 py-2 border rounded-xl text-xs font-bold transition-all cursor-pointer h-9 w-full sm:w-[220px] select-none ${
                  selectedTeams.length > 0
                    ? "bg-blue-50/80 border-blue-300 text-blue-900 ring-2 ring-blue-500/10"
                    : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <Filter className={`w-3.5 h-3.5 shrink-0 ${selectedTeams.length > 0 ? "text-blue-600" : "text-slate-400"}`} />
                  <span className="truncate">
                    {selectedTeams.length === 0
                      ? "Alle Mannschaften"
                      : selectedTeams.length === 1
                      ? selectedTeams[0]
                      : `${selectedTeams.length} Mannschaften`}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {selectedTeams.length > 0 && (
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-black flex items-center justify-center">
                      {selectedTeams.length}
                    </span>
                  )}
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${isTeamDropdownOpen ? "rotate-180" : ""}`} />
                </div>
              </button>

              {/* Dropdown Menu */}
              {isTeamDropdownOpen && (
                <div className="absolute right-0 mt-1.5 z-50 w-72 bg-white border border-slate-200 rounded-2xl shadow-xl py-2 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-3.5 py-2 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
                    <span className="text-[11px] font-black text-slate-600 uppercase tracking-wider">
                      Teams auswählen
                    </span>
                    <div className="flex items-center gap-2">
                      {selectedTeams.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedTeams([])}
                          className="text-[11px] font-bold text-slate-500 hover:text-slate-800 transition cursor-pointer"
                        >
                          Alle
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="p-1.5 max-h-64 overflow-y-auto space-y-0.5">
                    {availableTeams.map((teamName) => {
                      const isChecked = selectedTeams.includes(teamName);
                      const colors = getTeamColors(teamName);

                      return (
                        <label
                          key={teamName}
                          className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer select-none transition-colors ${
                            isChecked
                              ? "bg-blue-50 text-blue-900"
                              : "hover:bg-slate-50 text-slate-700"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleTeam(teamName)}
                              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                            />
                            <div
                              className="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black shrink-0 border"
                              style={{
                                backgroundColor: colors.bg || "#f1f5f9",
                                color: colors.text || "#0f172a",
                                borderColor: colors.border || "#cbd5e1",
                              }}
                            >
                              {teamName.substring(0, 2).toUpperCase()}
                            </div>
                            <span className="truncate">{teamName}</span>
                          </div>
                          {isChecked && (
                            <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          )}
                        </label>
                      );
                    })}
                  </div>

                  {selectedTeams.length > 0 && (
                    <div className="p-2 border-t border-slate-100 bg-slate-50/50">
                      <button
                        type="button"
                        onClick={() => setSelectedTeams([])}
                        className="w-full py-1.5 text-center text-xs font-bold text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition cursor-pointer"
                      >
                        Auswahl zurücksetzen (Alle anzeigen)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Search input */}
            <div className="relative w-full sm:w-60">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Team suchen..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-8 py-2 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all h-9"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                  title="Suche leeren"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Reset Filter Button if active */}
            {isFiltered && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="h-9 px-2.5 text-xs font-bold text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl cursor-pointer shrink-0 gap-1"
                title="Alle Filter zurücksetzen"
              >
                <X className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </Button>
            )}
          </div>
        </div>

        {/* Quick-Filter Pills Bar */}
        {availableTeams.length > 1 && (
          <div className="pt-3 border-t border-slate-100 flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-1 flex items-center gap-1">
              <Filter className="w-3 h-3" />
              <span>Teams:</span>
            </span>

            {/* "Alle" Pill */}
            <button
              type="button"
              onClick={handleSelectAllTeams}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                selectedTeams.length === 0
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
              }`}
            >
              <span>Alle Teams</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                selectedTeams.length === 0 ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
              }`}>
                {availableTeams.length}
              </span>
            </button>

            {/* Individual Team Pills */}
            {availableTeams.map((teamName) => {
              const isSelected = selectedTeams.includes(teamName);
              const colors = getTeamColors(teamName);

              return (
                <button
                  key={teamName}
                  type="button"
                  onClick={() => handleSelectOnlyTeam(teamName)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 flex items-center gap-2 border ${
                    isSelected
                      ? "bg-blue-600 text-white border-blue-600 shadow-xs ring-2 ring-blue-500/20"
                      : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300"
                  }`}
                  title={`Nur ${teamName} anzeigen (Klicken zum Umschalten)`}
                >
                  <div
                    className={`w-4 h-4 rounded-md flex items-center justify-center text-[9px] font-black border shrink-0 ${
                      isSelected ? "border-white/30 text-white" : ""
                    }`}
                    style={{
                      backgroundColor: isSelected ? "rgba(255,255,255,0.2)" : (colors.bg || "#f1f5f9"),
                      color: isSelected ? "#ffffff" : (colors.text || "#0f172a"),
                      borderColor: isSelected ? "rgba(255,255,255,0.4)" : (colors.border || "#cbd5e1"),
                    }}
                  >
                    {teamName.substring(0, 2).toUpperCase()}
                  </div>
                  <span>{teamName}</span>
                  {isSelected && (
                    <Check className="w-3 h-3 text-white ml-0.5" />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Empty State if no teams are available or match search/filter */}
      {teamTablesData.length === 0 && (
        <Card className="p-8 sm:p-12 text-center bg-white rounded-2xl border-slate-200 shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 mx-auto mb-4">
            <Users className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-slate-900 mb-1">
            {isFiltered ? "Keine Mannschaften entsprechen dem Filter" : "Keine Mannschaften vorhanden"}
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto mb-6">
            {isFiltered
              ? "Für deine aktuellen Suche- und Filter-Einstellungen wurden keine passenden Mannschaften gefunden."
              : "Es sind aktuell keine Mannschaften im System angelegt oder für deinen Account freigegeben."}
          </p>
          {isFiltered ? (
            <Button
              variant="outline"
              size="sm"
              onClick={handleResetFilters}
              className="text-xs font-bold rounded-xl cursor-pointer gap-1.5"
            >
              <X className="w-3.5 h-3.5" />
              <span>Filter zurücksetzen</span>
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => onNavigateTab("sessions")}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl cursor-pointer"
            >
              Erste Einheit planen
            </Button>
          )}
        </Card>
      )}

      {/* Tables for each team */}
      <div className="space-y-6">
        {teamTablesData.map((teamData) => {
          const colors = getTeamColors(teamData.teamName);
          const hasCustomWochenziel = teamData.wochenziel !== "Kein spezifisches Wochenziel hinterlegt";

          return (
            <Card
              key={teamData.teamName}
              className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden transition-shadow hover:shadow-md"
            >
              {/* Team Table Header */}
              <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-50/90 to-white border-b border-slate-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shadow-2xs border shrink-0"
                      style={{
                        backgroundColor: colors.bg || "#f1f5f9",
                        color: colors.text || "#0f172a",
                        borderColor: colors.border || "#cbd5e1",
                      }}
                    >
                      {teamData.teamName.substring(0, 3).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                          {teamData.teamName}
                        </h3>
                        {teamData.teamPlan?.name && (
                          <Badge variant="outline" className="text-[11px] font-bold bg-white text-slate-600 border-slate-200">
                            {teamData.teamPlan.name}
                          </Badge>
                        )}
                        {teamData.activeWeek?.calendarWeek != null && (
                          <Badge variant="outline" className="text-[11px] font-bold bg-blue-50 text-blue-700 border-blue-200">
                            KW {String(teamData.activeWeek.calendarWeek).replace(/^KW\s*/i, "").trim()}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 font-medium">
                        Trainingsübersicht für Heute und die kommenden 3 Tage
                      </p>
                    </div>
                  </div>

                  {/* Actions for this team */}
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onNavigateTab("periodization")}
                      className="text-xs h-8 px-3 rounded-xl border-slate-200 hover:bg-slate-100 text-slate-700 font-bold cursor-pointer gap-1.5"
                    >
                      <Layers className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Wochenplan</span>
                    </Button>
                    {onPlanSessionDirect && (
                      <Button
                        size="sm"
                        onClick={() => onPlanSessionDirect({ team: teamData.teamName, date: targetDays[0]?.isoDate })}
                        className="bg-slate-900 hover:bg-slate-800 text-white text-xs h-8 px-3 rounded-xl font-bold cursor-pointer gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5 text-slate-300" />
                        <span>Einheit anlegen</span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* Wochenziel Banner */}
                <div className="mt-4 pt-3.5 border-t border-slate-200/80">
                  <div className={`p-3.5 rounded-xl border flex items-start gap-3 ${
                    hasCustomWochenziel
                      ? "bg-amber-50/60 border-amber-200/80"
                      : "bg-slate-50 border-slate-200/70"
                  }`}>
                    <div className={`p-1.5 rounded-lg shrink-0 mt-0.5 ${
                      hasCustomWochenziel ? "bg-amber-500 text-white shadow-2xs" : "bg-slate-200 text-slate-500"
                    }`}>
                      <Target className="w-4 h-4" />
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-black uppercase tracking-wider text-amber-900">
                          Wochenziel:
                        </span>
                        {teamData.activeWeek?.tacticalFocus && hasCustomWochenziel && (
                          <span className="text-[11px] font-bold text-slate-500">
                            (Schwerpunkt: {teamData.activeWeek.tacticalFocus})
                          </span>
                        )}
                      </div>
                      <p className={`text-xs sm:text-sm font-bold leading-relaxed ${
                        hasCustomWochenziel ? "text-slate-900" : "text-slate-400 italic"
                      }`}>
                        {teamData.wochenziel}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* The 4-Day Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[650px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-black uppercase tracking-wider text-slate-600">
                      <th className="py-3 px-4 w-[22%]">Wochentag & Datum</th>
                      <th className="py-3 px-4 w-[24%]">Schwerpunkttag</th>
                      <th className="py-3 px-4 w-[34%]">Tagesziel</th>
                      <th className="py-3 px-4 w-[20%] text-right">Einheit (Shared View)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {teamData.daysData.map((item) => {
                      const isToday = item.dayInfo.isToday;
                      const hasSession = Boolean(item.primarySession);

                      return (
                        <tr
                          key={item.dayInfo.isoDate}
                          className={`transition-colors ${
                            isToday
                              ? "bg-emerald-50/35 hover:bg-emerald-50/60"
                              : "hover:bg-slate-50/80"
                          }`}
                        >
                          {/* Column 1: Wochentag & Datum */}
                          <td className="py-3.5 px-4 align-top">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {isToday ? (
                                  <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white font-extrabold text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider shadow-2xs">
                                    Heute
                                  </Badge>
                                ) : item.dayInfo.offset === 1 ? (
                                  <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 font-extrabold text-[10px] px-2 py-0.5 rounded-full">
                                    Morgen
                                  </Badge>
                                ) : (
                                  <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                                    {item.dayInfo.label}
                                  </span>
                                )}
                                <span className="font-extrabold text-slate-900 text-sm">
                                  {item.dayInfo.dayName}
                                </span>
                              </div>
                              <div className="text-slate-500 font-medium text-[11px] flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-slate-400" />
                                <span>{item.dayInfo.formattedDate}</span>
                              </div>
                            </div>
                          </td>

                          {/* Column 2: Schwerpunkttag */}
                          <td className="py-3.5 px-4 align-top">
                            <div className="space-y-1">
                              <div className="inline-flex items-center gap-1.5">
                                {item.schwerpunktType === "match" ? (
                                  <Badge className="bg-amber-100 text-amber-800 border-amber-300 font-extrabold text-[11px] px-2.5 py-1 rounded-lg gap-1">
                                    <Trophy className="w-3 h-3 text-amber-600" />
                                    <span>{item.schwerpunkttag}</span>
                                  </Badge>
                                ) : item.schwerpunktType === "rest" ? (
                                  <Badge variant="outline" className="bg-slate-100 text-slate-600 border-slate-200 font-bold text-[11px] px-2.5 py-1 rounded-lg gap-1">
                                    <HeartPulse className="w-3 h-3 text-slate-400" />
                                    <span>{item.schwerpunkttag}</span>
                                  </Badge>
                                ) : item.schwerpunkttag !== "Kein Schwerpunkt hinterlegt" ? (
                                  <Badge className="bg-emerald-100/90 text-emerald-900 border-emerald-300 font-extrabold text-[11px] px-2.5 py-1 rounded-lg gap-1">
                                    <Activity className="w-3 h-3 text-emerald-600" />
                                    <span>{item.schwerpunkttag}</span>
                                  </Badge>
                                ) : (
                                  <span className="text-slate-400 italic text-xs">
                                    Kein Schwerpunkt hinterlegt
                                  </span>
                                )}
                              </div>
                              {item.matchedDay?.mdType && (
                                <div className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">
                                  {item.matchedDay.mdType}
                                </div>
                              )}
                            </div>
                          </td>

                          {/* Column 3: Tagesziel */}
                          <td className="py-3.5 px-4 align-top">
                            <div className="space-y-1">
                              <p className={`font-semibold leading-snug ${
                                item.tagesziel !== "Kein spezifisches Tagesziel hinterlegt"
                                  ? "text-slate-900"
                                  : "text-slate-400 italic"
                              }`}>
                                {item.tagesziel}
                              </p>
                              {item.matchedDay?.notes && item.matchedDay.notes !== item.tagesziel && (
                                <p className="text-[11px] text-slate-500 line-clamp-1">
                                  {item.matchedDay.notes}
                                </p>
                              )}
                            </div>
                          </td>

                          {/* Column 4: Einheit (Shared View Button) */}
                          <td className="py-3.5 px-4 align-top text-right">
                            {hasSession && item.primarySession ? (
                              <div className="flex flex-col items-end gap-1.5">
                                <div className="flex items-center gap-1.5">
                                  <Button
                                    size="sm"
                                    onClick={() => setSelectedSharedSession(item.primarySession)}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs gap-1.5 h-8 px-3 cursor-pointer whitespace-nowrap"
                                    title="Shared View der Einheit ansehen"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Shared View</span>
                                  </Button>
                                  <a
                                    href={getSessionShareLink(item.primarySession, exercises)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 hover:border-emerald-300 transition-colors shrink-0"
                                    title="In neuem Tab öffnen"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                  </a>
                                </div>

                                {item.primarySession.topic && (
                                  <span className="text-[11px] font-bold text-slate-600 max-w-[200px] truncate block text-right">
                                    {item.primarySession.topic}
                                  </span>
                                )}
                                {item.matchedSessions.length > 1 && (
                                  <span className="text-[10px] font-extrabold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                                    +{item.matchedSessions.length - 1} weitere Einheit
                                  </span>
                                )}
                              </div>
                            ) : (
                              <div className="flex flex-col items-end gap-1">
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 bg-slate-100 px-2.5 py-1 rounded-lg">
                                  <Clock className="w-3 h-3 text-slate-400" />
                                  <span>Keine Einheit</span>
                                </span>
                                {onPlanSessionDirect && (
                                  <button
                                    type="button"
                                    onClick={() => onPlanSessionDirect({ team: teamData.teamName, date: item.dayInfo.isoDate })}
                                    className="text-[11px] font-bold text-emerald-600 hover:text-emerald-800 hover:underline cursor-pointer flex items-center gap-0.5"
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>Planen</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Shared View Fullscreen Dialog Modal */}
      <SessionDetailModal
        session={selectedSharedSession}
        isOpen={Boolean(selectedSharedSession)}
        onClose={() => setSelectedSharedSession(null)}
        onEditSession={(session) => {
          if (onEditSessionDirect) {
            onEditSessionDirect(session.id);
          }
          setSelectedSharedSession(null);
        }}
        exercises={exercises}
        plans={plans}
      />
    </div>
  );
};
