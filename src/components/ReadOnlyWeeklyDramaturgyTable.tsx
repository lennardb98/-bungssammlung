import React, { useState, useEffect, useRef, useMemo } from "react";
import { WeeklyTrainingDay, MesoWeek, TrainingSession } from "@/types";
import { getCalculatedDateForDay } from "./PeriodizationTab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Calendar,
  Clock,
  ExternalLink,
  Pencil,
  Plus,
  Eye,
  CheckCircle2,
  Sparkles,
  Layers,
  ChevronLeft,
  ChevronRight,
  Target,
  Activity,
  Flame,
  Shield,
  Video,
  Users,
  Dumbbell,
  ShieldAlert,
  MapPin,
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

const GERMAN_WEEKDAYS = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];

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
  const currentDayColumnRef = useRef<HTMLTableCellElement | null>(null);

  // Training days from week
  const days: WeeklyTrainingDay[] = useMemo(() => {
    if (week.trainingDays && week.trainingDays.length > 0) {
      return week.trainingDays;
    }
    return DEFAULT_DAYS;
  }, [week.trainingDays]);

  // Current real-world date
  const now = useMemo(() => new Date(), []);
  const todayWeekdayName = useMemo(() => GERMAN_WEEKDAYS[now.getDay()], [now]);
  const todayIsoDate = useMemo(() => {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }, [now]);

  // Determine index of today
  const todayIndex = useMemo(() => {
    if (days.length === 0) return 0;

    // 1. Check exact date match
    const byDate = days.findIndex((d) => {
      const calcDate = d.date || (planStartDate && week.weekNumber ? getCalculatedDateForDay(planStartDate, week.weekNumber, d.dayName) : "");
      return calcDate === todayIsoDate;
    });
    if (byDate !== -1) return byDate;

    // 2. Check weekday name match
    const byWeekday = days.findIndex((d) =>
      d.dayName.trim().toLowerCase().startsWith(todayWeekdayName.toLowerCase().slice(0, 3))
    );
    if (byWeekday !== -1) return byWeekday;

    return 0;
  }, [days, planStartDate, week.weekNumber, todayIsoDate, todayWeekdayName]);

  // Focused day state (initialized to today)
  const [focusedDayIndex, setFocusedDayIndex] = useState<number>(todayIndex);

  // Always reset/sync focus to today when week changes or on initial mount
  useEffect(() => {
    setFocusedDayIndex(todayIndex);
  }, [todayIndex, week.id]);

  // Auto-scroll to today column on mount or week switch
  useEffect(() => {
    const timer = setTimeout(() => {
      if (currentDayColumnRef.current && tableContainerRef.current) {
        const container = tableContainerRef.current;
        const col = currentDayColumnRef.current;
        const colLeft = col.offsetLeft;
        const colWidth = col.offsetWidth;
        const containerWidth = container.offsetWidth;
        // Center the current day column
        const scrollTo = colLeft - (containerWidth / 2) + (colWidth / 2);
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
    return allSessions.filter((s) => {
      // Direct session ID link
      if (day.sessionIds && day.sessionIds.includes(s.id)) return true;

      // Periodization link
      if (s.periodizationLink) {
        if (s.periodizationLink.dayId && s.periodizationLink.dayId === day.id) return true;
        if (
          s.periodizationLink.weekId === week.id &&
          s.periodizationLink.dayName &&
          s.periodizationLink.dayName.toLowerCase().trim() === day.dayName.toLowerCase().trim()
        ) {
          return true;
        }
      }

      // Date match
      const calculatedDayDate =
        day.date ||
        (planStartDate && week.weekNumber ? getCalculatedDateForDay(planStartDate, week.weekNumber, day.dayName) : "");
      if (s.date && calculatedDayDate && s.date === calculatedDayDate) {
        if (!planTeam || !s.team || s.team.toLowerCase().trim() === planTeam.toLowerCase().trim()) {
          return true;
        }
      }

      return false;
    });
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
          <span className={`inline-flex items-center gap-1 font-black rounded-md bg-red-100 text-red-800 border border-red-200 ${isLarge ? "px-2 py-1 text-xs" : "px-1.5 py-0.5 text-[10px]"}`}>
            <Flame className="w-3 h-3 text-red-600" />
            <span>Hoch (High)</span>
          </span>
        );
      case "Medium":
        return (
          <span className={`inline-flex items-center gap-1 font-black rounded-md bg-amber-100 text-amber-900 border border-amber-200 ${isLarge ? "px-2 py-1 text-xs" : "px-1.5 py-0.5 text-[10px]"}`}>
            <Activity className="w-3 h-3 text-amber-600" />
            <span>Mittel (Medium)</span>
          </span>
        );
      case "Low":
        return (
          <span className={`inline-flex items-center gap-1 font-black rounded-md bg-emerald-100 text-emerald-900 border border-emerald-200 ${isLarge ? "px-2 py-1 text-xs" : "px-1.5 py-0.5 text-[10px]"}`}>
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            <span>Gering (Low)</span>
          </span>
        );
      case "Recovery":
        return (
          <span className={`inline-flex items-center gap-1 font-black rounded-md bg-sky-100 text-sky-900 border border-sky-200 ${isLarge ? "px-2 py-1 text-xs" : "px-1.5 py-0.5 text-[10px]"}`}>
            <Sparkles className="w-3 h-3 text-sky-600" />
            <span>Regenerativ</span>
          </span>
        );
      default:
        return <span className="text-slate-400 font-semibold text-xs">–</span>;
    }
  };

  // Cognitive load badge
  const getCognitiveBadge = (load?: string, isLarge = false) => {
    if (!load || load === "-") return <span className="text-slate-400 font-semibold text-xs">–</span>;
    const l = load.toLowerCase();
    if (l.includes("hoch") || l.includes("high") || l.includes("sehr")) {
      return (
        <span className={`inline-flex items-center font-bold rounded bg-purple-100 text-purple-900 border border-purple-200 ${isLarge ? "px-2 py-0.5 text-xs" : "px-1 py-0.5 text-[10px]"}`}>
          🧠 {load}
        </span>
      );
    }
    if (l.includes("mittel") || l.includes("medium")) {
      return (
        <span className={`inline-flex items-center font-bold rounded bg-amber-50 text-amber-900 border border-amber-200 ${isLarge ? "px-2 py-0.5 text-xs" : "px-1 py-0.5 text-[10px]"}`}>
          🧠 {load}
        </span>
      );
    }
    return (
      <span className={`inline-flex items-center font-bold rounded bg-emerald-50 text-emerald-900 border border-emerald-200 ${isLarge ? "px-2 py-0.5 text-xs" : "px-1 py-0.5 text-[10px]"}`}>
        🧠 {load}
      </span>
    );
  };

  return (
    <div className="w-full space-y-3">
      {/* Top Bar: Quick day selector pills & "Heute" status */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-slate-50 p-2 sm:p-2.5 rounded-xl border border-slate-200">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-slate-700">
            <Eye className="w-4 h-4 text-emerald-600" />
            <span className="font-extrabold text-xs text-[#0b2240]">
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
                  className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                    isFocused
                      ? "bg-[#0b2240] text-white shadow-xs ring-2 ring-emerald-400"
                      : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
                  }`}
                  title={`${day.dayName} groß anzeigen`}
                >
                  <span>{day.dayName}</span>
                  {isToday && (
                    <span className="bg-emerald-400 text-slate-950 font-black text-[9px] px-1.5 py-0.2 rounded-full">
                      Heute
                    </span>
                  )}
                  {isFocused && !isToday && (
                    <span className="bg-white/20 text-white font-extrabold text-[9px] px-1 py-0.2 rounded">
                      Fokus
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {focusedDayIndex !== todayIndex && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setFocusedDayIndex(todayIndex)}
              className="text-xs font-bold text-emerald-800 bg-emerald-50 border-emerald-300 hover:bg-emerald-100 h-7 px-2.5 rounded-lg cursor-pointer gap-1 shadow-2xs"
              title="Zum aktuellen Tag zurückkehren"
            >
              <Sparkles className="w-3 h-3 text-emerald-600" />
              <span>Zurück zu Heute ({days[todayIndex]?.dayName || "Heute"})</span>
            </Button>
          )}

          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
            <Lock className="w-3 h-3 text-slate-400" />
            <span className="hidden sm:inline">Schreibgeschützte Übersicht</span>
            <span className="sm:hidden">Leseansicht</span>
          </div>
        </div>
      </div>

      {/* Main Read-Only Horizontal Matrix Table */}
      <div
        ref={tableContainerRef}
        className="w-full overflow-x-auto rounded-xl border-2 border-[#0b2240] bg-white shadow-xs scrollbar-thin"
      >
        <table className="w-full text-xs border-collapse min-w-[820px] table-fixed">
          {/* Table Header */}
          <thead>
            <tr className="bg-[#0b2240] text-white divide-x divide-white/20 border-b-2 border-[#0b2240]">
              <th
                style={{ width: "140px", minWidth: "130px", maxWidth: "150px" }}
                className="p-3 text-left font-black text-[11px] uppercase tracking-wider bg-[#06152b] text-white sticky left-0 z-20 shadow-sm"
              >
                <div className="flex flex-col gap-0.5">
                  <span className="text-emerald-400 font-extrabold text-[10px] tracking-widest">NLZ MATRIX</span>
                  <span className="text-white text-xs font-black">TRAININGSTAG</span>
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
                    ref={isToday ? currentDayColumnRef : undefined}
                    onClick={() => setFocusedDayIndex(idx)}
                    style={{
                      width: isEnlarged ? "380px" : "135px",
                      minWidth: isEnlarged ? "320px" : "120px",
                      maxWidth: isEnlarged ? "460px" : "155px"
                    }}
                    className={`p-2.5 sm:p-3 text-center transition-all cursor-pointer select-none relative ${
                      isEnlarged
                        ? "bg-[#061933] ring-2 ring-emerald-400 ring-inset shadow-lg"
                        : "bg-[#0b2240] hover:bg-[#12335c] opacity-95 hover:opacity-100"
                    }`}
                    title={isEnlarged ? `${day.dayName} (Groß dargestellt)` : `Klicken, um ${day.dayName} vergrößert darzustellen`}
                  >
                    {/* Top Accent Strip for Today */}
                    {isToday && (
                      <div className="absolute top-0 left-0 right-0 h-1 bg-emerald-400 shadow-xs" />
                    )}

                    <div className="flex flex-col items-center gap-1.5">
                      {/* Badges row */}
                      <div className="flex items-center justify-between w-full">
                        {isToday ? (
                          <Badge className="bg-emerald-400 text-slate-950 hover:bg-emerald-400 font-black text-[10px] px-2 py-0.5 shadow-sm border-0 flex items-center gap-1">
                            <Sparkles className="w-2.5 h-2.5" />
                            <span>HEUTE</span>
                          </Badge>
                        ) : isEnlarged ? (
                          <Badge className="bg-white/20 text-white font-extrabold text-[9px] px-1.5 py-0.2 border-0">
                            FOKUS
                          </Badge>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-bold">Tag {idx + 1}</span>
                        )}

                        <span className="text-[10px] font-mono text-emerald-300 font-extrabold">
                          {formattedDate || ""}
                        </span>
                      </div>

                      {/* Day Name Typography */}
                      <div className="w-full text-center">
                        <span
                          className={`${
                            isEnlarged ? "text-base sm:text-lg font-black tracking-tight" : "text-xs sm:text-sm font-extrabold"
                          } text-white uppercase block`}
                        >
                          {day.dayName}
                        </span>
                      </div>

                      {/* Tagestyp Badge */}
                      <div className="w-full flex items-center justify-center">
                        <span
                          className={`font-black rounded-lg border shadow-2xs truncate block ${
                            isEnlarged ? "text-xs px-2.5 py-1" : "text-[10px] px-1.5 py-0.5"
                          } ${
                            day.type === "match"
                              ? "bg-amber-400 text-slate-950 border-amber-300"
                              : day.type === "rest"
                              ? "bg-slate-700 text-sky-200 border-slate-600"
                              : "bg-emerald-600 text-white border-emerald-500"
                          }`}
                        >
                          {day.type === "match"
                            ? (isEnlarged ? "🏆 Matchday (Spieltag)" : "🏆 Matchday")
                            : day.type === "rest"
                            ? (isEnlarged ? "🧘 Ruhetag / Pause" : "🧘 Frei")
                            : (isEnlarged ? "⚽ Trainingseinheit" : "⚽ Training")}
                        </span>
                      </div>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-slate-200">
            {/* ROW 1: SCHWERPUNKTTAG / TAGESFUNKTION */}
            <tr className="divide-x divide-slate-200 hover:bg-slate-50/60 transition-colors">
              <td className="p-2.5 bg-slate-100 font-black text-slate-800 text-[10px] uppercase sticky left-0 z-10 shadow-sm border-r border-slate-300">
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
                        ? "p-3 bg-emerald-50/30 border-x-2 border-emerald-500/40"
                        : "p-2 hover:bg-slate-100/70"
                    } transition-all cursor-pointer`}
                  >
                    {value ? (
                      <div
                        className={`font-extrabold text-slate-900 rounded-lg ${
                          isEnlarged
                            ? "bg-white p-2 border border-emerald-200 text-xs shadow-2xs leading-snug flex items-center gap-1.5 text-emerald-950 font-black"
                            : "text-[11px] truncate font-bold text-slate-800"
                        }`}
                      >
                        {isEnlarged && <Target className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                        <span className={isEnlarged ? "" : "truncate"}>{value}</span>
                      </div>
                    ) : (
                      <span className="text-slate-400 font-medium text-[10px]">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 2: TRAININGSZIEL */}
            <tr className="divide-x divide-slate-200 hover:bg-slate-50/60 transition-colors">
              <td className="p-2.5 bg-slate-100 font-black text-slate-800 text-[10px] uppercase sticky left-0 z-10 shadow-sm border-r border-slate-300">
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
                        ? "p-3 bg-emerald-50/30 border-x-2 border-emerald-500/40"
                        : "p-2 hover:bg-slate-100/70"
                    } transition-all cursor-pointer align-top`}
                  >
                    {goal ? (
                      <div
                        className={`rounded-lg ${
                          isEnlarged
                            ? "bg-white p-3 border border-slate-200/90 shadow-2xs space-y-1"
                            : "text-[10px] text-slate-700 font-medium line-clamp-3 leading-tight"
                        }`}
                      >
                        {isEnlarged && (
                          <div className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-emerald-700 mb-0.5">
                            <Target className="w-3 h-3 text-emerald-600" />
                            <span>Tagesziel & Leitlinie</span>
                          </div>
                        )}
                        <p className={isEnlarged ? "text-xs font-bold text-slate-900 leading-relaxed" : ""}>
                          {goal}
                        </p>
                      </div>
                    ) : (
                      <span className="text-slate-400 font-medium text-[10px]">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 3: SPIELPHASE */}
            <tr className="divide-x divide-slate-200 bg-emerald-50/15 hover:bg-emerald-50/30 transition-colors">
              <td className="p-2.5 bg-emerald-50/90 font-black text-emerald-950 text-[10px] uppercase sticky left-0 z-10 shadow-sm border-r border-emerald-200">
                <div className="flex items-center gap-1">
                  <span>🔄</span>
                  <span>Spielphase</span>
                </div>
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
                        ? "p-3 bg-emerald-50/40 border-x-2 border-emerald-500/40"
                        : "p-2 hover:bg-slate-100/70"
                    } transition-all cursor-pointer`}
                  >
                    {phase && day.type !== "rest" ? (
                      <span
                        className={`inline-block font-black rounded-lg border truncate ${
                          isEnlarged
                            ? "bg-emerald-100 text-emerald-950 border-emerald-300 px-2.5 py-1 text-xs shadow-2xs"
                            : "bg-emerald-50 text-emerald-900 border-emerald-200 px-1.5 py-0.5 text-[10px] max-w-full"
                        }`}
                      >
                        {phase}
                      </span>
                    ) : (
                      <span className="text-slate-400 font-medium text-[10px]">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 4: PRINZIP */}
            <tr className="divide-x divide-slate-200 hover:bg-slate-50/60 transition-colors">
              <td className="p-2.5 bg-slate-100 font-black text-slate-800 text-[10px] uppercase sticky left-0 z-10 shadow-sm border-r border-slate-300">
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
                        ? "p-3 bg-emerald-50/30 border-x-2 border-emerald-500/40"
                        : "p-2 hover:bg-slate-100/70"
                    } transition-all cursor-pointer`}
                  >
                    {principle && day.type !== "rest" ? (
                      <div className="flex flex-wrap gap-1">
                        {principle.split(",").map((p, pIdx) => (
                          <span
                            key={pIdx}
                            className={`inline-block font-extrabold rounded-lg border leading-snug whitespace-normal break-words ${
                              isEnlarged
                                ? "bg-slate-100 text-slate-900 border-slate-300 px-2 py-0.5 text-xs shadow-2xs"
                                : "bg-slate-50 text-slate-700 border-slate-200 px-1.5 py-0.5 text-[10px] max-w-full"
                            }`}
                          >
                            📐 {p.trim()}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-400 font-medium text-[10px]">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 5: METHODISCHE HINWEISE */}
            <tr className="divide-x divide-slate-200 hover:bg-slate-50/60 transition-colors">
              <td className="p-2.5 bg-slate-100 font-black text-slate-800 text-[10px] uppercase sticky left-0 z-10 shadow-sm border-r border-slate-300">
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
                        ? "p-3 bg-emerald-50/30 border-x-2 border-emerald-500/40"
                        : "p-2 hover:bg-slate-100/70"
                    } transition-all cursor-pointer align-top`}
                  >
                    {meth && day.type !== "rest" ? (
                      <div
                        className={`${
                          isEnlarged
                            ? "text-xs font-semibold text-slate-800 bg-white p-2 rounded-lg border border-slate-200 shadow-2xs"
                            : "text-[10px] font-medium text-slate-600 truncate"
                        }`}
                      >
                        {meth}
                      </div>
                    ) : (
                      <span className="text-slate-400 font-medium text-[10px]">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 6: PHYSISCHE BELASTUNG */}
            <tr className="divide-x divide-slate-200 hover:bg-slate-50/60 transition-colors">
              <td className="p-2.5 bg-slate-100 font-black text-slate-800 text-[10px] uppercase sticky left-0 z-10 shadow-sm border-r border-slate-300">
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
                        ? "p-3 bg-emerald-50/30 border-x-2 border-emerald-500/40 text-center"
                        : "p-2 hover:bg-slate-100/70 text-center"
                    } transition-all cursor-pointer`}
                  >
                    {getIntensityBadge(day.intensity, isEnlarged)}
                  </td>
                );
              })}
            </tr>

            {/* ROW 7: KOGNITIVE BELASTUNG */}
            <tr className="divide-x divide-slate-200 hover:bg-slate-50/60 transition-colors">
              <td className="p-2.5 bg-slate-100 font-black text-slate-800 text-[10px] uppercase sticky left-0 z-10 shadow-sm border-r border-slate-300">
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
                        ? "p-3 bg-emerald-50/30 border-x-2 border-emerald-500/40 text-center"
                        : "p-2 hover:bg-slate-100/70 text-center"
                    } transition-all cursor-pointer`}
                  >
                    {getCognitiveBadge(day.cognitiveLoad, isEnlarged)}
                  </td>
                );
              })}
            </tr>

            {/* ROW 8: VIDEOANALYSE */}
            <tr className="divide-x divide-slate-200 hover:bg-slate-50/60 transition-colors">
              <td className="p-2.5 bg-slate-100 font-black text-slate-800 text-[10px] uppercase sticky left-0 z-10 shadow-sm border-r border-slate-300">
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
                        ? "p-3 bg-emerald-50/30 border-x-2 border-emerald-500/40"
                        : "p-2 hover:bg-slate-100/70"
                    } transition-all cursor-pointer`}
                  >
                    {vid && vid !== "-" && day.type !== "rest" ? (
                      <div
                        className={`flex items-center gap-1.5 ${
                          isEnlarged
                            ? "text-xs font-bold text-slate-900 bg-white p-2 rounded-lg border border-slate-200 shadow-2xs"
                            : "text-[10px] font-medium text-slate-700 truncate"
                        }`}
                      >
                        <Video className="w-3 h-3 text-blue-600 shrink-0" />
                        <span className={isEnlarged ? "" : "truncate"}>{vid}</span>
                      </div>
                    ) : (
                      <span className="text-slate-400 font-medium text-[10px]">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 9: TRAINERTEAM */}
            <tr className="divide-x divide-slate-200 hover:bg-slate-50/60 transition-colors">
              <td className="p-2.5 bg-slate-100 font-black text-slate-800 text-[10px] uppercase sticky left-0 z-10 shadow-sm border-r border-slate-300">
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
                        ? "p-3 bg-emerald-50/30 border-x-2 border-emerald-500/40"
                        : "p-2 hover:bg-slate-100/70"
                    } transition-all cursor-pointer`}
                  >
                    {teamVal && day.type !== "rest" ? (
                      <div
                        className={`flex items-center gap-1.5 ${
                          isEnlarged
                            ? "text-xs font-bold text-slate-900 bg-white p-2 rounded-lg border border-slate-200 shadow-2xs"
                            : "text-[10px] font-medium text-slate-700 truncate"
                        }`}
                      >
                        <Users className="w-3 h-3 text-slate-500 shrink-0" />
                        <span className={isEnlarged ? "" : "truncate"}>{teamVal}</span>
                      </div>
                    ) : (
                      <span className="text-slate-400 font-medium text-[10px]">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 10: ATHLETIK */}
            <tr className="divide-x divide-slate-200 hover:bg-slate-50/60 transition-colors">
              <td className="p-2.5 bg-slate-100 font-black text-slate-800 text-[10px] uppercase sticky left-0 z-10 shadow-sm border-r border-slate-300">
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
                        ? "p-3 bg-emerald-50/30 border-x-2 border-emerald-500/40"
                        : "p-2 hover:bg-slate-100/70"
                    } transition-all cursor-pointer`}
                  >
                    {ath && ath !== "-" && day.type !== "rest" ? (
                      <div
                        className={`flex items-center gap-1.5 ${
                          isEnlarged
                            ? "text-xs font-bold text-slate-900 bg-white p-2 rounded-lg border border-slate-200 shadow-2xs"
                            : "text-[10px] font-medium text-slate-700 truncate"
                        }`}
                      >
                        <Dumbbell className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span className={isEnlarged ? "" : "truncate"}>{ath}</span>
                      </div>
                    ) : (
                      <span className="text-slate-400 font-medium text-[10px]">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 11: TORWART */}
            <tr className="divide-x divide-slate-200 hover:bg-slate-50/60 transition-colors">
              <td className="p-2.5 bg-slate-100 font-black text-slate-800 text-[10px] uppercase sticky left-0 z-10 shadow-sm border-r border-slate-300">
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
                        ? "p-3 bg-emerald-50/30 border-x-2 border-emerald-500/40"
                        : "p-2 hover:bg-slate-100/70"
                    } transition-all cursor-pointer`}
                  >
                    {tw && tw !== "-" && day.type !== "rest" ? (
                      <div
                        className={`flex items-center gap-1.5 ${
                          isEnlarged
                            ? "text-xs font-bold text-slate-900 bg-white p-2 rounded-lg border border-slate-200 shadow-2xs"
                            : "text-[10px] font-medium text-slate-700 truncate"
                        }`}
                      >
                        <Shield className="w-3 h-3 text-amber-600 shrink-0" />
                        <span className={isEnlarged ? "" : "truncate"}>{tw}</span>
                      </div>
                    ) : (
                      <span className="text-slate-400 font-medium text-[10px]">–</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 12: SPIELER, PLATZ, TRAININGSDAUER */}
            <tr className="divide-x divide-slate-200 bg-slate-50/80 hover:bg-slate-100/80 transition-colors">
              <td className="p-2.5 bg-slate-200 font-black text-slate-900 text-[10px] uppercase sticky left-0 z-10 shadow-sm border-r border-slate-300">
                Organisation (Dauer & Platz)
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
                        ? "p-3 bg-emerald-50/30 border-x-2 border-emerald-500/40 align-top"
                        : "p-2 hover:bg-slate-100/70 align-top"
                    } transition-all cursor-pointer`}
                  >
                    {day.type === "rest" ? (
                      <span className="text-slate-400 font-medium text-[10px] block text-center">–</span>
                    ) : isEnlarged ? (
                      <div className="grid grid-cols-3 gap-1.5">
                        <div className="bg-white p-1.5 rounded border border-slate-200 text-center">
                          <span className="text-[9px] font-bold text-slate-400 block uppercase">Spieler</span>
                          <span className="text-xs font-black text-slate-900">{players || "–"}</span>
                        </div>
                        <div className="bg-white p-1.5 rounded border border-slate-200 text-center">
                          <span className="text-[9px] font-bold text-slate-400 block uppercase">Platz</span>
                          <span className="text-xs font-black text-slate-900 truncate block">{pitch || "–"}</span>
                        </div>
                        <div className="bg-white p-1.5 rounded border border-slate-200 text-center">
                          <span className="text-[9px] font-bold text-slate-400 block uppercase">Dauer</span>
                          <span className="text-xs font-black text-emerald-800">{dur ? `${dur}m` : "90m"}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-0.5 text-[9px] text-slate-700 font-bold text-center">
                        <span className="block text-emerald-800">{dur ? `${dur} Min.` : "90 Min."}</span>
                        {(players || pitch) && (
                          <span className="block text-slate-500 truncate">{[players, pitch].filter(Boolean).join(" • ")}</span>
                        )}
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* ROW 13: GEPLANTE TRAININGSEINHEITEN */}
            <tr className="divide-x divide-slate-200 bg-white hover:bg-slate-50/50 transition-colors">
              <td className="p-2.5 bg-slate-100 font-black text-slate-900 text-[10px] uppercase sticky left-0 z-10 shadow-sm border-r border-slate-300">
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
                        ? "p-3 bg-emerald-50/30 border-x-2 border-emerald-500/40 align-top"
                        : "p-2 hover:bg-slate-100/70 align-top"
                    } transition-all cursor-pointer`}
                  >
                    {daySessions.length > 0 ? (
                      <div className="space-y-1.5 w-full">
                        {daySessions.map((s) => (
                          <div
                            key={s.id}
                            className={`rounded-lg border transition-all ${
                              isEnlarged
                                ? "bg-white border-emerald-300 p-2.5 shadow-xs space-y-1.5"
                                : "bg-emerald-50 border-emerald-200 p-1.5"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className={`font-black text-slate-900 truncate ${isEnlarged ? "text-xs" : "text-[10px]"}`}>
                                {s.title || (s.team ? `${s.team} Training` : "Trainingseinheit")}
                              </span>
                              {(() => {
                                const dur = getSessionTotalDuration(s);
                                if (!dur) return null;
                                return (
                                  <span className="text-[9px] font-mono font-extrabold text-emerald-800 bg-emerald-100 px-1 py-0.2 rounded shrink-0">
                                    {dur}m
                                  </span>
                                );
                              })()}
                            </div>

                            {isEnlarged && (
                              <div className="flex items-center justify-between gap-1 pt-1">
                                <span className="text-[10px] text-slate-500 font-medium">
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
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs cursor-pointer"
                                    >
                                      <Eye className="w-2.5 h-2.5" />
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
                                      className="p-1 rounded text-slate-600 hover:text-emerald-700 hover:bg-slate-100 cursor-pointer"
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
                                className="w-full text-[9px] font-black text-emerald-700 hover:underline text-left truncate flex items-center gap-1 pt-0.5"
                              >
                                <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                                <span>Details ansehen</span>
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
                          className={`w-full font-extrabold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1 ${
                            isEnlarged
                              ? "bg-[#0b2240] hover:bg-slate-900 text-white text-xs py-2 px-3 shadow-xs"
                              : "bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200 text-[10px] py-1 px-1.5"
                          }`}
                        >
                          <Plus className="w-3 h-3" />
                          <span>{isEnlarged ? "Trainingseinheit planen" : "Planen"}</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-slate-400 font-medium text-[10px] block text-center">–</span>
                    )}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>

      {/* Footer Info Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1 text-xs text-slate-500">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="font-semibold">
            Aktueller Tag (<strong>{days[todayIndex]?.dayName || "Heute"}</strong>) ist automatisch vergrößert hervorgehoben.
          </span>
          <span className="hidden sm:inline text-slate-400">
            • Klicke auf andere Spalten, um deren Detailansicht zu vergrößern.
          </span>
        </div>

        {onOpenInPeriodizationTab && (
          <button
            type="button"
            onClick={onOpenInPeriodizationTab}
            className="font-bold text-emerald-700 hover:text-emerald-800 hover:underline flex items-center gap-1 cursor-pointer ml-auto"
          >
            <span>Tabelle im Periodisierungs-Tab bearbeiten</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
