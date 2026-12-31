import { pictureSrc } from "./exercisePictures";
import type { Exercise, PeriodizationPlan, TrainingSession } from "../../types";
import { addDaysIso, getMondayIso, getWeekMondayIso, weekdayOffset } from "./dateUtils";
import { isPdfDocument, parseFreetextExercise } from "./sessionUtils";
import type { ContentCategory } from "./trainingContent";

/** Hilfen für „Nächstes Training“ oben auf der Startseite. */

export const isSameTeam = (a?: string | null, b?: string | null) =>
  (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();

/** Früheste Einheit der Mannschaft ab heute. */
export function findNextSession(sessions: TrainingSession[], team: string, todayIso: string): TrainingSession | null {
  const upcoming = sessions
    .filter((s) => s.date && s.date >= todayIso && s.type !== "rest" && isSameTeam(s.team, team))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || 0) - (b.createdAt || 0));
  return upcoming[0] || null;
}

/** Ohne „Beginn“ gilt ein Training von heute ab dieser Uhrzeit als beendet. */
const ASSUMED_END = 20 * 60;

/** Ende der Einheit in Minuten seit Mitternacht */
function sessionEnd(s: TrainingSession): number {
  const start = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(s.startTime || "");
  if (!start) return ASSUMED_END;
  const planned = (s.exerciseIds || []).reduce<number>(
    (sum, item) => sum + Math.max(0, ...[item].flat().map((id) => Number(s.exerciseDurations?.[id]) || 0)),
    0
  );
  return Number(start[1]) * 60 + Number(start[2]) + (planned || Number(s.durationMinutes) || 90);
}

/** Letzte beendete Einheit der Mannschaft (für den Rückblick). `nowMinutes`: Minuten seit Mitternacht. */
export function findLastSession(sessions: TrainingSession[], team: string, todayIso: string, nowMinutes: number): TrainingSession | null {
  const past = sessions
    .filter((s) => s.date && (s.date < todayIso || (s.date === todayIso && sessionEnd(s) <= nowMinutes)) && s.type !== "rest" && s.type !== "match" && isSameTeam(s.team, team))
    .sort((a, b) => b.date.localeCompare(a.date));
  return past[0] || null;
}

export interface SessionPart {
  id: string;
  title: string;
  minutes: number;
  category?: ContentCategory;
  image?: string;
}

const CATEGORIES: ContentCategory[] = ["aufwaermen", "ueben", "spielen", "athletik"];

/** Übungen einer Einheit in Reihenfolge, mit Bild, Dauer und Kategorie. */
export function getSessionParts(session: TrainingSession, exercises: Exercise[]): SessionPart[] {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  // Fehlt eine Übung, ist sie gelöscht oder für dieses Konto nicht freigegeben. Ist die Liste leer, lädt sie meist noch.
  const missing = exercises.length > 0 ? "Übung nicht verfügbar" : "Übung";
  return (session.exerciseIds || []).flat().map((id) => {
    const freetext = parseFreetextExercise(id);
    const ex = byId.get(id) || byId.get(id.split("-split-")[0]);
    const own = session.exerciseSketches?.[id];
    const image = own && !isPdfDocument(own) ? own : pictureSrc(ex);
    const category = session.exerciseCategories?.[id] as ContentCategory | undefined;
    return {
      id,
      title: ex?.name || (freetext.isFreetext && freetext.title) || missing,
      minutes: Number(session.exerciseDurations?.[id]) || 0,
      ...(category && CATEGORIES.includes(category) ? { category } : {}),
      ...(image ? { image } : {}),
    };
  });
}

/** Zeichnung für das große Bild: die längste Übung mit Bild, sonst die erste mit Bild. */
export function pickHeroPart(parts: SessionPart[]): SessionPart | null {
  return parts.filter((p) => p.image).reduce<SessionPart | null>((best, p) => (!best || p.minutes > best.minutes ? p : best), null);
}

export interface StripDay {
  date: string;
  sessions: TrainingSession[];
  isMatch: boolean;
}

/** Montag bis Sonntag der Woche von `aroundIso` mit Einheiten und Spielen der Mannschaft. */
export function buildWeekStrip(
  aroundIso: string,
  team: string,
  sessions: TrainingSession[],
  plan: PeriodizationPlan | null
): StripDay[] {
  const monday = getMondayIso(aroundIso);
  const matchDates = new Set<string>();
  (plan?.weeks || []).forEach((w) => {
    if (getWeekMondayIso(w, plan?.startDate) !== monday) return;
    (w.trainingDays || []).forEach((d) => {
      if (d.type === "match") matchDates.add(d.date || addDaysIso(monday, weekdayOffset(d.dayName)));
    });
  });
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDaysIso(monday, i);
    const own = sessions.filter((s) => s.date === date && s.type !== "rest" && isSameTeam(s.team, team));
    return { date, sessions: own, isMatch: matchDates.has(date) || own.some((s) => s.type === "match") };
  });
}
