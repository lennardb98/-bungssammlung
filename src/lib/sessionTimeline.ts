import type { Exercise, TrainingSession } from "../../types";
import { getExerciseCategory, parseFreetextExercise } from "./sessionUtils";
import { TRAINING_CONTENT, type ContentCategory } from "./trainingContent";

/** Zeitleiste einer Einheit: welche Übung wann dran ist. */
export interface TimelineUnit {
  /** Stelle in `session.exerciseIds` */
  index: number;
  title: string;
  category: ContentCategory;
  minutes: number;
  /** Minuten seit Beginn. `null`, wenn vorher eine Dauer fehlt */
  from: number | null;
}

export function buildTimeline(session: TrainingSession, exercises: Exercise[]): TimelineUnit[] {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  let from: number | null = 0;
  return (session.exerciseIds || []).flatMap((item, index) => {
    const ids = (Array.isArray(item) ? item : [item]).filter(Boolean);
    if (!ids.length) return [];
    const minutesOf = (id: string) => Number(session.exerciseDurations?.[id]) || 0;
    // Gruppen laufen gleichzeitig: Es zählt die längste, wie bei der Summe der Trainingszeit
    const id = ids.reduce((best, next) => (minutesOf(next) >= minutesOf(best) ? next : best));
    const minutes = minutesOf(id);
    const freetext = parseFreetextExercise(id);
    const unit: TimelineUnit = {
      index,
      title: Array.isArray(item) ? "Gruppen-Split" : byId.get(id)?.name || (freetext.isFreetext && freetext.title) || "Übung nicht verfügbar",
      category: getExerciseCategory(byId.get(id), session.exerciseCategories?.[id]),
      minutes,
      from,
    };
    from = from !== null && minutes > 0 ? from + minutes : null;
    return [unit];
  });
}

export interface TimelineGroup {
  category: ContentCategory;
  minutes: number;
  units: TimelineUnit[];
}

/** Gleiche Inhalte direkt nacheinander zu einem Abschnitt zusammenfassen. */
export function groupTimeline(units: TimelineUnit[]): TimelineGroup[] {
  const groups: TimelineGroup[] = [];
  units.forEach((unit) => {
    const last = groups[groups.length - 1];
    if (last?.category === unit.category) {
      last.units.push(unit);
      last.minutes += unit.minutes;
    } else {
      groups.push({ category: unit.category, minutes: unit.minutes, units: [unit] });
    }
  });
  return groups;
}

/** Uhrzeit wie „18:15“, oder leer ohne gültigen Beginn */
export function clockAt(from: number | null, startTime?: string): string {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(startTime || "");
  if (!match || from === null) return "";
  const total = (Number(match[1]) * 60 + Number(match[2]) + from) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Übung, die gerade läuft. Nur am Tag der Einheit, mit Beginn und lückenlosen Dauern davor. */
export function currentUnit(units: TimelineUnit[], date: string | undefined, startTime: string | undefined, now: Date): TimelineUnit | null {
  const day = /^(\d{4})-(\d{2})-(\d{2})/.exec(date || "");
  const start = clockAt(0, startTime);
  if (!day || !start) return null;
  const [hours, minutes] = start.split(":").map(Number);
  const begin = new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3]), hours, minutes);
  const passed = (now.getTime() - begin.getTime()) / 60000;
  return units.find((u) => u.from !== null && u.minutes > 0 && passed >= u.from && passed < u.from + u.minutes) || null;
}

/** Zeile über der Übung, z. B. „18:15 Uhr, Üben, 25 Min.“, ohne Beginn „Minute 15 bis 40, Üben“ */
export function timelineLabel(unit: TimelineUnit, startTime?: string): string {
  const { label } = TRAINING_CONTENT[unit.category];
  const clock = clockAt(unit.from, startTime);
  if (!clock && unit.from !== null && unit.minutes > 0) return `Minute ${unit.from} bis ${unit.from + unit.minutes}, ${label}`;
  return [clock && `${clock} Uhr`, label, unit.minutes > 0 && `${unit.minutes} Min.`].filter(Boolean).join(", ");
}
