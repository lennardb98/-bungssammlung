import React, { useState, useMemo } from "react";
import { PeriodizationPlan, MesoWeek, MacroPhase } from "@/types";
import {
  Calendar,
  ChevronRight,
  Plus,
  Target,
  Sparkles,
  Trophy,
  Activity,
  Layers,
  ArrowRight,
  CheckCircle2,
  Clock,
  Filter
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface SeasonMonthCalendarViewProps {
  activePlan: PeriodizationPlan;
  selectedWeekId: string;
  onSelectWeekAndOpenCockpit: (weekId: string) => void;
  onAddWeek: () => void;
  onDuplicateWeek: (weekId: string) => void;
  getISOWeekNumber: (dateStr: string) => number | null;
  getCalculatedDateForDay: (startDateStr: string | undefined, weekNumber: number, dayName: string) => string;
}

const MONTH_NAMES = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember"
];

export const SeasonMonthCalendarView: React.FC<SeasonMonthCalendarViewProps> = ({
  activePlan,
  selectedWeekId,
  onSelectWeekAndOpenCockpit,
  onAddWeek,
  onDuplicateWeek,
  getISOWeekNumber,
  getCalculatedDateForDay,
}) => {
  const [selectedMonthFilter, setSelectedMonthFilter] = useState<string>("all");

  // Enrich each week with ISO KW, dates and month grouping
  const enrichedWeeks = useMemo(() => {
    return activePlan.weeks.map((w) => {
      const mondayDate = getCalculatedDateForDay(activePlan.startDate, w.weekNumber, "Montag");
      const sundayDate = getCalculatedDateForDay(activePlan.startDate, w.weekNumber, "Sonntag");
      const isoKw = getISOWeekNumber(mondayDate);

      let monthName = "Unbekannt";
      let monthIndex = -1;
      let year = new Date().getFullYear();

      if (mondayDate) {
        const parts = mondayDate.split("-");
        if (parts.length === 3) {
          year = parseInt(parts[0], 10);
          monthIndex = parseInt(parts[1], 10) - 1;
          if (monthIndex >= 0 && monthIndex < 12) {
            monthName = `${MONTH_NAMES[monthIndex]} ${year}`;
          }
        }
      }

      const phase = activePlan.phases.find(
        (p) => w.weekNumber >= p.startWeek && w.weekNumber <= p.endWeek
      );

      const daysCount = (w.trainingDays || []).length;
      const trainingCount = (w.trainingDays || []).filter((d) => d.type === "training" || !d.type).length;
      const matchDays = (w.trainingDays || []).filter((d) => d.type === "match");

      return {
        ...w,
        mondayDate,
        sundayDate,
        isoKw,
        monthName,
        monthIndex,
        year,
        phase,
        daysCount,
        trainingCount,
        matchDays,
      };
    });
  }, [activePlan, getCalculatedDateForDay, getISOWeekNumber]);

  type EnrichedWeek = (typeof enrichedWeeks)[number];

  // Group weeks by Month
  const monthGroups = useMemo<Record<string, EnrichedWeek[]>>(() => {
    const groups: Record<string, EnrichedWeek[]> = {};
    enrichedWeeks.forEach((w) => {
      if (!groups[w.monthName]) {
        groups[w.monthName] = [];
      }
      groups[w.monthName].push(w);
    });
    return groups;
  }, [enrichedWeeks]);

  const availableMonths = useMemo(() => {
    return Object.keys(monthGroups);
  }, [monthGroups]);

  // Filtered month groups
  const displayedGroups = useMemo<Record<string, EnrichedWeek[]>>(() => {
    if (selectedMonthFilter === "all") return monthGroups;
    return {
      [selectedMonthFilter]: monthGroups[selectedMonthFilter] || [],
    };
  }, [monthGroups, selectedMonthFilter]);

  const formatShortDate = (dStr: string) => {
    if (!dStr) return "";
    const parts = dStr.split("-");
    if (parts.length === 3) return `${parts[2]}.${parts[1]}.`;
    return dStr;
  };

  const getLoadBadge = (load?: string) => {
    switch (load) {
      case "High":
        return <span className="bg-rose-100 text-rose-800 border border-rose-200 text-[10px] font-black px-2 py-0.5 rounded-md">🔴 Hohe Belastung</span>;
      case "Medium":
        return <span className="bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-black px-2 py-0.5 rounded-md">🟡 Mittlere Belastung</span>;
      case "Low":
        return <span className="bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-black px-2 py-0.5 rounded-md">🟢 Niedrige Belastung</span>;
      default:
        return <span className="bg-slate-100 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded-md">Normal</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar with Month Filter & Quick Stats */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200/90 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-emerald-600" />
            <h3 className="font-black text-slate-900 text-base sm:text-lg tracking-tight">
              Saison- &amp; Monatskalender ({activePlan.team})
            </h3>
          </div>
          <p className="text-xs text-slate-500 font-medium">
            Überblick aller {enrichedWeeks.length} geplanten Trainingswochen gruppiert nach Monaten. Klicke auf eine Woche, um direkt in das Wochen-Cockpit zu springen.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Month Selector Pills */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl border border-slate-200">
            <Filter className="w-3.5 h-3.5 text-slate-400 ml-1.5" />
            <select
              value={selectedMonthFilter}
              onChange={(e) => setSelectedMonthFilter(e.target.value)}
              className="bg-transparent border-0 text-xs font-bold text-slate-700 focus:ring-0 cursor-pointer pr-3"
            >
              <option value="all">Alle Monate ({availableMonths.length})</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {m} ({monthGroups[m]?.length} Wochen)
                </option>
              ))}
            </select>
          </div>

          <Button
            type="button"
            onClick={onAddWeek}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl h-9 px-3.5 gap-1.5 shadow-sm cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            + Nächste Woche anlegen
          </Button>
        </div>
      </div>

      {/* Month Groups Rendering */}
      <div className="space-y-8">
        {(Object.entries(displayedGroups) as [string, EnrichedWeek[]][]).map(([monthLabel, weeks]) => (
          <div key={monthLabel} className="space-y-3">
            {/* Month Header Banner */}
            <div className="flex items-center justify-between border-b-2 border-slate-200 pb-2 px-1">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <h4 className="font-black text-slate-900 text-sm sm:text-base tracking-tight uppercase">
                  {monthLabel}
                </h4>
                <Badge variant="outline" className="bg-slate-50 border-slate-200 text-slate-600 text-[10px] font-bold">
                  {weeks.length} {weeks.length === 1 ? "Woche" : "Wochen"}
                </Badge>
              </div>
            </div>

            {/* Weeks Grid for this Month */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {weeks.map((w) => {
                const isSelected = w.id === selectedWeekId;
                return (
                  <div
                    key={w.id}
                    className={`bg-white rounded-2xl border transition-all duration-200 p-4 flex flex-col justify-between space-y-3 shadow-xs hover:shadow-md ${
                      isSelected
                        ? "border-emerald-500 ring-2 ring-emerald-500/20"
                        : "border-slate-200 hover:border-emerald-300"
                    }`}
                  >
                    {/* Top Row: KW Badge & Date Range */}
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-black text-xs bg-[#0b2240] text-white px-2.5 py-0.5 rounded-md flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-emerald-400" />
                          KW {w.isoKw || w.weekNumber}
                        </span>
                      </div>

                      <div className="text-[11px] font-mono font-bold text-slate-500">
                        {formatShortDate(w.mondayDate)} – {formatShortDate(w.sundayDate)}
                      </div>
                    </div>

                    {/* Content Section */}
                    <div className="space-y-2 flex-1">
                      {/* Phase */}
                      {w.phase && (
                        <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400">
                          <Layers className="w-3 h-3 text-slate-400" />
                          <span>{w.phase.name}</span>
                        </div>
                      )}

                      {/* Main Goal / Focus */}
                      <div>
                        <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 block">
                          Wochenziel / Taktischer Schwerpunkt:
                        </span>
                        <h5 className="font-extrabold text-slate-900 text-sm leading-snug line-clamp-2 mt-0.5">
                          {w.learningGoal || w.tacticalFocus || "Noch kein Hauptziel definiert"}
                        </h5>
                      </div>

                      {/* Game Phase & Principle */}
                      {(w.gamePhase || w.principle) && (
                        <div className="bg-slate-50 border border-slate-100 rounded-xl p-2 space-y-1 text-xs">
                          {w.gamePhase && (
                            <div className="flex items-center gap-1 text-[11px] font-bold text-slate-700 truncate">
                              <span className="text-emerald-600">⚽</span>
                              <span className="truncate">{w.gamePhase.replace(/^\d+\.\s*/, "")}</span>
                            </div>
                          )}
                          {w.principle && (
                            <div className="text-[10px] text-slate-500 font-medium truncate">
                              📐 {w.principle}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Matchday Preview (Box A) */}
                      {w.matchDayOpponent && (
                        <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-xl p-2 flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5 truncate">
                            <Trophy className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            <span className="font-extrabold text-emerald-950 truncate">
                              vs. {w.matchDayOpponent}
                            </span>
                          </div>
                          {w.matchDayType && (
                            <Badge variant="outline" className="bg-white border-emerald-300 text-emerald-800 text-[9px] font-bold shrink-0">
                              {w.matchDayType}
                            </Badge>
                          )}
                        </div>
                      )}

                      {/* Load badge */}
                      <div className="flex items-center justify-between pt-1">
                        <div>{getLoadBadge(w.physicalLoad)}</div>
                        <div className="text-[10px] font-bold text-slate-400">
                          {w.trainingCount} Einheiten • {w.daysCount} Tage
                        </div>
                      </div>
                    </div>

                    {/* Bottom Action Footer */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onDuplicateWeek(w.id)}
                        className="text-slate-500 hover:text-slate-900 text-[11px] font-bold h-8 px-2 rounded-lg cursor-pointer"
                        title="Diese Woche als Vorlage für eine neue Woche duplizieren"
                      >
                        Kopieren
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        onClick={() => onSelectWeekAndOpenCockpit(w.id)}
                        className="bg-slate-900 hover:bg-emerald-600 text-white font-black text-xs h-8 px-3 rounded-xl gap-1.5 cursor-pointer shadow-xs transition-all"
                      >
                        <span>Im Cockpit öffnen</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
