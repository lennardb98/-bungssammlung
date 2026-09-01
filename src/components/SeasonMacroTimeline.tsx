import React, { useMemo } from "react";
import { PeriodizationPlan, MacroPhase, MesoWeek } from "@/types";
import {
  Calendar,
  Layers,
  Plus,
  ArrowLeft,
  ArrowRight,
  Pencil,
  Trash2,
  Activity,
  Target,
  ChevronRight,
  Sparkles
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface SeasonMacroTimelineProps {
  activePlan: PeriodizationPlan;
  selectedWeekId: string;
  onSelectWeek: (weekId: string) => void;
  onOpenAddPhase: () => void;
  onEditPhase: (phase: MacroPhase) => void;
  onDeletePhase: (phase: MacroPhase) => void;
  onMovePhase: (phaseId: string, direction: "up" | "down") => void;
  onAddWeek: () => void;
  getISOWeekNumber: (dateStr: string) => number | null;
  getCalculatedDateForDay: (startDateStr: string | undefined, weekNumber: number, dayName: string) => string;
}

// Utility for real today's ISO Calendar Week
function getTodayISOWeek(): { kw: number; dateFormatted: string; todayIsoDate: string } {
  const now = new Date();
  const target = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNr = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNr);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const kw = Math.ceil((((target.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  
  const dateFormatted = now.toLocaleDateString("de-DE", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });

  const todayIsoDate = now.toISOString().split("T")[0];
  return { kw, dateFormatted, todayIsoDate };
}

export const SeasonMacroTimeline: React.FC<SeasonMacroTimelineProps> = ({
  activePlan,
  selectedWeekId,
  onSelectWeek,
  onOpenAddPhase,
  onEditPhase,
  onDeletePhase,
  onMovePhase,
  onAddWeek,
  getISOWeekNumber,
  getCalculatedDateForDay,
}) => {
  const totalWeeks = activePlan.weeks.length || 1;
  const todayInfo = useMemo(() => getTodayISOWeek(), []);

  // Find currently active week object
  const selectedWeek = useMemo(() => {
    return activePlan.weeks.find((w) => w.id === selectedWeekId) || activePlan.weeks[0];
  }, [activePlan.weeks, selectedWeekId]);

  // Find week corresponding to today's date / current KW in active plan
  const matchingTodayWeek = useMemo(() => {
    return activePlan.weeks.find((w) => {
      const mondayDate = getCalculatedDateForDay(activePlan.startDate, w.weekNumber, "Montag");
      const sundayDate = getCalculatedDateForDay(activePlan.startDate, w.weekNumber, "Sonntag");
      const isoKw = getISOWeekNumber(mondayDate);
      if (isoKw === todayInfo.kw) return true;
      if (todayInfo.todayIsoDate >= mondayDate && todayInfo.todayIsoDate <= sundayDate) return true;
      return false;
    });
  }, [activePlan.weeks, activePlan.startDate, todayInfo, getCalculatedDateForDay, getISOWeekNumber]);

  return (
    <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-4 sm:p-5 space-y-4 print:hidden">
      {/* Top Bar: Title, Meta, Current KW and Phase Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-[#0b2240] text-white flex items-center justify-center shadow-xs shrink-0">
            <Layers className="w-4.5 h-4.5 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-black text-slate-900 text-sm sm:text-base tracking-tight">
                Saison-Timeline & Makroebene
              </h3>
              <Badge variant="outline" className="bg-slate-50 border-slate-200 text-slate-700 font-extrabold text-[10px] px-2 py-0.5">
                {activePlan.weeks.length} Wochen • {activePlan.phases.length} Phasen
              </Badge>
              {/* Prominent Current Real-World Calendar Week Badge */}
              <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white font-extrabold text-[11px] px-2.5 py-0.5 flex items-center gap-1 shadow-2xs">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-200 animate-ping" />
                Aktuelle KW: KW {todayInfo.kw} ({todayInfo.dateFormatted})
              </Badge>
            </div>
            <p className="text-[11px] text-slate-500 font-medium">
              Wähle eine Trainingswoche aus, um das vollständige NLZ-Cockpit &amp; die Tagesdramaturgie direkt in der Hauptansicht zu bearbeiten
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {matchingTodayWeek && (
            <Button
              type="button"
              size="sm"
              onClick={() => onSelectWeek(matchingTodayWeek.id)}
              className={`h-8 text-xs font-black rounded-xl px-3 gap-1.5 cursor-pointer shadow-xs transition-all ${
                selectedWeek?.id === matchingTodayWeek.id
                  ? "bg-emerald-700 text-white ring-2 ring-emerald-400"
                  : "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300"
              }`}
              title={`Zu aktueller KW ${todayInfo.kw} springen`}
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>Zu aktueller KW {todayInfo.kw}</span>
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenAddPhase}
            className="h-8 text-xs font-extrabold bg-white hover:bg-slate-50 text-slate-700 border-slate-200 rounded-xl px-2.5 gap-1.5 shadow-2xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-600" />
            + Phase
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onAddWeek}
            className="h-8 text-xs font-black bg-emerald-50 hover:bg-emerald-100/80 text-emerald-800 border-emerald-200 rounded-xl px-2.5 gap-1.5 shadow-2xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-600" />
            + Woche
          </Button>
        </div>
      </div>

      {/* Makrozyklus Phasen-Balken (Visual Multi-Phase Ribbon) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-black text-slate-500 px-0.5">
          <span className="uppercase tracking-wider">Makrophasen-Verlauf</span>
          <span className="text-[10px] text-slate-400 font-medium">Klicke auf eine Phase zum Bearbeiten</span>
        </div>

        <div className="h-7 w-full rounded-2xl bg-slate-100 border border-slate-200/80 p-0.5 flex relative overflow-hidden ring-1 ring-slate-200/50">
          {activePlan.phases.length === 0 ? (
            <div className="w-full flex items-center justify-center text-[10px] font-bold text-slate-400">
              Keine Makrophasen angelegt – Klicke auf "+ Phase"
            </div>
          ) : (
            activePlan.phases.map((phase) => {
              const phaseWeeks = Math.max(1, phase.endWeek - phase.startWeek + 1);
              const widthPercent = (phaseWeeks / totalWeeks) * 100;

              const isBlue = phase.color?.includes("blue");
              const isRed = phase.color?.includes("red") || phase.color?.includes("rose");
              const isPurple = phase.color?.includes("purple");
              const isAmber = phase.color?.includes("amber");
              const isOrange = phase.color?.includes("orange");

              let colorTheme = "bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-950 border-emerald-300";
              if (isBlue) colorTheme = "bg-blue-500/20 hover:bg-blue-500/30 text-blue-950 border-blue-300";
              if (isRed) colorTheme = "bg-rose-500/20 hover:bg-rose-500/30 text-rose-950 border-rose-300";
              if (isPurple) colorTheme = "bg-purple-500/20 hover:bg-purple-500/30 text-purple-950 border-purple-300";
              if (isAmber) colorTheme = "bg-amber-500/20 hover:bg-amber-500/30 text-amber-950 border-amber-300";
              if (isOrange) colorTheme = "bg-orange-500/20 hover:bg-orange-500/30 text-orange-950 border-orange-300";

              return (
                <div
                  key={phase.id}
                  className={`h-full text-[10px] font-black tracking-wider transition-all duration-200 relative group cursor-pointer border-r border-slate-300/60 last:border-r-0 flex items-center justify-center px-1 truncate ${colorTheme}`}
                  style={{ width: `${widthPercent}%` }}
                  onClick={() => onEditPhase(phase)}
                  title={`${phase.name} | ${phase.tacticalTheme} (Klicken zum Bearbeiten)`}
                >
                  <span className="truncate drop-shadow-xs font-mono">
                    {phase.name}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Interactive Micro-Week Selector Ribbon */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-black text-slate-600 px-0.5">
          <span className="uppercase tracking-wider flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-emerald-600" />
            Wochen-Navigation (Mesozyklen)
          </span>
          {selectedWeek && (
            <span className="text-[11px] font-bold text-emerald-700">
              {(() => {
                const mon = getCalculatedDateForDay(activePlan.startDate, selectedWeek.weekNumber, "Montag");
                const kw = getISOWeekNumber(mon);
                return `Aktiv: KW ${kw || selectedWeek.calendarWeek || selectedWeek.weekNumber}`;
              })()}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1.5 pt-0.5 scrollbar-thin scrollbar-thumb-slate-300">
          {activePlan.weeks.map((w) => {
            const isSelected = w.id === selectedWeek?.id;
            const mondayDate = getCalculatedDateForDay(activePlan.startDate, w.weekNumber, "Montag");
            const sundayDate = getCalculatedDateForDay(activePlan.startDate, w.weekNumber, "Sonntag");
            const isoKw = getISOWeekNumber(mondayDate);
            const isCurrentTodayWeek = isoKw === todayInfo.kw || (todayInfo.todayIsoDate >= mondayDate && todayInfo.todayIsoDate <= sundayDate);
            const matchedPhase = activePlan.phases.find(
              (p) => w.weekNumber >= p.startWeek && w.weekNumber <= p.endWeek
            );
            const daysCount = (w.trainingDays || []).length;
            const trainingCount = (w.trainingDays || []).filter((d) => d.type === "training" || !d.type).length;
            const matchCount = (w.trainingDays || []).filter((d) => d.type === "match").length;

            const formatShortDate = (dStr: string) => {
              if (!dStr) return "";
              const parts = dStr.split("-");
              if (parts.length === 3) return `${parts[2]}.${parts[1]}.`;
              return dStr;
            };

            return (
              <button
                key={w.id}
                type="button"
                onClick={() => onSelectWeek(w.id)}
                className={`flex flex-col text-left shrink-0 p-2.5 rounded-2xl border transition-all cursor-pointer min-w-[155px] max-w-[185px] relative ${
                  isSelected
                    ? "bg-[#0b2240] text-white border-[#0b2240] shadow-md ring-2 ring-emerald-500/50 scale-[1.02]"
                    : isCurrentTodayWeek
                    ? "bg-emerald-50/70 hover:bg-emerald-50 text-slate-800 border-emerald-300 ring-1 ring-emerald-400/40 hover:shadow-xs"
                    : "bg-slate-50 hover:bg-white text-slate-800 border-slate-200/90 hover:border-slate-300 hover:shadow-xs"
                }`}
              >
                {/* Header with KW Badge */}
                <div className="flex items-center justify-between gap-1 w-full">
                  <div className="flex items-center gap-1">
                    <span className={`font-mono font-black text-xs px-2 py-0.5 rounded-md flex items-center gap-1 ${
                      isSelected ? "bg-emerald-500 text-slate-950" : isCurrentTodayWeek ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-800"
                    }`}>
                      KW {isoKw || w.calendarWeek || w.weekNumber}
                    </span>
                  </div>
                  {isCurrentTodayWeek && (
                    <span className="text-[8px] font-black uppercase tracking-wider bg-emerald-500 text-white px-1.5 py-0.5 rounded-full shadow-2xs">
                      Heute
                    </span>
                  )}
                </div>

                {/* Date range */}
                {mondayDate && (
                  <div className={`text-[9px] font-mono font-semibold mt-1 ${
                    isSelected ? "text-slate-300" : "text-slate-500"
                  }`}>
                    {formatShortDate(mondayDate)} - {formatShortDate(sundayDate)}
                  </div>
                )}

                <div className="mt-1 min-w-0">
                  <p className={`text-[11px] font-bold truncate leading-tight ${
                    isSelected ? "text-white" : "text-slate-900"
                  }`}>
                    {w.learningGoal || w.tacticalFocus || "Trainingswoche"}
                  </p>
                  <p className={`text-[10px] truncate ${
                    isSelected ? "text-emerald-300 font-medium" : "text-slate-500"
                  }`}>
                    {w.gamePhase ? w.gamePhase.replace(/^\d+\.\s*/, "") : (matchedPhase?.name || "Keine Phase")}
                  </p>
                </div>

                <div className="mt-2 pt-1.5 border-t border-slate-200/40 flex items-center justify-between text-[9px] font-bold">
                  <span className={isSelected ? "text-slate-300" : "text-slate-500"}>
                    {daysCount} Tage ({trainingCount}T/{matchCount}S)
                  </span>
                  <span className={`px-1.5 py-0.2 rounded font-mono ${
                    w.physicalLoad === "High"
                      ? "bg-rose-500/20 text-rose-300"
                      : w.physicalLoad === "Medium"
                      ? "bg-amber-500/20 text-amber-300"
                      : "bg-emerald-500/20 text-emerald-300"
                  }`}>
                    {w.physicalLoad || "Med"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Accordion / Quick Phase Editor Details (Collapsible & Clean) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 pt-1 border-t border-slate-100">
        {activePlan.phases.map((phase, idx) => (
          <div
            key={phase.id}
            className="bg-slate-50/80 hover:bg-slate-50 rounded-2xl p-2.5 border border-slate-200/80 flex flex-col justify-between gap-1.5 transition-all text-left group"
          >
            <div
              className="cursor-pointer space-y-0.5"
              onClick={() => onEditPhase(phase)}
            >
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      phase.color?.includes("blue")
                        ? "bg-blue-500"
                        : phase.color?.includes("red")
                        ? "bg-rose-500"
                        : phase.color?.includes("purple")
                        ? "bg-purple-500"
                        : phase.color?.includes("amber")
                        ? "bg-amber-500"
                        : phase.color?.includes("orange")
                        ? "bg-orange-500"
                        : "bg-emerald-500"
                    }`}
                  />
                  <h4 className="text-[11px] font-black text-slate-800 truncate" title={phase.name}>
                    {phase.name}
                  </h4>
                </div>
                <Badge variant="secondary" className="text-[9px] font-extrabold bg-white border border-slate-200 text-slate-700 px-1 py-0 shrink-0">
                  W{phase.startWeek}–{phase.endWeek}
                </Badge>
              </div>
              <p className="text-[10px] text-emerald-800 font-bold truncate leading-tight">
                {phase.tacticalTheme || "Kein Schwerpunkt"}
              </p>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 text-[10px]">
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMovePhase(phase.id, "up");
                  }}
                  className="p-0.5 rounded text-slate-400 hover:text-slate-700 disabled:opacity-20 cursor-pointer"
                  title="Phase nach links verschieben"
                >
                  <ArrowLeft className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  disabled={idx === activePlan.phases.length - 1}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMovePhase(phase.id, "down");
                  }}
                  className="p-0.5 rounded text-slate-400 hover:text-slate-700 disabled:opacity-20 cursor-pointer"
                  title="Phase nach rechts verschieben"
                >
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onEditPhase(phase)}
                  className="text-slate-500 hover:text-emerald-700 p-0.5 cursor-pointer"
                  title="Phase bearbeiten"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePhase(phase)}
                  className="text-slate-400 hover:text-red-600 p-0.5 cursor-pointer"
                  title="Phase löschen"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
