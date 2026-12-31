import React, { useState, useEffect, useRef, useMemo } from "react";
import { WeeklyTrainingDay, MesoWeek, TrainingSession } from "@/types";
import { getCalculatedDateForDay, isSessionMatchingDay } from "../lib/dateUtils";
import { Button } from "@/components/ui/button";
import {
  Calendar,
  ExternalLink,
  Pencil,
  Plus,
  Eye,
  CheckCircle2,
  Target,
  Activity,
  Flame,
  Shield,
  Video,
  Users,
  Dumbbell,
  Coffee,
  Lock,
  ArrowRight
} from "lucide-react";

interface ReadOnlyWeeklyDramaturgyTableProps {
  week: MesoWeek;
  planTitle?: string;
  planTeam?: string;
  planStartDate?: string;
  planId?: string;
  calculatedIsoKw?: number | string;
  allSessions?: TrainingSession[];
  onPlanSessionDirect?: (prefillData: any) => void;
  onEditSessionDirect?: (sessionId: string) => void;
  onViewSession?: (session: TrainingSession) => void;
  onOpenInPeriodizationTab?: () => void;
}


const DEFAULT_DAYS: WeeklyTrainingDay[] = [
  { id: "d-1", dayName: "Montag", type: "training", focus: "Schwerpunkt", intensity: "Medium" },
  { id: "d-2", dayName: "Dienstag", type: "training", focus: "Schwerpunkt", intensity: "High" },
  { id: "d-3", dayName: "Mittwoch", type: "rest", focus: "Ruhetag", intensity: "Recovery" },
  { id: "d-4", dayName: "Donnerstag", type: "training", focus: "Schwerpunkt", intensity: "High" },
  { id: "d-5", dayName: "Freitag", type: "training", focus: "Abschluss", intensity: "Low" },
  { id: "d-6", dayName: "Samstag", type: "match", focus: "Wettkampf", intensity: "High" },
  { id: "d-7", dayName: "Sonntag", type: "rest", focus: "Regeneration", intensity: "Recovery" }
];

