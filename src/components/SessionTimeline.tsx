import React, { useEffect, useState } from "react";
import { clockAt, currentUnit, groupTimeline, timelineLabel, type TimelineUnit } from "../lib/sessionTimeline";
import { TRAINING_CONTENT } from "../lib/trainingContent";

const entryId = (index: number) => `einheit-uebung-${index + 1}`;

/** Springt ohne Animation, damit am Platz niemand warten muss. */
function jumpTo(index: number) {
  const entry = document.getElementById(entryId(index));
  entry?.scrollIntoView({ block: "start", behavior: "instant" });
  entry?.focus({ preventScroll: true });
}

/** Welche Übung gerade läuft, jede halbe Minute neu bestimmt. */
export function useCurrentUnit(units: TimelineUnit[], date?: string, startTime?: string): TimelineUnit | null {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = setInterval(update, 30000);
    // Nach dem Entsperren des Handys sofort richtig
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return currentUnit(units, date, startTime, now);
}

interface BarProps {
  units: TimelineUnit[];
  startTime?: string;
  /** Übung, die gerade läuft */
  current?: TimelineUnit | null;
}

/** Die Einheit als Balken, so breit wie die Minuten. Bleibt beim Lesen oben stehen, ein Tipp springt zur Übung. */
export function SessionTimelineBar({ units, startTime, current }: BarProps) {
  if (units.length < 2) return null;
  const hasMinutes = units.some((u) => u.minutes > 0);
  // Übungen ohne Dauer bleiben schmal, aber antippbar
  const grow = (minutes: number, count: number) => (hasMinutes ? Math.max(minutes, 1) : count);

  return (
    <nav aria-label="Zeitleiste: zur Übung springen" className="sticky top-0 z-20 -mx-4 md:mx-0 bg-white border-y md:border md:rounded-xl border-slate-200/80 shadow-2xs px-4 py-2 print:hidden">
      <div className="flex gap-1 overflow-x-auto scrollbar-none">
        {groupTimeline(units).map((group) => {
          const { label, color, onColor } = TRAINING_CONTENT[group.category];
          const first = group.units[0];
          const clock = clockAt(first.from, startTime);
          const minutes = group.minutes > 0 ? `${group.minutes} Min.` : "";
          return (
            <div key={first.index} style={{ flexGrow: grow(group.minutes, group.units.length) }} className="basis-0 min-w-fit">
              <div className="flex gap-0.5">
                {group.units.map((unit) => (
                  <button
                    key={unit.index}
                    type="button"
                    onClick={() => jumpTo(unit.index)}
                    style={{ flexGrow: grow(unit.minutes, 1) }}
                    title={unit.title}
                    aria-label={`${current?.index === unit.index ? "Läuft gerade. " : ""}Übung ${unit.index + 1}: ${unit.title}, ${timelineLabel(unit, startTime)}`}
                    className={`basis-0 min-w-8 h-8 rounded-lg text-xs font-bold tabular-nums cursor-pointer focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-slate-900 ${current?.index === unit.index ? "ring-3 ring-inset ring-slate-900" : ""} ${color} ${onColor}`}
                  >
                    {unit.index + 1}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => jumpTo(first.index)} className="block w-full pt-1 pr-1 text-left whitespace-nowrap cursor-pointer hover:underline">
                <span className="block text-2xs font-semibold text-slate-900">{label}</span>
                <span className="block text-2xs text-slate-600 tabular-nums">
                  {clock || minutes}
                  {clock && minutes && <span className="hidden sm:inline">, {minutes}</span>}
                </span>
              </button>
            </div>
          );
        })}
      </div>
      {current && (
        <button type="button" onClick={() => jumpTo(current.index)} className="mt-1.5 flex min-h-10 w-full items-center gap-2 rounded-lg bg-slate-900 px-3 text-left text-sm font-semibold text-white cursor-pointer">
          <span className="min-w-0 flex-1 truncate">Jetzt: {current.title}</span>
          <span className="shrink-0 tabular-nums">bis {clockAt((current.from || 0) + current.minutes, startTime)}</span>
        </button>
      )}
    </nav>
  );
}

interface EntryProps {
  key?: React.Key;
  unit: TimelineUnit;
  startTime?: string;
  isCurrent?: boolean;
  children: React.ReactNode;
}

/** Eine Übung im Ablauf mit Uhrzeit und Farbstreifen. Im Druck bleibt nur die Übung selbst. */
export function SessionTimelineEntry({ unit, startTime, isCurrent, children }: EntryProps) {
  return (
    <div id={entryId(unit.index)} tabIndex={-1} className="flex gap-3 scroll-mt-36 focus:outline-none print:block">
      <span aria-hidden="true" className={`w-1.5 shrink-0 rounded-full print:hidden ${TRAINING_CONTENT[unit.category].color}`} />
      <div className="min-w-0 flex-1">
        <p className="mb-1.5 text-sm font-semibold text-slate-700 tabular-nums print:hidden">{isCurrent && <span className="mr-2 rounded-lg bg-slate-900 px-2 py-0.5 text-white">Jetzt</span>}{timelineLabel(unit, startTime)}</p>
        {children || <p className="text-sm text-slate-600">{unit.index + 1}. Übung nicht verfügbar</p>}
      </div>
    </div>
  );
}
