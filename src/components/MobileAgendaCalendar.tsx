import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ChevronDown, Plus, Clock } from "lucide-react";
import { TrainingSession } from "@/types";
import { addDaysIso, getMondayIso, getTodayIsoDate, getISOWeekNumber } from "../lib/dateUtils";

/**
 * Handy-Kalender: Wochenstreifen oben, darunter die Termine der Woche nach Tagen.
 * Ein Tipp auf einen Tag wählt ihn aus (öffnet NICHT sofort ein Formular).
 */

type TeamColors = { dot: string; bg: string; border: string; text: string };

interface Props {
  sessions: TrainingSession[];
  getTeamColors: (team?: string) => TeamColors;
  onOpenSession: (s: TrainingSession) => void;
  onPlanForDate: (isoDate: string) => void;
  initialDate?: string;
  /** Meldet den gewählten Tag, damit „+“ ihn übernimmt */
  onSelectDay?: (isoDate: string) => void;
  key?: string;
}

const WD_SHORT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const WD_LONG = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

const dayNum = (iso: string) => Number(iso.slice(8, 10));
const monthIdx = (iso: string) => Number(iso.slice(5, 7)) - 1;
const shortDate = (iso: string) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
const weekdayIdx = (iso: string) => {
  const d = new Date(iso.slice(0, 10) + "T12:00:00Z").getUTCDay();
  return (d + 6) % 7;
};

export function sessionDurationMinutes(session: TrainingSession): number {
  const fromExercises = (session.exerciseIds || []).reduce((sum: number, item) => {
    if (Array.isArray(item)) {
      return sum + item.reduce((max, id) => Math.max(max, Number(session.exerciseDurations?.[id] || 0)), 0);
    }
    return sum + Number(session.exerciseDurations?.[item || ""] || 0);
  }, 0);
  if (fromExercises > 0) return fromExercises;
  return Number((session as any).durationMinutes || 0) || 0;
}

