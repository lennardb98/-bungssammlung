import React from "react";
import { PeriodizationPlan, TrainingSession } from "@/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Calendar,
  Activity,
  BookOpen,
  Layers,
  Users,
  Target,
  Trophy,
  Clock,
  AlertTriangle,
  Plus,
  Pencil,
  Trash2,
  Copy,
  Link2
} from "lucide-react";

interface PeriodizationCardsViewProps {
  activePlan: PeriodizationPlan;
  tablePhaseFilter: string;
  tableTypeFilter: string;
  tableIntensityFilter: string;
  tableSearch: string;
  sessions: TrainingSession[];
  exercisePrinciples?: string[];
  getCalculatedDateForDay: (startDateStr: string | undefined, weekNumber: number, dayName: string) => string;
  getISOWeekNumber: (dateStr: string) => number | null;
  formatDateGerman: (dateStr: string) => string;
  WEEKDAY_NAMES: readonly string[];
  setTargetWeekForNewDay: (weekId: string) => void;
  setIsAddDayModalOpen: (open: boolean) => void;
  handleDuplicateWeek: (weekId: string) => void;
  handleDeleteWeek: (weekId: string) => void;
  handleDirectPlanSession: (week: any, day: any, rawDate: string) => void;
  setEditingDayData: (data: any) => void;
  setIsEditDayModalOpen: (open: boolean) => void;
  handleDeleteDay: (weekId: string, dayId: string) => void;
  setViewingSession: (session: TrainingSession) => void;
  handleApplyTemplateToAllWeeks: () => void;
  onOpenNLZCockpit?: (weekId: string) => void;
  onLinkSession?: (weekId: string, dayId: string) => void;
}

