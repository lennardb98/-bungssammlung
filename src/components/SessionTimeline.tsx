import React from "react";
import { clockAt, groupTimeline, timelineLabel, type TimelineUnit } from "../lib/sessionTimeline";
import { TRAINING_CONTENT } from "../lib/trainingContent";

const entryId = (index: number) => `einheit-uebung-${index + 1}`;

/** Springt ohne Animation, damit am Platz niemand warten muss. */
function jumpTo(index: number) {
  const entry = document.getElementById(entryId(index));
  entry?.scrollIntoView({ block: "start", behavior: "instant" });
  entry?.focus({ preventScroll: true });
}

interface BarProps {
  units: TimelineUnit[];
  startTime?: string;
}

/** Die Einheit als Balken, so breit wie die Minuten. Bleibt beim Lesen oben stehen, ein Tipp springt zur Übung. */
export function SessionTimelineBar({ units, startTime }: BarProps) {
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
                    aria-label={`Übung ${unit.index + 1}: ${unit.title}, ${timelineLabel(unit, startTime)}`}
                    className={`basis-0 min-w-8 h-8 rounded-lg text-xs font-bold tabular-nums cursor-pointer focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-slate-900 ${color} ${onColor}`}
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
    </nav>
  );
}

interface EntryProps {
  key?: React.Key;
  unit: TimelineUnit;
  startTime?: string;
  children: React.ReactNode;
}

/** Eine Übung im Ablauf mit Uhrzeit und Farbstreifen. Im Druck bleibt nur die Übung selbst. */
export function SessionTimelineEntry({ unit, startTime, children }: EntryProps) {
  return (
    <div id={entryId(unit.index)} tabIndex={-1} className="flex gap-3 scroll-mt-24 focus:outline-none print:block">
      <span aria-hidden="true" className={`w-1.5 shrink-0 rounded-full print:hidden ${TRAINING_CONTENT[unit.category].color}`} />
      <div className="min-w-0 flex-1">
        <p className="mb-1.5 text-sm font-semibold text-slate-700 tabular-nums print:hidden">{timelineLabel(unit, startTime)}</p>
        {children || <p className="text-sm text-slate-600">{unit.index + 1}. Übung nicht verfügbar</p>}
      </div>
    </div>
  );
}