export function MobileAgendaCalendar({ sessions, getTeamColors, onOpenSession, onPlanForDate, initialDate, onSelectDay }: Props) {
  const today = getTodayIsoDate();
  const [selected, setSelected] = useState<string>(initialDate || today);
  useEffect(() => { onSelectDay?.(selected); }, [selected]);
  // Nach dem Speichern oder aus dem Monat heraus: direkt zu diesem Tag
  useEffect(() => {
    if (initialDate) dayRefs.current[initialDate]?.scrollIntoView({ block: "center" });
  }, []);
  const [showMonth, setShowMonth] = useState(false);
  const [monthAnchor, setMonthAnchor] = useState<string>(today.slice(0, 8) + "01");
  const touchX = useRef<number | null>(null);
  const dayRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const monday = getMondayIso(selected);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysIso(monday, i)), [monday]);

  const byDate = useMemo(() => {
    const m = new Map<string, TrainingSession[]>();
    sessions.forEach(s => {
      const d = (s.date || "").slice(0, 10);
      if (!d) return;
      if (!m.has(d)) m.set(d, []);
      m.get(d)!.push(s);
    });
    return m;
  }, [sessions]);

  const sortedDates = useMemo(() => Array.from(byDate.keys()).sort(), [byDate]);

  const goWeek = (delta: number) => setSelected(addDaysIso(monday, delta * 7));

  const selectDay = (iso: string) => {
    setSelected(iso);
    setTimeout(() => dayRefs.current[iso]?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  };

  const weekLabel = (() => {
    const sun = weekDays[6];
    const m1 = MONTHS[monthIdx(monday)];
    const m2 = MONTHS[monthIdx(sun)];
    const range = m1 === m2 ? `${dayNum(monday)}.–${dayNum(sun)}. ${m1}` : `${dayNum(monday)}. ${m1.slice(0, 3)} – ${dayNum(sun)}. ${m2.slice(0, 3)}`;
    return { kw: getISOWeekNumber(monday), range };
  })();

  // Tage gruppieren: Tage mit Einheiten (und der ausgewählte Tag) einzeln, leere Tage zusammengefasst
  const groups = useMemo(() => {
    const out: Array<{ kind: "day"; iso: string } | { kind: "empty"; from: string; to: string }> = [];
    let run: string[] = [];
    const flush = () => {
      if (run.length) out.push({ kind: "empty", from: run[0], to: run[run.length - 1] });
      run = [];
    };
    weekDays.forEach(iso => {
      if (byDate.has(iso) || iso === selected) {
        flush();
        out.push({ kind: "day", iso });
      } else run.push(iso);
    });
    flush();
    return out;
  }, [weekDays, byDate, selected]);

  const weekHasSessions = weekDays.some(d => byDate.has(d));
  const prevSessionDate = [...sortedDates].reverse().find(d => d < monday);
  const nextSessionDate = sortedDates.find(d => d > weekDays[6]);

  // Mini-Monat
  const monthCells = useMemo(() => {
    const first = monthAnchor;
    const start = getMondayIso(first);
    return Array.from({ length: 42 }, (_, i) => addDaysIso(start, i));
  }, [monthAnchor]);
  const shiftMonth = (delta: number) => {
    const y = Number(monthAnchor.slice(0, 4));
    const m = monthIdx(monthAnchor) + delta;
    const d = new Date(Date.UTC(y, m, 1, 12));
    setMonthAnchor(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`);
  };

  const dots = (iso: string) => {
    const list = byDate.get(iso) || [];
    return (
      <span className="flex items-center justify-center gap-0.5 h-1.5">
        {list.slice(0, 3).map(s => (
          <span key={s.id} className={`w-1.5 h-1.5 rounded-full ${getTeamColors(s.team).dot}`} />
        ))}
      </span>
    );
  };

  return (
    <div className="space-y-3 pb-20">
      {/* Wochenstreifen */}
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-3"
        onTouchStart={e => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={e => {
          if (touchX.current == null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(dx) > 50) goWeek(dx < 0 ? 1 : -1);
        }}
      >
        <div className="flex items-center justify-between gap-2 mb-2">
          <button type="button" aria-label="Vorherige Woche" onClick={() => goWeek(-1)} className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 active:bg-slate-100">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => { setMonthAnchor(selected.slice(0, 8) + "01"); setShowMonth(v => !v); }}
            className="flex-1 min-w-0 flex flex-col items-center leading-tight"
            aria-expanded={showMonth}
          >
            <span className="text-sm font-bold text-slate-900 flex items-center gap-1">
              {weekLabel.range}
              <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform ${showMonth ? "rotate-180" : ""}`} />
            </span>
            <span className="text-2xs font-semibold text-slate-600">KW {weekLabel.kw} · {monday.slice(0, 4)}</span>
          </button>
          <button type="button" aria-label="Nächste Woche" onClick={() => goWeek(1)} className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 active:bg-slate-100">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {showMonth ? (
          <div className="pt-1">
            <div className="flex items-center justify-between mb-1">
              <button type="button" aria-label="Vorheriger Monat" onClick={() => shiftMonth(-1)} className="p-2 text-slate-600"><ChevronLeft className="w-4 h-4" /></button>
              <span className="text-sm font-semibold text-slate-800">{MONTHS[monthIdx(monthAnchor)]} {monthAnchor.slice(0, 4)}</span>
              <button type="button" aria-label="Nächster Monat" onClick={() => shiftMonth(1)} className="p-2 text-slate-600"><ChevronRight className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-7 text-center text-2xs font-semibold text-slate-500 mb-1">
              {WD_SHORT.map(w => <span key={w}>{w}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-y-1">
              {monthCells.map(iso => {
                const inMonth = iso.slice(0, 7) === monthAnchor.slice(0, 7);
                const isSel = iso === selected;
                const isToday = iso === today;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => { setShowMonth(false); selectDay(iso); }}
                    className={`h-10 flex flex-col items-center justify-center gap-0.5 rounded-lg text-sm ${!inMonth ? "text-slate-300" : "text-slate-800"} ${isSel ? "bg-slate-900 text-white" : isToday ? "text-emerald-700 font-bold" : ""}`}
                  >
                    <span>{dayNum(iso)}</span>
                    {dots(iso)}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1">
            {weekDays.map((iso, i) => {
              const isSel = iso === selected;
              const isToday = iso === today;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => selectDay(iso)}
                  aria-label={`${WD_LONG[i]}, ${shortDate(iso)}`}
                  aria-pressed={isSel}
                  className={`flex flex-col items-center gap-1 py-1.5 rounded-xl transition-colors ${isSel ? "bg-slate-900 text-white" : "text-slate-700 active:bg-slate-100"}`}
                >
                  <span className={`text-2xs font-semibold ${isSel ? "text-slate-300" : "text-slate-600"}`}>{WD_SHORT[i]}</span>
                  <span className={`text-base font-bold leading-none w-8 h-8 flex items-center justify-center rounded-full ${isToday && !isSel ? "text-emerald-700 ring-2 ring-emerald-500" : ""}`}>
                    {dayNum(iso)}
                  </span>
                  {dots(iso)}
                </button>
              );
            })}
          </div>
        )}

        {(selected !== today) && (
          <div className="flex justify-center mt-2">
            <button type="button" onClick={() => selectDay(today)} className="text-xs font-semibold text-emerald-700 px-3 py-1 rounded-lg active:bg-emerald-50">
              Zu heute springen
            </button>
          </div>
        )}
      </div>

      {/* Terminliste der Woche */}
      <div className="space-y-2">
        {groups.map(g => {
          if (g.kind === "empty") {
            const same = g.from === g.to;
            const label = same
              ? `${WD_SHORT[weekdayIdx(g.from)]}, ${shortDate(g.from)}`
              : `${WD_SHORT[weekdayIdx(g.from)]}–${WD_SHORT[weekdayIdx(g.to)]}, ${shortDate(g.from)}–${shortDate(g.to)}`;
            return (
              <div key={g.from} className="px-3 py-2 text-xs text-slate-600 flex items-center justify-between">
                <span>{label} · keine Einheiten</span>
              </div>
            );
          }
          const iso = g.iso;
          const list = byDate.get(iso) || [];
          const isSel = iso === selected;
          return (
            <div
              key={iso}
              ref={el => { dayRefs.current[iso] = el; }}
              className={`bg-white rounded-xl border ${isSel ? "border-slate-400" : "border-slate-200"} overflow-hidden`}
            >
              <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border-b border-slate-100">
                <span className="text-sm font-bold text-slate-800">
                  {WD_LONG[weekdayIdx(iso)]}, {shortDate(iso)}
                  {iso === today && <span className="ml-2 text-2xs font-bold text-white bg-emerald-700 px-1.5 py-0.5 rounded-md align-middle">Heute</span>}
                </span>
                <button
                  type="button"
                  onClick={() => onPlanForDate(iso)}
                  aria-label={`Einheit am ${shortDate(iso)} planen`}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-emerald-700 active:bg-emerald-50"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              {list.length === 0 ? (
                <div className="p-3">
                  <button
                    type="button"
                    onClick={() => onPlanForDate(iso)}
                    className="w-full h-11 rounded-lg border border-dashed border-emerald-300 text-sm font-semibold text-emerald-700 flex items-center justify-center gap-1.5 active:bg-emerald-50"
                  >
                    <Plus className="w-4 h-4" /> Einheit für {WD_SHORT[weekdayIdx(iso)]}, {shortDate(iso)} planen
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {list.map(s => {
                    const tc = getTeamColors(s.team);
                    const sub = s.dayFunction || s.learningGoal || (s.team ? s.title : "") || "";
                    const mins = sessionDurationMinutes(s);
                    return (
                      <li key={s.id}>
                        <button type="button" onClick={() => onOpenSession(s)} className="w-full text-left px-3 py-3 flex items-center gap-3 active:bg-slate-50">
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${tc.dot}`} />
                          <span className="flex-1 min-w-0">
                            <span className="block text-sm font-semibold text-slate-900 truncate">{s.team || s.title || "Training"}</span>
                            {sub && <span className="block text-xs text-slate-600 truncate">{sub}</span>}
                          </span>
                          {mins > 0 && (
                            <span className="text-xs text-slate-600 flex items-center gap-1 shrink-0">
                              <Clock className="w-3 h-3" /> {mins} Min.
                            </span>
                          )}
                          <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}

        {!weekHasSessions && (prevSessionDate || nextSessionDate) && (
          <div className="flex flex-wrap gap-2 justify-center pt-1">
            {prevSessionDate && (
              <button type="button" onClick={() => selectDay(prevSessionDate)} className="text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg px-3 h-9 flex items-center gap-1">
                <ChevronLeft className="w-3.5 h-3.5" /> Letzte Einheit: {shortDate(prevSessionDate)}
              </button>
            )}
            {nextSessionDate && (
              <button type="button" onClick={() => selectDay(nextSessionDate)} className="text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg px-3 h-9 flex items-center gap-1">
                Nächste Einheit: {shortDate(nextSessionDate)} <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