export const PeriodizationCardsView: React.FC<PeriodizationCardsViewProps> = ({
  activePlan,
  tablePhaseFilter,
  tableTypeFilter,
  tableIntensityFilter,
  tableSearch,
  sessions,
  getCalculatedDateForDay,
  getISOWeekNumber,
  formatDateGerman,
  WEEKDAY_NAMES,
  setTargetWeekForNewDay,
  setIsAddDayModalOpen,
  handleDuplicateWeek,
  handleDeleteWeek,
  handleDirectPlanSession,
  setEditingDayData,
  setIsEditDayModalOpen,
  handleDeleteDay,
  setViewingSession,
  handleApplyTemplateToAllWeeks,
  onOpenNLZCockpit,
  onLinkSession
}) => {
  return (
    <div className="space-y-6">
      {activePlan.weeks.map((week) => {
        const matchedPhase = activePlan.phases.find(
          (p) => week.weekNumber >= p.startWeek && week.weekNumber <= p.endWeek
        );
        const days = week.trainingDays || [];
        const trainingCount = days.filter((d) => d.type === "training" || !d.type).length;
        const matchCount = days.filter((d) => d.type === "match").length;
        const weekMondayDate = getCalculatedDateForDay(activePlan.startDate, week.weekNumber, "Montag");
        const weekIsoWeek = getISOWeekNumber(weekMondayDate);

        // Filter days for this week
        const filteredDays = days.filter((day) => {
          const rawDate = day.date || getCalculatedDateForDay(activePlan.startDate, week.weekNumber, day.dayName);
          const formattedDate = formatDateGerman(rawDate);
          const dayKw = getISOWeekNumber(rawDate);

          if (tablePhaseFilter !== "all" && matchedPhase?.id !== tablePhaseFilter) return false;
          if (tableTypeFilter !== "all" && day.type !== tableTypeFilter) return false;
          if (tableIntensityFilter !== "all" && day.intensity !== tableIntensityFilter) return false;
          if (tableSearch.trim()) {
            const q = tableSearch.toLowerCase();
            const matches =
              (rawDate || "").toLowerCase().includes(q) ||
              (formattedDate || "").toLowerCase().includes(q) ||
              (dayKw ? `kw ${dayKw}` : "").includes(q) ||
              (day.dayName || "").toLowerCase().includes(q) ||
              (day.focus || "").toLowerCase().includes(q) ||
              (day.learningGoal || "").toLowerCase().includes(q) ||
              (day.gamePhase || "").toLowerCase().includes(q) ||
              (day.principle || "").toLowerCase().includes(q) ||
              (day.methodology || "").toLowerCase().includes(q) ||
              (day.individualization || "").toLowerCase().includes(q) ||
              (week.learningGoal || "").toLowerCase().includes(q) ||
              (week.gamePhase || "").toLowerCase().includes(q) ||
              (week.principle || "").toLowerCase().includes(q) ||
              (week.methodology || "").toLowerCase().includes(q) ||
              (week.individualization || "").toLowerCase().includes(q) ||
              (week.technicalFocus || "").toLowerCase().includes(q) ||
              (week.tacticalFocus || "").toLowerCase().includes(q) ||
              (day.notes || "").toLowerCase().includes(q) ||
              (week.notes || "").toLowerCase().includes(q) ||
              (matchedPhase?.name || "").toLowerCase().includes(q);
            if (!matches) return false;
          }
          return true;
        });

        if (
          filteredDays.length === 0 &&
          (tableSearch || tablePhaseFilter !== "all" || tableTypeFilter !== "all" || tableIntensityFilter !== "all")
        ) {
          return null;
        }

        return (
          <div
            key={`week-card-view-${week.id}`}
            className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden transition-all"
          >
            {/* Woche Kopfzeile */}
            <div className="bg-slate-50 border-b border-slate-200/80 p-4 sm:p-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="bg-[#0b2240] text-white font-mono font-black text-xs px-3 py-1.5 rounded-xl shadow-xs flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                    KW {weekIsoWeek || week.calendarWeek || week.weekNumber}
                  </span>
                  {matchedPhase && (
                    <Badge
                      variant="outline"
                      className={`${
                        matchedPhase.color || "bg-purple-50 text-purple-700 border-purple-200"
                      } font-black text-xs px-3 py-1 rounded-xl`}
                    >
                      {matchedPhase.name}
                    </Badge>
                  )}
                  <span className="text-xs font-bold text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-xl shadow-2xs">
                    {days.length} {days.length === 1 ? "Tag" : "Tage"} • {trainingCount}x Training • {matchCount}x Spiel
                  </span>
                </div>

                {/* Schnellaktionen der Woche */}
                <div className="flex items-center gap-2 shrink-0 print:hidden">
                  {onOpenNLZCockpit && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => onOpenNLZCockpit(week.id)}
                      className="h-8 bg-purple-600 hover:bg-purple-700 text-xs text-white font-extrabold px-3 rounded-xl gap-1.5 cursor-pointer shadow-xs"
                      title="NLZ Emsland Trainingswochenplan Cockpit öffnen"
                    >
                      <BookOpen className="w-3.5 h-3.5" /> NLZ Cockpit
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setTargetWeekForNewDay(week.id);
                      setIsAddDayModalOpen(true);
                    }}
                    className="h-8 bg-white hover:bg-emerald-50 text-xs text-emerald-800 border-slate-200 font-black px-3 rounded-xl gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5 text-emerald-600" /> Tag hinzufügen
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDuplicateWeek(week.id)}
                    className="h-8 text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-xl px-2.5 cursor-pointer"
                    title="Woche duplizieren"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDeleteWeek(week.id)}
                    className="h-8 text-xs text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl px-2.5 cursor-pointer"
                    title="Woche löschen"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>

              {/* Die 5 Wochen-Leitsäulen (Wochenziele) */}
              <div className="mt-3.5 pt-3.5 border-t border-slate-200/70 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                {/* 1. Wochen-Lernziel */}
                <div className="bg-white p-2.5 rounded-xl border border-slate-200/80 shadow-2xs">
                  <div className="text-[10px] font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1 mb-1">
                    <Target className="w-3 h-3 text-emerald-600" />
                    1. Wochen-Lernziel
                  </div>
                  <div className="font-bold text-slate-900 leading-snug line-clamp-2">
                    {week.learningGoal || week.tacticalFocus || (
                      <span className="text-slate-400 font-normal italic">Nicht definiert</span>
                    )}
                  </div>
                </div>

                {/* 2. Spielphase */}
                <div className="bg-white p-2.5 rounded-xl border border-slate-200/80 shadow-2xs">
                  <div className="text-[10px] font-black uppercase tracking-wider text-blue-800 flex items-center gap-1 mb-1">
                    <Activity className="w-3 h-3 text-blue-600" />
                    2. Spielphase
                  </div>
                  <div className="font-semibold text-slate-800 leading-snug truncate">
                    {week.gamePhase || <span className="text-slate-400 font-normal italic">–</span>}
                  </div>
                </div>

                {/* 3. Taktisches Prinzip */}
                <div className="bg-white p-2.5 rounded-xl border border-slate-200/80 shadow-2xs">
                  <div className="text-[10px] font-black uppercase tracking-wider text-indigo-800 flex items-center gap-1 mb-1">
                    <BookOpen className="w-3 h-3 text-indigo-600" />
                    3. Takt. Prinzip
                  </div>
                  <div className="font-semibold text-slate-800 leading-snug truncate">
                    {week.principle || <span className="text-slate-400 font-normal italic">–</span>}
                  </div>
                </div>

                {/* 4. Methodik */}
                <div className="bg-white p-2.5 rounded-xl border border-slate-200/80 shadow-2xs">
                  <div className="text-[10px] font-black uppercase tracking-wider text-purple-800 flex items-center gap-1 mb-1">
                    <Layers className="w-3 h-3 text-purple-600" />
                    4. Methodik
                  </div>
                  <div className="font-semibold text-slate-800 leading-snug truncate">
                    {week.methodology || <span className="text-slate-400 font-normal italic">–</span>}
                  </div>
                </div>

                {/* 5. Individualisierung */}
                <div className="bg-white p-2.5 rounded-xl border border-slate-200/80 shadow-2xs">
                  <div className="text-[10px] font-black uppercase tracking-wider text-amber-800 flex items-center gap-1 mb-1">
                    <Users className="w-3 h-3 text-amber-600" />
                    5. Individualisierung
                  </div>
                  <div className="font-semibold text-slate-800 leading-snug truncate">
                    {week.individualization || <span className="text-slate-400 font-normal italic">–</span>}
                  </div>
                </div>
              </div>
            </div>

            {/* Tageskarten-Raster der Woche */}
            <div className="p-4 sm:p-5 bg-slate-100/40">
              {filteredDays.length === 0 ? (
                <div className="p-6 text-center bg-white rounded-2xl border border-slate-200 text-slate-500 text-xs">
                  Keine Trainingstage für die gewählten Filter in dieser Woche.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                  {filteredDays.map((day) => {
                    const rawDate =
                      day.date || getCalculatedDateForDay(activePlan.startDate, week.weekNumber, day.dayName);
                    const formattedDate = formatDateGerman(rawDate);
                    const dayKw = getISOWeekNumber(rawDate);

                    // Calculate Matchday-Tag (MD-X)
                    const matchDay = days.find((d) => d.type === "match");
                    let mdBadge: string | null = null;
                    if (matchDay) {
                      const matchDayIndex = WEEKDAY_NAMES.indexOf(matchDay.dayName as any);
                      const currentDayIndex = WEEKDAY_NAMES.indexOf(day.dayName as any);
                      if (matchDayIndex !== -1 && currentDayIndex !== -1) {
                        const diff = currentDayIndex - matchDayIndex;
                        if (diff === 0) mdBadge = "MD";
                        else if (diff < 0) mdBadge = `MD${diff}`;
                        else mdBadge = `MD+${diff}`;
                      }
                    }

                    const isMatch = day.type === "match";
                    const isRest = day.type === "rest";
                    const isOther = day.type === "other";

                    return (
                      <div
                        key={`card-day-${day.id}`}
                        className={`rounded-2xl border transition-all flex flex-col justify-between shadow-2xs hover:shadow-md ${
                          isMatch
                            ? "bg-gradient-to-b from-rose-50/70 via-white to-white border-rose-200"
                            : isRest
                            ? "bg-slate-50/80 border-slate-200 text-slate-600"
                            : isOther
                            ? "bg-amber-50/50 border-amber-200"
                            : "bg-white border-slate-200 hover:border-emerald-300"
                        }`}
                      >
                        {/* Tageskarte Kopfbereich */}
                        <div className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-black text-slate-900 text-base">
                                  {day.dayName}
                                </span>
                                {mdBadge && (
                                  <span
                                    className={`font-mono text-[10px] font-black px-2 py-0.5 rounded-md ${
                                      mdBadge === "MD"
                                        ? "bg-red-600 text-white"
                                        : mdBadge === "MD-1"
                                        ? "bg-amber-500 text-white"
                                        : "bg-slate-800 text-white"
                                    }`}
                                  >
                                    {mdBadge}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1 mt-0.5">
                                <Calendar className="w-3 h-3 text-slate-400" />
                                <span>{formattedDate}</span>
                                {dayKw && (
                                  <span className="text-slate-400 font-mono text-[10px]">(KW {dayKw})</span>
                                )}
                              </div>
                            </div>

                            {/* Belastungs-Pill */}
                            <div>
                              {day.intensity === "High" && (
                                <span className="bg-red-100 text-red-900 border border-red-200 text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                                  <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse"></span>
                                  High
                                </span>
                              )}
                              {day.intensity === "Medium" && (
                                <span className="bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                                  <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                                  Medium
                                </span>
                              )}
                              {day.intensity === "Low" && (
                                <span className="bg-emerald-100 text-emerald-900 border border-emerald-200 text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                                  Low
                                </span>
                              )}
                              {day.intensity === "Recovery" && (
                                <span className="bg-blue-100 text-blue-900 border border-blue-200 text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                                  Recovery
                                </span>
                              )}
                              {!day.intensity && (
                                <span className="text-[10px] font-medium text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                                  Normal
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Tagestyp Badge */}
                          <div className="flex items-center gap-2">
                            {isMatch ? (
                              <span className="bg-rose-600 text-white font-black text-[11px] px-2.5 py-1 rounded-xl shadow-xs flex items-center gap-1.5">
                                <Trophy className="w-3.5 h-3.5" /> Spieltag / Wettkampf
                              </span>
                            ) : isRest ? (
                              <span className="bg-slate-200 text-slate-800 font-bold text-[11px] px-2.5 py-1 rounded-xl flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-slate-600" /> Spielfrei / Regeneration
                              </span>
                            ) : isOther ? (
                              <span className="bg-amber-500 text-white font-bold text-[11px] px-2.5 py-1 rounded-xl flex items-center gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5" /> Sonstiges
                              </span>
                            ) : (
                              <span className="bg-emerald-700 text-white font-extrabold text-[11px] px-2.5 py-1 rounded-xl shadow-xs flex items-center gap-1.5">
                                <Activity className="w-3.5 h-3.5" /> Trainingstag
                              </span>
                            )}
                          </div>

                          {/* 🎯 1. Tages-Lernziel */}
                          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                            <div className="text-[10px] font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1 mb-1">
                              <Target className="w-3 h-3 text-emerald-600" />
                              Lernziel (Tagesziel)
                            </div>
                            <div className="font-black text-slate-900 text-xs leading-snug">
                              {day.learningGoal || day.focus || (
                                <span className="text-slate-400 font-normal italic">
                                  {week.learningGoal ? `Wochenziel: ${week.learningGoal}` : "Kein spezifisches Tagesziel"}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Die 4 Taktiksäulen (Detailchips) */}
                          <div className="space-y-1.5 pt-1">
                            {/* 2. Spielphase */}
                            <div className="flex items-start gap-1.5 text-xs">
                              <span className="text-[10px] font-extrabold text-blue-700 uppercase tracking-wide shrink-0 w-24">
                                🔄 Spielphase:
                              </span>
                              <span className="font-semibold text-slate-800 leading-tight">
                                {day.gamePhase || week.gamePhase || <span className="text-slate-400 italic">Standard</span>}
                              </span>
                            </div>

                            {/* 3. Taktisches Prinzip */}
                            <div className="flex items-start gap-1.5 text-xs">
                              <span className="text-[10px] font-extrabold text-indigo-700 uppercase tracking-wide shrink-0 w-24">
                                📐 Prinzip:
                              </span>
                              <span className="font-semibold text-slate-800 leading-tight">
                                {day.principle || week.principle || <span className="text-slate-400 italic">–</span>}
                              </span>
                            </div>

                            {/* 4. Methodik */}
                            <div className="flex items-start gap-1.5 text-xs">
                              <span className="text-[10px] font-extrabold text-purple-700 uppercase tracking-wide shrink-0 w-24">
                                🧪 Methodik:
                              </span>
                              <span className="font-semibold text-slate-800 leading-tight">
                                {day.methodology || week.methodology || <span className="text-slate-400 italic">–</span>}
                              </span>
                            </div>

                            {/* 5. Individualisierung */}
                            <div className="flex items-start gap-1.5 text-xs">
                              <span className="text-[10px] font-extrabold text-amber-700 uppercase tracking-wide shrink-0 w-24">
                                👤 Individuell:
                              </span>
                              <span className="font-semibold text-slate-800 leading-tight">
                                {day.individualization || week.individualization || <span className="text-slate-400 italic">–</span>}
                              </span>
                            </div>
                          </div>

                          {/* Notizen / Coaching Notes */}
                          {day.notes && (
                            <div className="bg-amber-50/60 p-2.5 rounded-xl border border-amber-200/70 text-[11px] text-amber-950 font-medium leading-relaxed">
                              <div className="text-[9px] font-black uppercase text-amber-800 mb-0.5">Notizen / Inhalte</div>
                              {day.notes}
                            </div>
                          )}

                          {/* Verknüpfte Trainingseinheiten */}
                          {(() => {
                            // Find all sessions matching this day (explicitly linked OR date matching, strictly scoped to plan team)
                            const planTeamClean = (activePlan?.team || "").trim().toLowerCase();
                            const daySessions = sessions.filter(s => {
                              // If plan has a team, session must match that team
                              if (planTeamClean && planTeamClean !== "all") {
                                const sTeamClean = (s.team || "").trim().toLowerCase();
                                if (sTeamClean !== planTeamClean) {
                                  return false;
                                }
                              }
                              if (day.sessionIds && day.sessionIds.includes(s.id)) return true;
                              if (day.linkedSessionIds && day.linkedSessionIds.includes(s.id)) return true;
                              if (s.periodizationLink) {
                                if (s.periodizationLink.dayId && s.periodizationLink.dayId === day.id) return true;
                                if (s.periodizationLink.weekId === week.id && s.periodizationLink.dayName === day.dayName) return true;
                                if (s.periodizationLink.weekNumber === week.weekNumber && s.periodizationLink.dayName === day.dayName) return true;
                              }
                              if (rawDate && s.date && rawDate === s.date) return true;
                              return false;
                            });

                            if (daySessions.length === 0) return null;

                            return (
                              <div className="pt-1">
                                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-purple-600" />
                                  Verknüpfte Einheiten:
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {daySessions.map((sObj) => (
                                    <button
                                      key={sObj.id}
                                      type="button"
                                      onClick={() => setViewingSession(sObj)}
                                      className="inline-flex items-center gap-1 text-[11px] font-bold bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 px-2 py-1 rounded-lg cursor-pointer transition-colors shadow-2xs group"
                                      title={`Trainingseinheit ${sObj.team ? `(${sObj.team}) ` : ''}ansehen`}
                                    >
                                      <Calendar className="w-3 h-3 text-purple-600 group-hover:scale-110 transition-transform" />
                                      <span className="truncate max-w-[150px]">
                                        {sObj.team ? `${sObj.team} Training` : (sObj.title || "Einheit")}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            );
                          })()}
                        </div>

                        {/* Tageskarte Fußzeile mit Aktionen */}
                        <div className="p-3 bg-slate-50/90 border-t border-slate-200/70 flex items-center justify-between gap-2 rounded-b-2xl">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleDirectPlanSession(week, day, rawDate)}
                            className="h-8 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs px-3 rounded-xl gap-1.5 shadow-2xs cursor-pointer flex-1 justify-center"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Einheit planen
                          </Button>

                          {onLinkSession && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => onLinkSession(week.id, day.id)}
                              className="h-8 border-purple-200 hover:bg-purple-50 text-purple-700 font-bold text-xs px-2.5 rounded-xl gap-1 cursor-pointer"
                              title="Bestehende Einheit aus Datenbank verknüpfen"
                            >
                              <Link2 className="w-3.5 h-3.5 text-purple-600" />
                            </Button>
                          )}

                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingDayData({
                                  weekId: week.id,
                                  weekNumber: week.weekNumber,
                                  day: JSON.parse(JSON.stringify(day)),
                                  weekTacticalFocus: week.tacticalFocus || "",
                                  weekTechnicalFocus: week.technicalFocus || ""
                                });
                                setIsEditDayModalOpen(true);
                              }}
                              className="h-8 w-8 p-0 text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 rounded-xl cursor-pointer"
                              title="Tag bearbeiten"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteDay(week.id, day.id)}
                              className="h-8 w-8 p-0 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl cursor-pointer"
                              title="Tag löschen"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* Empty State when no days exist or filtered out */}
      {activePlan.weeks.every((w) => !w.trainingDays || w.trainingDays.length === 0) && (
        <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 shadow-sm">
          <p className="text-xs text-slate-500 mb-3 font-medium">
            Noch keine Trainingstage im Plan hinterlegt.
          </p>
          <Button
            type="button"
            onClick={handleApplyTemplateToAllWeeks}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs h-9 px-4 rounded-xl cursor-pointer shadow-sm"
          >
            Standard-Wochenschema auf alle Wochen anwenden
          </Button>
        </div>
      )}
    </div>
  );
};