export const ReadOnlyWeeklyDramaturgyTable: React.FC<ReadOnlyWeeklyDramaturgyTableProps> = ({
  week,
  planTitle = "",
  planTeam = "",
  planStartDate = "",
  planId = "",
  calculatedIsoKw,
  allSessions = [],
  onPlanSessionDirect,
  onEditSessionDirect,
  onViewSession,
  onOpenInPeriodizationTab
}) => {
  const tableContainerRef = useRef<HTMLDivElement | null>(null);
  const focusedColumnRef = useRef<HTMLTableCellElement | null>(null);

  // Training days from week
  const days: WeeklyTrainingDay[] = useMemo(() => {
    if (week.trainingDays && week.trainingDays.length > 0) {
      return week.trainingDays;
    }
    return DEFAULT_DAYS;
  }, [week.trainingDays]);

  // Current real-world date
  const now = useMemo(() => new Date(), []);
  const todayIsoDate = useMemo(() => {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }, [now]);

  // Determine index of today: only a day whose (calculated) date is really today.
  // -1 when today is not part of this week.
  const todayIndex = useMemo(() => {
    if (days.length === 0) return -1;
    return days.findIndex((d) => {
      const calcDate = d.date || (planStartDate && week.weekNumber ? getCalculatedDateForDay(planStartDate, week.weekNumber, d.dayName) : "");
      return calcDate === todayIsoDate;
    });
  }, [days, planStartDate, week.weekNumber, todayIsoDate]);
  const defaultFocusIndex = todayIndex >= 0 ? todayIndex : 0;

  // Focused day state (initialized to today, or the first day)
  const [focusedDayIndex, setFocusedDayIndex] = useState<number>(defaultFocusIndex);

  // Always reset/sync focus to today when week changes or on initial mount
  useEffect(() => {
    setFocusedDayIndex(defaultFocusIndex);
  }, [defaultFocusIndex, week.id]);

  // Gewählten Tag in den sichtbaren Bereich rechts neben der festen Spalte holen (auf Handy und Tablet steht nur dieser Tag da)
  useEffect(() => {
    const timer = setTimeout(() => {
      if (focusedColumnRef.current && tableContainerRef.current) {
        const container = tableContainerRef.current;
        const col = focusedColumnRef.current;
        const labels = (col.parentElement?.firstElementChild as HTMLElement | null)?.offsetWidth || 0;
        const free = container.offsetWidth - labels - col.offsetWidth;
        const scrollTo = col.offsetLeft - labels - Math.max(0, free / 2);
        container.scrollTo({
          left: Math.max(0, scrollTo),
          behavior: "smooth"
        });
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [focusedDayIndex, week.id]);

  // Sessions lookup for a day
  const getDaySessions = (day: WeeklyTrainingDay): TrainingSession[] => {
    return allSessions.filter((s) =>
      isSessionMatchingDay(s, day, week, {
        id: planId,
        startDate: planStartDate,
        team: planTeam
      })
    );
  };

  // Session duration calculator
  const getSessionTotalDuration = (s: TrainingSession): number => {
    if (s.categoryDurations) {
      return Object.values(s.categoryDurations).reduce((acc: number, curr: any) => acc + (Number(curr) || 0), 0);
    }
    if (s.exerciseDurations) {
      return Object.values(s.exerciseDurations).reduce((acc: number, curr: any) => acc + (Number(curr) || 0), 0);
    }
    return 0;
  };

  // Intensity color & badge helper
  const getIntensityBadge = (intensity?: string, isLarge = false) => {
    switch (intensity) {
      case "High":
        return (
          <span className={`inline-flex items-center gap-1 font-semibold rounded-lg bg-rose-50 text-rose-700 border border-rose-200/80 ${isLarge ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-2xs"}`}>
            <Flame className="w-3 h-3 text-rose-600 shrink-0" />
            <span>Hoch</span>
          </span>
        );
      case "Medium":
        return (
          <span className={`inline-flex items-center gap-1 font-semibold rounded-lg bg-amber-50 text-amber-800 border border-amber-200/80 ${isLarge ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-2xs"}`}>
            <Activity className="w-3 h-3 text-amber-600 shrink-0" />
            <span>Mittel</span>
          </span>
        );
      case "Low":
        return (
          <span className={`inline-flex items-center gap-1 font-semibold rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200/80 ${isLarge ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-2xs"}`}>
            <CheckCircle2 className="w-3 h-3 text-emerald-700 shrink-0" />
            <span>Gering</span>
          </span>
        );
      case "Recovery":
        return (
          <span className={`inline-flex items-center gap-1 font-semibold rounded-lg bg-blue-50 text-blue-800 border border-blue-200/80 ${isLarge ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-2xs"}`}>
            <Coffee className="w-3 h-3 text-blue-600 shrink-0" />
            <span>Regenerativ</span>
          </span>
        );
      default:
        return <span className="text-slate-500 font-medium text-xs">–</span>;
    }
  };

  // Cognitive load badge
  const getCognitiveBadge = (load?: string, isLarge = false) => {
    if (!load || load === "-") return <span className="text-slate-500 font-medium text-xs">–</span>;
    const l = load.toLowerCase();
    if (l.includes("hoch") || l.includes("high") || l.includes("sehr")) {
      return (
        <span className={`inline-flex items-center font-semibold rounded-lg bg-purple-50 text-purple-800 border border-purple-200/80 ${isLarge ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-2xs"}`}>
          {load}
        </span>
      );
    }
    if (l.includes("mittel") || l.includes("medium")) {
      return (
        <span className={`inline-flex items-center font-semibold rounded-lg bg-amber-50 text-amber-800 border border-amber-200/80 ${isLarge ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-2xs"}`}>
          {load}
        </span>
      );
    }
    return (
      <span className={`inline-flex items-center font-semibold rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200/80 ${isLarge ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-2xs"}`}>
        {load}
      </span>
    );
  };

  return (
    <div className="w-full space-y-3">
      {/* Top Bar: Quick day selector & "Heute" status */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-slate-50/70 p-2 sm:p-2.5 rounded-xl border border-slate-200/80">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-slate-700 pl-1">
            <Eye className="w-3.5 h-3.5 text-emerald-700" />
            <span className="font-semibold text-xs text-slate-700">
              Tagesansicht:
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {days.map((day, idx) => {
              const isToday = idx === todayIndex;
              const isFocused = idx === focusedDayIndex;
              return (
                <button
                  key={day.id || idx}
                  type="button"
                  onClick={() => setFocusedDayIndex(idx)}
                  className={`px-2.5 py-1 rounded-lg text-xs transition-colors cursor-pointer flex items-center gap-1.5 border ${
                    isFocused
                      ? "bg-white text-slate-900 border-emerald-400 ring-2 ring-emerald-500/15 shadow-2xs font-semibold"
                      : "bg-transparent text-slate-600 border-transparent hover:bg-white/80 hover:text-slate-900 font-medium"
                  }`}
                  title={`${day.dayName} vergrößert anzeigen`}
                >
                  <span>{day.dayName}</span>
                  {isToday && (
                    <span className="inline-flex items-center gap-1 text-2xs font-semibold text-emerald-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Heute
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {todayIndex >= 0 && focusedDayIndex !== todayIndex && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setFocusedDayIndex(todayIndex)}
              className="text-xs font-semibold text-emerald-700 bg-white border-emerald-200 hover:bg-emerald-50 h-7 px-2.5 rounded-lg cursor-pointer gap-1.5 shadow-2xs"
              title="Zum aktuellen Tag zurückkehren"
            >
              <Calendar className="w-3 h-3 text-emerald-700" />
              <span>Zurück zu Heute ({days[todayIndex]?.dayName || "Heute"})</span>
            </Button>
          )}

          <div className="flex items-center gap-1.5 text-2xs font-medium text-slate-600 px-2 py-1">
            <Lock className="w-3 h-3 text-slate-500" />
            <span className="hidden sm:inline">Schreibgeschützte Übersicht</span>
            <span className="sm:hidden">Leseansicht</span>
          </div>
        </div>
      </div>

      {/* Main Read-Only Horizontal Matrix Table */}
      <div
        ref={tableContainerRef}
        className="w-full overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-2xs scrollbar-thin"
      >
        <table className="w-full text-xs border-collapse lg:min-w-[820px] table-fixed">
          {/* Table Header */}
          <thead>
            <tr className="bg-slate-50/90 text-slate-900 divide-x divide-slate-200/80 border-b border-slate-200">
              <th
                style={{ width: "145px", minWidth: "135px", maxWidth: "155px" }}
                className="max-lg:!w-[120px] max-lg:!min-w-0 p-3 text-left bg-slate-100 text-slate-800 sticky left-0 z-20 border-r border-slate-200"
              >
                <div className="flex flex-col gap-0.5">
                  <span className="text-emerald-700 font-semibold text-2xs">Wochenmatrix</span>
                  <span className="text-slate-900 text-xs font-bold">Trainingstag</span>
                </div>
              </th>

              {days.map((day, idx) => {
                const isToday = idx === todayIndex;
                const isFocused = idx === focusedDayIndex;
                const isEnlarged = isFocused;
                const calcDate =
                  day.date ||
                  (planStartDate && week.weekNumber
                    ? getCalculatedDateForDay(planStartDate, week.weekNumber, day.dayName)
                    : "");

                let formattedDate = "";
                if (calcDate) {
                  const parts = calcDate.split("-");
                  if (parts.length === 3) {
                    formattedDate = `${parts[2]}.${parts[1]}.`;
                  }
                }

                return (
                  <th
                    key={day.id || idx}
                    ref={isFocused ? focusedColumnRef : undefined}
                    onClick={() => setFocusedDayIndex(idx)}
                    style={{
                      width: isEnlarged ? "380px" : "135px",
                      minWidth: isEnlarged ? "320px" : "120px",
                      maxWidth: isEnlarged ? "460px" : "155px"
                    }}
                    className={`p-2.5 sm:p-3 text-center transition-colors cursor-pointer select-none relative align-top ${
                      isEnlarged
                        ? "max-lg:!w-auto max-lg:!min-w-0 max-lg:!max-w-none bg-emerald-50/60 border-b-2 border-b-emerald-500"
                        : "max-lg:hidden bg-slate-50/60 hover:bg-slate-100/70"
                    }`}
                    title={isEnlarged ? `${day.dayName} (Groß dargestellt)` : `Klicken, um ${day.dayName} vergrößert darzustellen`}
                  >
                    {/* Subtle Top Accent Strip for Today */}
                    {isToday && (
                      <div className="absolute top-0 left-0 right-0 h-0.5 bg-emerald-500" />
                    )}

                    <div className="flex flex-col items-center gap-1.5">
                      {/* Status & Date row */}
                      <div className="flex items-center justify-between w-full gap-1">
                        {isToday ? (
                          <span className="inline-flex items-center gap-1 text-2xs font-semibold text-emerald-700 bg-white border border-emerald-200/80 px-1.5 py-0.5 rounded-lg">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>Heute</span>
                          </span>
                        ) : isEnlarged ? (
                          <span className="inline-flex items-center text-2xs font-semibold text-slate-700 bg-white border border-slate-200/80 px-1.5 py-0.5 rounded-lg">
                            Fokus
                          </span>
                        ) : (
                          <span className="text-2xs text-slate-500 font-medium tabular-nums">Tag {idx + 1}</span>
                        )}

                        <span className="text-2xs tabular-nums text-slate-600 font-medium">
                          {formattedDate || ""}
                        </span>
                      </div>

                      {/* Day Name Typography */}
                      <div className="w-full text-center">
                        <span
                          className={`${
                            isEnlarged ? "text-sm sm:text-base font-bold tracking-tight text-slate-900" : "text-xs sm:text-sm font-semibold text-slate-800"
                          } block`}
                        >
                          {day.dayName}
                        </span>
                      </div>

                      {/* Tagestyp Indicator */}
                      <div className="w-full flex items-center justify-center">
                        <span
                          className={`font-semibold rounded-lg border truncate block ${
                            isEnlarged ? "text-2xs px-2.5 py-0.5" : "text-2xs px-2 py-0.5"
                          } ${
                            day.type === "match"
                              ? "bg-amber-50 text-amber-800 border-amber-200/80"
                              : day.type === "rest"
                              ? "bg-slate-100 text-slate-600 border-slate-200/80"
                              : "bg-emerald-50 text-emerald-800 border-emerald-200/80"
                          }`}
                        >
                          {day.type === "match"
                            ? (isEnlarged ? "Matchday (Spieltag)" : "Matchday")
                            : day.type === "rest"
                            ? (isEnlarged ? "Ruhetag / Frei" : "Frei")
                            : (isEnlarged ? "Trainingseinheit" : "Training")}
                        </span>
                      </div>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-slate-200/80">
            {/* ROW 1: SCHWERPUNKTTAG / TAGESFUNKTION */}
            <tr className="divide-x divide-slate-200/80 hover:bg-slate-50/50 transition-colors">
              <td className="p-2.5 bg-slate-50 font-semibold text-slate-700 text-2xs sticky left-0 z-10 border-r border-slate-200">
                Schwerpunkttag
              </td>
              {days.map((day, idx) => {
                const isEnlarged = idx === focusedDayIndex;
                const value = day.dayFunction || day.focus || "";
                return (
                  <td
                    key={day.id || idx}
                    onClick={() => setFocusedDayIndex(idx)}
                    className={`${
                      isEnlarged
                        ? "p-3 bg-emerald-50/20 border-x border-emerald-200/80"
                        : "p-2 hover:bg-slate-50/70 max-lg:hidden"
                    } transition-colors cursor-pointer`}
                  >
                    {value ? (
                      <div
                        className={`rounded-lg ${
                          isEnlarged
                            ? "bg-white p-2.5 border border-slate-200/80 text-xs leading-snug flex items-center gap-1.5 text-slate-900 font-semibold"
                            : "text-2xs truncate font-medium text-slate-800"
                        }`}
                      >
                        {isEnlarged && <Target className="w-3.5 h-3.5 text-emerald-700 shrink-0" />}
                        <span className={isEnlarged ? "" : "truncate"}>{value}</span>
                      </div>
                    ) : (
                      <span className="text-slate-500 font-medium text-2xs">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 2: TRAININGSZIEL */}
            <tr className="divide-x divide-slate-200/80 hover:bg-slate-50/50 transition-colors">
              <td className="p-2.5 bg-slate-50 font-semibold text-slate-700 text-2xs sticky left-0 z-10 border-r border-slate-200">
                Trainingsziel
              </td>
              {days.map((day, idx) => {
                const isEnlarged = idx === focusedDayIndex;
                const goal = day.learningGoal || day.dailyGoal || day.focus || day.notes || "";
                return (
                  <td
                    key={day.id || idx}
                    onClick={() => setFocusedDayIndex(idx)}
                    className={`${
                      isEnlarged
                        ? "p-3 bg-emerald-50/20 border-x border-emerald-200/80"
                        : "p-2 hover:bg-slate-50/70 max-lg:hidden"
                    } transition-colors cursor-pointer align-top`}
                  >
                    {goal ? (
                      <div
                        className={`rounded-lg ${
                          isEnlarged
                            ? "bg-white p-3 border border-slate-200/80 space-y-1"
                            : "text-2xs text-slate-700 font-normal line-clamp-3 leading-snug"
                        }`}
                      >
                        {isEnlarged && (
                          <div className="flex items-center gap-1 text-2xs font-semibold text-emerald-700 mb-0.5">
                            <Target className="w-3 h-3 text-emerald-700" />
                            <span>Tagesziel & Leitlinie</span>
                          </div>
                        )}
                        <p className={isEnlarged ? "text-xs font-medium text-slate-800 leading-relaxed" : ""}>
                          {goal}
                        </p>
                      </div>
                    ) : (
                      <span className="text-slate-500 font-medium text-2xs">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 3: SPIELPHASE */}
            <tr className="divide-x divide-slate-200/80 hover:bg-slate-50/50 transition-colors">
              <td className="p-2.5 bg-slate-50 font-semibold text-slate-700 text-2xs sticky left-0 z-10 border-r border-slate-200">
                Spielphase
              </td>
              {days.map((day, idx) => {
                const isEnlarged = idx === focusedDayIndex;
                const phase = day.gamePhase || week.gamePhase || "";
                return (
                  <td
                    key={day.id || idx}
                    onClick={() => setFocusedDayIndex(idx)}
                    className={`${
                      isEnlarged
                        ? "p-3 bg-emerald-50/20 border-x border-emerald-200/80"
                        : "p-2 hover:bg-slate-50/70 max-lg:hidden"
                    } transition-colors cursor-pointer`}
                  >
                    {phase && day.type !== "rest" ? (
                      <span
                        className={`inline-block font-medium rounded-lg border truncate ${
                          isEnlarged
                            ? "bg-emerald-50/80 text-emerald-900 border-emerald-200/80 px-2.5 py-1 text-xs"
                            : "bg-emerald-50/60 text-emerald-800 border-emerald-200/70 px-1.5 py-0.5 text-2xs max-w-full"
                        }`}
                      >
                        {phase}
                      </span>
                    ) : (
                      <span className="text-slate-500 font-medium text-2xs">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 4: PRINZIP */}
            <tr className="divide-x divide-slate-200/80 hover:bg-slate-50/50 transition-colors">
              <td className="p-2.5 bg-slate-50 font-semibold text-slate-700 text-2xs sticky left-0 z-10 border-r border-slate-200">
                Prinzip
              </td>
              {days.map((day, idx) => {
                const isEnlarged = idx === focusedDayIndex;
                const principle = day.principle || week.principle || "";
                return (
                  <td
                    key={day.id || idx}
                    onClick={() => setFocusedDayIndex(idx)}
                    className={`${
                      isEnlarged
                        ? "p-3 bg-emerald-50/20 border-x border-emerald-200/80"
                        : "p-2 hover:bg-slate-50/70 max-lg:hidden"
                    } transition-colors cursor-pointer`}
                  >
                    {principle && day.type !== "rest" ? (
                      <div className="flex flex-wrap gap-1">
                        {principle.split(",").map((p, pIdx) => (
                          <span
                            key={pIdx}
                            className={`inline-block font-medium rounded-lg border leading-snug whitespace-normal break-words ${
                              isEnlarged
                                ? "bg-white text-slate-800 border-slate-200/90 px-2 py-0.5 text-xs"
                                : "bg-slate-50 text-slate-700 border-slate-200/80 px-1.5 py-0.5 text-2xs max-w-full"
                            }`}
                          >
                            {p.trim()}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-500 font-medium text-2xs">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 5: METHODISCHE HINWEISE */}
            <tr className="divide-x divide-slate-200/80 hover:bg-slate-50/50 transition-colors">
              <td className="p-2.5 bg-slate-50 font-semibold text-slate-700 text-2xs sticky left-0 z-10 border-r border-slate-200">
                Methodische Hinweise
              </td>
              {days.map((day, idx) => {
                const isEnlarged = idx === focusedDayIndex;
                const meth = day.methodology || week.methodology || "";
                return (
                  <td
                    key={day.id || idx}
                    onClick={() => setFocusedDayIndex(idx)}
                    className={`${
                      isEnlarged
                        ? "p-3 bg-emerald-50/20 border-x border-emerald-200/80"
                        : "p-2 hover:bg-slate-50/70 max-lg:hidden"
                    } transition-colors cursor-pointer align-top`}
                  >
                    {meth && day.type !== "rest" ? (
                      <div
                        className={`${
                          isEnlarged
                            ? "text-xs font-medium text-slate-800 bg-white p-2 rounded-lg border border-slate-200/80"
                            : "text-2xs font-normal text-slate-600 truncate"
                        }`}
                      >
                        {meth}
                      </div>
                    ) : (
                      <span className="text-slate-500 font-medium text-2xs">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 6: PHYSISCHE BELASTUNG */}
            <tr className="divide-x divide-slate-200/80 hover:bg-slate-50/50 transition-colors">
              <td className="p-2.5 bg-slate-50 font-semibold text-slate-700 text-2xs sticky left-0 z-10 border-r border-slate-200">
                Physische Belastung
              </td>
              {days.map((day, idx) => {
                const isEnlarged = idx === focusedDayIndex;
                return (
                  <td
                    key={day.id || idx}
                    onClick={() => setFocusedDayIndex(idx)}
                    className={`${
                      isEnlarged
                        ? "p-3 bg-emerald-50/20 border-x border-emerald-200/80 text-center"
                        : "p-2 hover:bg-slate-50/70 max-lg:hidden text-center"
                    } transition-colors cursor-pointer`}
                  >
                    {getIntensityBadge(day.intensity, isEnlarged)}
                  </td>
                );
              })}
            </tr>

            {/* ROW 7: KOGNITIVE BELASTUNG */}
            <tr className="divide-x divide-slate-200/80 hover:bg-slate-50/50 transition-colors">
              <td className="p-2.5 bg-slate-50 font-semibold text-slate-700 text-2xs sticky left-0 z-10 border-r border-slate-200">
                Kognitive Belastung
              </td>
              {days.map((day, idx) => {
                const isEnlarged = idx === focusedDayIndex;
                return (
                  <td
                    key={day.id || idx}
                    onClick={() => setFocusedDayIndex(idx)}
                    className={`${
                      isEnlarged
                        ? "p-3 bg-emerald-50/20 border-x border-emerald-200/80 text-center"
                        : "p-2 hover:bg-slate-50/70 max-lg:hidden text-center"
                    } transition-colors cursor-pointer`}
                  >
                    {getCognitiveBadge(day.cognitiveLoad, isEnlarged)}
                  </td>
                );
              })}
            </tr>

            {/* ROW 8: VIDEOANALYSE */}
            <tr className="divide-x divide-slate-200/80 hover:bg-slate-50/50 transition-colors">
              <td className="p-2.5 bg-slate-50 font-semibold text-slate-700 text-2xs sticky left-0 z-10 border-r border-slate-200">
                Videoanalyse
              </td>
              {days.map((day, idx) => {
                const isEnlarged = idx === focusedDayIndex;
                const vid = day.videoInput || "";
                return (
                  <td
                    key={day.id || idx}
                    onClick={() => setFocusedDayIndex(idx)}
                    className={`${
                      isEnlarged
                        ? "p-3 bg-emerald-50/20 border-x border-emerald-200/80"
                        : "p-2 hover:bg-slate-50/70 max-lg:hidden"
                    } transition-colors cursor-pointer`}
                  >
                    {vid && vid !== "-" && day.type !== "rest" ? (
                      <div
                        className={`flex items-center gap-1.5 ${
                          isEnlarged
                            ? "text-xs font-medium text-slate-800 bg-white p-2 rounded-lg border border-slate-200/80"
                            : "text-2xs font-normal text-slate-700 truncate"
                        }`}
                      >
                        <Video className="w-3 h-3 text-blue-600 shrink-0" />
                        <span className={isEnlarged ? "" : "truncate"}>{vid}</span>
                      </div>
                    ) : (
                      <span className="text-slate-500 font-medium text-2xs">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 9: TRAINERTEAM */}
            <tr className="divide-x divide-slate-200/80 hover:bg-slate-50/50 transition-colors">
              <td className="p-2.5 bg-slate-50 font-semibold text-slate-700 text-2xs sticky left-0 z-10 border-r border-slate-200">
                Trainerteam
              </td>
              {days.map((day, idx) => {
                const isEnlarged = idx === focusedDayIndex;
                const teamVal = day.coachTeam || "";
                return (
                  <td
                    key={day.id || idx}
                    onClick={() => setFocusedDayIndex(idx)}
                    className={`${
                      isEnlarged
                        ? "p-3 bg-emerald-50/20 border-x border-emerald-200/80"
                        : "p-2 hover:bg-slate-50/70 max-lg:hidden"
                    } transition-colors cursor-pointer`}
                  >
                    {teamVal && day.type !== "rest" ? (
                      <div
                        className={`flex items-center gap-1.5 ${
                          isEnlarged
                            ? "text-xs font-medium text-slate-800 bg-white p-2 rounded-lg border border-slate-200/80"
                            : "text-2xs font-normal text-slate-700 truncate"
                        }`}
                      >
                        <Users className="w-3 h-3 text-slate-600 shrink-0" />
                        <span className={isEnlarged ? "" : "truncate"}>{teamVal}</span>
                      </div>
                    ) : (
                      <span className="text-slate-500 font-medium text-2xs">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 10: ATHLETIK */}
            <tr className="divide-x divide-slate-200/80 hover:bg-slate-50/50 transition-colors">
              <td className="p-2.5 bg-slate-50 font-semibold text-slate-700 text-2xs sticky left-0 z-10 border-r border-slate-200">
                Athletik
              </td>
              {days.map((day, idx) => {
                const isEnlarged = idx === focusedDayIndex;
                const ath = day.athletics || day.specialistInput || "";
                return (
                  <td
                    key={day.id || idx}
                    onClick={() => setFocusedDayIndex(idx)}
                    className={`${
                      isEnlarged
                        ? "p-3 bg-emerald-50/20 border-x border-emerald-200/80"
                        : "p-2 hover:bg-slate-50/70 max-lg:hidden"
                    } transition-colors cursor-pointer`}
                  >
                    {ath && ath !== "-" && day.type !== "rest" ? (
                      <div
                        className={`flex items-center gap-1.5 ${
                          isEnlarged
                            ? "text-xs font-medium text-slate-800 bg-white p-2 rounded-lg border border-slate-200/80"
                            : "text-2xs font-normal text-slate-700 truncate"
                        }`}
                      >
                        <Dumbbell className="w-3 h-3 text-emerald-700 shrink-0" />
                        <span className={isEnlarged ? "" : "truncate"}>{ath}</span>
                      </div>
                    ) : (
                      <span className="text-slate-500 font-medium text-2xs">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 11: TORWART */}
            <tr className="divide-x divide-slate-200/80 hover:bg-slate-50/50 transition-colors">
              <td className="p-2.5 bg-slate-50 font-semibold text-slate-700 text-2xs sticky left-0 z-10 border-r border-slate-200">
                Torwart
              </td>
              {days.map((day, idx) => {
                const isEnlarged = idx === focusedDayIndex;
                const tw = day.goalkeeper || "";
                return (
                  <td
                    key={day.id || idx}
                    onClick={() => setFocusedDayIndex(idx)}
                    className={`${
                      isEnlarged
                        ? "p-3 bg-emerald-50/20 border-x border-emerald-200/80"
                        : "p-2 hover:bg-slate-50/70 max-lg:hidden"
                    } transition-colors cursor-pointer`}
                  >
                    {tw && tw !== "-" && day.type !== "rest" ? (
                      <div
                        className={`flex items-center gap-1.5 ${
                          isEnlarged
                            ? "text-xs font-medium text-slate-800 bg-white p-2 rounded-lg border border-slate-200/80"
                            : "text-2xs font-normal text-slate-700 truncate"
                        }`}
                      >
                        <Shield className="w-3 h-3 text-amber-600 shrink-0" />
                        <span className={isEnlarged ? "" : "truncate"}>{tw}</span>
                      </div>
                    ) : (
                      <span className="text-slate-500 font-medium text-2xs">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 12: ORGANISATION (DAUER & PLATZ) */}
            <tr className="divide-x divide-slate-200/80 bg-slate-50/40 hover:bg-slate-50/80 transition-colors">
              <td className="p-2.5 bg-slate-100 font-semibold text-slate-800 text-2xs sticky left-0 z-10 border-r border-slate-200">
                Organisation
              </td>
              {days.map((day, idx) => {
                const isEnlarged = idx === focusedDayIndex;
                const dur = day.durationMinutes || (day.type === "rest" ? 0 : 90);
                const players = day.playerCount;
                const pitch = day.pitch;

                return (
                  <td
                    key={day.id || idx}
                    onClick={() => setFocusedDayIndex(idx)}
                    className={`${
                      isEnlarged
                        ? "p-3 bg-emerald-50/20 border-x border-emerald-200/80 align-top"
                        : "p-2 hover:bg-slate-50/70 max-lg:hidden align-top"
                    } transition-colors cursor-pointer`}
                  >
                    {day.type === "rest" ? (
                      <span className="text-slate-500 font-medium text-2xs block text-center">–</span>
                    ) : isEnlarged ? (
                      <div className="grid grid-cols-3 gap-1.5">
                        <div className="bg-white p-1.5 rounded-lg border border-slate-200/80 text-center">
                          <span className="text-2xs font-medium text-slate-600 block">Spieler</span>
                          <span className="text-xs font-semibold text-slate-900 tabular-nums">{players || "–"}</span>
                        </div>
                        <div className="bg-white p-1.5 rounded-lg border border-slate-200/80 text-center">
                          <span className="text-2xs font-medium text-slate-600 block">Platz</span>
                          <span className="text-xs font-semibold text-slate-900 truncate block">{pitch || "–"}</span>
                        </div>
                        <div className="bg-white p-1.5 rounded-lg border border-slate-200/80 text-center">
                          <span className="text-2xs font-medium text-slate-600 block">Dauer</span>
                          <span className="text-xs font-semibold text-emerald-700 tabular-nums">{dur ? `${dur}m` : "90m"}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-0.5 text-2xs text-slate-600 font-medium text-center tabular-nums">
                        <span className="block text-emerald-700 font-semibold">{dur ? `${dur} Min.` : "90 Min."}</span>
                        {(players || pitch) && (
                          <span className="block text-slate-600 truncate">{[players, pitch].filter(Boolean).join(" · ")}</span>
                        )}
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 13: GEPLANTE TRAININGSEINHEITEN */}
            <tr className="divide-x divide-slate-200/80 bg-white hover:bg-slate-50/40 transition-colors">
              <td className="p-2.5 bg-slate-50 font-semibold text-slate-800 text-2xs sticky left-0 z-10 border-r border-slate-200">
                Geplante Einheit
              </td>
              {days.map((day, idx) => {
                const isEnlarged = idx === focusedDayIndex;
                const daySessions = getDaySessions(day);

                return (
                  <td
                    key={day.id || idx}
                    onClick={() => setFocusedDayIndex(idx)}
                    className={`${
                      isEnlarged
                        ? "p-3 bg-emerald-50/20 border-x border-emerald-200/80 align-top"
                        : "p-2 hover:bg-slate-50/70 max-lg:hidden align-top"
                    } transition-colors cursor-pointer`}
                  >
                    {daySessions.length > 0 ? (
                      <div className="space-y-1.5 w-full">
                        {daySessions.map((s) => (
                          <div
                            key={s.id}
                            className={`rounded-lg border transition-colors ${
                              isEnlarged
                                ? "bg-white border-emerald-200/90 p-2.5 space-y-1.5"
                                : "bg-emerald-50/50 border-emerald-200/80 p-1.5"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className={`font-semibold text-slate-900 truncate ${isEnlarged ? "text-xs" : "text-2xs"}`}>
                                {s.title || (s.team ? `${s.team} Training` : "Trainingseinheit")}
                              </span>
                              {(() => {
                                const dur = getSessionTotalDuration(s);
                                if (!dur) return null;
                                return (
                                  <span className="text-2xs tabular-nums font-semibold text-emerald-700 shrink-0">
                                    {dur}m
                                  </span>
                                );
                              })()}
                            </div>

                            {isEnlarged && (
                              <div className="flex items-center justify-between gap-1 pt-1">
                                <span className="text-2xs text-slate-600 font-medium tabular-nums">
                                  {s.exerciseIds ? `${s.exerciseIds.length} Übungen` : "Einheit erfasst"}
                                </span>
                                <div className="flex items-center gap-1">
                                  {onViewSession && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onViewSession(s);
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-2xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer transition-colors"
                                    >
                                      <Eye className="w-3 h-3" />
                                      <span>Ansehen</span>
                                    </button>
                                  )}
                                  {onEditSessionDirect && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        onEditSessionDirect(s.id);
                                      }}
                                      className="p-1.5 rounded-lg text-slate-600 hover:text-emerald-700 hover:bg-slate-100 cursor-pointer transition-colors"
                                      title="Bearbeiten"
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}

                            {!isEnlarged && onViewSession && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onViewSession(s);
                                }}
                                className="w-full text-2xs font-medium text-emerald-700 hover:underline text-left truncate flex items-center gap-1 pt-0.5 cursor-pointer"
                              >
                                <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                <span>Details</span>
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : day.type !== "rest" && onPlanSessionDirect ? (
                      <div className="pt-0.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onPlanSessionDirect({
                              title: `${day.dayName} – ${day.learningGoal || day.dailyGoal || day.focus || week.tacticalFocus || "Training"}`,
                              date:
                                day.date ||
                                (planStartDate && week.weekNumber
                                  ? getCalculatedDateForDay(planStartDate, week.weekNumber, day.dayName)
                                  : "") ||
                                "",
                              team: planTeam || "",
                              gamePhase: day.gamePhase || week.gamePhase || "",
                              learningGoal: day.learningGoal || day.dailyGoal || day.focus || "",
                              principle: day.principle || week.principle || "",
                              dayFunction: day.dayFunction || "",
                              methodology: day.methodology || week.methodology || "",
                              intensity: day.intensity || "Medium",
                              cognitiveLoad: day.cognitiveLoad || "Mittel",
                              videoInput: day.videoInput || "",
                              coachTeam: day.coachTeam || "",
                              athletics: day.athletics || day.specialistInput || "",
                              goalkeeper: day.goalkeeper || "",
                              playerCount: day.playerCount || "",
                              pitch: day.pitch || "",
                              durationMinutes: day.durationMinutes || 90,
                              notes: day.notes || "",
                              weeklyGoal: week.weeklyGoal?.goalDescription || week.learningGoal || week.tacticalFocus || "",
                              periodizationLink: {
                                planId: planId || "",
                                weekId: week.id,
                                dayId: day.id,
                                weekNumber: week.weekNumber,
                                calendarWeek: calculatedIsoKw ? String(calculatedIsoKw) : (week.calendarWeek ? String(week.calendarWeek) : undefined),
                                dayName: day.dayName,
                                weeklyGoal: week.weeklyGoal?.goalDescription || week.learningGoal || week.tacticalFocus || ""
                              }
                            });
                          }}
                          className={`w-full font-semibold rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1 ${
                            isEnlarged
                              ? "bg-emerald-700 hover:bg-emerald-800 text-white text-xs py-2 px-3"
                              : "bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200/80 text-2xs py-1 px-1.5"
                          }`}
                        >
                          <Plus className="w-3 h-3" />
                          <span>{isEnlarged ? "Trainingseinheit planen" : "Planen"}</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-slate-500 font-medium text-2xs block text-center">–</span>
                    )}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>

      {/* Footer Info Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-0.5 text-xs text-slate-600">
        <div className="flex items-center gap-1.5 flex-wrap">
          {todayIndex >= 0 ? (
            <>
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span className="font-medium">
                Aktueller Tag (<strong className="font-semibold text-slate-700">{days[todayIndex]?.dayName}</strong>) ist automatisch hervorgehoben
              </span>
            </>
          ) : (
            <span className="font-medium">Heute liegt nicht in dieser Woche</span>
          )}
          <span className="hidden lg:inline text-slate-500">
            · Klicke auf eine Spalte, um sie vergrößert darzustellen
          </span>
        </div>

        {onOpenInPeriodizationTab && (
          <button
            type="button"
            onClick={onOpenInPeriodizationTab}
            className="font-semibold text-emerald-700 hover:text-emerald-800 hover:underline flex items-center gap-1 cursor-pointer ml-auto"
          >
            <span>Tabelle im Periodisierungs-Tab bearbeiten</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
