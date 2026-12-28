import { HOME_CLUB_ID } from "./clubs";
import { WeeklyTrainingDay, TrainingSession } from "@/types";

export interface DateParts {
  year: number;
  month: number;
  day: number;
}

/**
 * Safely parse YYYY-MM-DD string into numeric year, month (1-based), day.
 * Avoids any JavaScript Date timezone parsing issues.
 */
export function parseDateParts(dateStr?: string | null): DateParts | null {
  if (!dateStr) return null;
  const parts = String(dateStr).trim().split("-");
  if (parts.length !== 3) return null;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  const day = parseInt(parts[2], 10);
  if (isNaN(year) || isNaN(month) || isNaN(day) || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  return { year, month, day };
}

/**
 * Formats a YYYY-MM-DD date string to German DD.MM.YYYY format without timezone shifts.
 */
export function formatDateGerman(dateStr?: string | null): string {
  if (!dateStr) return "-";
  const parsed = parseDateParts(dateStr);
  if (!parsed) return String(dateStr);
  const dd = String(parsed.day).padStart(2, "0");
  const mm = String(parsed.month).padStart(2, "0");
  return `${dd}.${mm}.${parsed.year}`;
}

/**
 * Returns today's ISO date string (YYYY-MM-DD) in local time.
 */
export function getTodayIsoDate(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * ISO-8601 week number calculation for a YYYY-MM-DD string.
 * Completely immune to local client timezones by using pure UTC date at 12:00:00.
 */
export function getISOWeekNumber(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const parsed = parseDateParts(dateStr);
  if (!parsed) return null;
  
  // Set target to Thursday of the current week at 12:00:00 UTC (ISO-8601: Thursday determines the year & week)
  const target = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12, 0, 0));
  if (isNaN(target.getTime())) return null;

  const dayNum = target.getUTCDay() || 7; // Monday = 1, ..., Sunday = 7
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);

  // First Thursday of the year is always in the week containing Jan 4th
  const firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4, 12, 0, 0));
  const firstDayNum = firstThursday.getUTCDay() || 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() + 4 - firstDayNum);

  // Exact difference in weeks between Thursdays (always an exact multiple of 7 days / 604,800,000 ms)
  const weekNo = 1 + Math.round((target.getTime() - firstThursday.getTime()) / 604800000);
  return weekNo;
}

export const GERMAN_WEEKDAYS: Record<string, number> = {
  "montag": 0, "mo": 0,
  "dienstag": 1, "di": 1,
  "mittwoch": 2, "mi": 2,
  "donnerstag": 3, "do": 3,
  "freitag": 4, "fr": 4,
  "samstag": 5, "sa": 5,
  "sonntag": 6, "so": 6
};

export const GERMAN_WEEKDAY_NAMES = [
  "Montag",
  "Dienstag",
  "Mittwoch",
  "Donnerstag",
  "Freitag",
  "Samstag",
  "Sonntag"
];

/**
 * Calculates the exact ISO date (YYYY-MM-DD) for a weekday in a given week of a periodization plan.
 * Uses pure UTC math at noon so timezones, DST changes, and browser settings have zero impact.
 */
export function getCalculatedDateForDay(
  planStartDate?: string | null,
  weekNumber: number = 1,
  dayName: string = "Montag"
): string {
  if (!planStartDate) return "";
  const parsed = parseDateParts(planStartDate);
  if (!parsed) return "";

  // Base date at UTC noon
  const baseDate = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12, 0, 0));
  if (isNaN(baseDate.getTime())) return "";

  // 0 = Sunday, 1 = Monday, ... 6 = Saturday in getUTCDay()
  const dayOfWeek = baseDate.getUTCDay();
  const daysToSubtract = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // days since Monday

  const startMonday = new Date(baseDate.getTime());
  startMonday.setUTCDate(startMonday.getUTCDate() - daysToSubtract);

  // Add (weekNumber - 1) * 7 days
  const targetDate = new Date(startMonday.getTime());
  targetDate.setUTCDate(targetDate.getUTCDate() + (Math.max(1, weekNumber) - 1) * 7);

  // Find weekday offset
  const normalizedDayName = (dayName || "").trim().toLowerCase();
  let offset = 0;
  for (const [key, val] of Object.entries(GERMAN_WEEKDAYS)) {
    if (normalizedDayName.startsWith(key)) {
      offset = val;
      break;
    }
  }

  targetDate.setUTCDate(targetDate.getUTCDate() + offset);

  const yyyy = targetDate.getUTCFullYear();
  const mm = String(targetDate.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(targetDate.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Returns today's ISO week number, formatted date, and ISO date string.
 */
export function getTodayISOWeek(): { kw: number; dateFormatted: string; todayIsoDate: string } {
  const todayIsoDate = getTodayIsoDate();
  const kw = getISOWeekNumber(todayIsoDate) || 1;
  const dateFormatted = formatDateGerman(todayIsoDate);
  return { kw, dateFormatted, todayIsoDate };
}

/**
 * Returns German weekday name for a YYYY-MM-DD date string.
 */
export function getGermanWeekdayName(dateStr?: string | null): string {
  if (!dateStr) return "";
  const parsed = parseDateParts(dateStr);
  if (!parsed) return "";
  const date = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12, 0, 0));
  if (isNaN(date.getTime())) return "";
  const dayIndex = date.getUTCDay(); // 0 is Sunday
  const mondayBasedIndex = dayIndex === 0 ? 6 : dayIndex - 1;
  return GERMAN_WEEKDAY_NAMES[mondayBasedIndex] || "";
}

/**
 * Calculate Matchday-Offset (e.g. MD-3, MD-2, MD, MD+1) for a day in a week with a match.
 */
export function getMatchDayOffset(
  day: WeeklyTrainingDay,
  allWeekDays: WeeklyTrainingDay[],
  planStartDate?: string,
  weekNumber?: number
): string | null {
  const matchDay = allWeekDays.find((d) => d.type === "match");
  if (!matchDay) return null;
  if (day.id === matchDay.id) return "MD";

  const dayDate = day.date || (planStartDate && weekNumber ? getCalculatedDateForDay(planStartDate, weekNumber, day.dayName) : null);
  const matchDate = matchDay.date || (planStartDate && weekNumber ? getCalculatedDateForDay(planStartDate, weekNumber, matchDay.dayName) : null);

  if (dayDate && matchDate) {
    const dParts = parseDateParts(dayDate);
    const mParts = parseDateParts(matchDate);
    if (dParts && mParts) {
      const dTime = Date.UTC(dParts.year, dParts.month - 1, dParts.day, 12, 0, 0);
      const mTime = Date.UTC(mParts.year, mParts.month - 1, mParts.day, 12, 0, 0);
      const diffDays = Math.round((dTime - mTime) / (1000 * 60 * 60 * 24));
      if (diffDays < 0) return `MD${diffDays}`;
      if (diffDays > 0) return `MD+${diffDays}`;
      return "MD";
    }
  }

  const dayIdx = GERMAN_WEEKDAY_NAMES.indexOf(day.dayName);
  const matchIdx = GERMAN_WEEKDAY_NAMES.indexOf(matchDay.dayName);
  if (dayIdx !== -1 && matchIdx !== -1) {
    const diff = dayIdx - matchIdx;
    if (diff < 0) return `MD${diff}`;
    if (diff > 0) return `MD+${diff}`;
    return "MD";
  }

  return null;
}

/**
 * Universal, rock-solid matching function to determine if a TrainingSession belongs
 * to a specific WeeklyTrainingDay in a periodization plan / week dramaturgy.
 */
export function isSessionMatchingDay(
  session: TrainingSession,
  day: WeeklyTrainingDay,
  week: { id: string; weekNumber: number; calendarWeek?: number | string },
  plan?: { id?: string; startDate?: string; team?: string }
): boolean {
  // 1. Team filter: if plan specifies a team (and not "all"), session team must match if filled
  const planTeamClean = (plan?.team || "").trim().toLowerCase();
  const sessTeamClean = (session.team || "").trim().toLowerCase();
  if (planTeamClean && planTeamClean !== "all" && sessTeamClean && sessTeamClean !== planTeamClean) {
    return false;
  }

  // Calculate effective day date
  const effectiveDayDate = day.date || (plan?.startDate && week.weekNumber ? getCalculatedDateForDay(plan.startDate, week.weekNumber, day.dayName) : "");

  // 2. Direct session link on the day – aber nur, wenn das Datum der Einheit nicht widerspricht
  //    (alte Daten haben Einheiten teils in mehreren Wochen verknüpft)
  const dateContradicts = !!(session.date && effectiveDayDate && session.date.trim() !== effectiveDayDate.trim());
  if (!dateContradicts && day.sessionIds && day.sessionIds.includes(session.id)) {
    return true;
  }
  if (!dateContradicts && (day as any).linkedSessionIds && (day as any).linkedSessionIds.includes(session.id)) {
    return true;
  }

  // 3. Periodization link on the session
  if (session.periodizationLink) {
    const link = session.periodizationLink;
    const isPlanMatch = !link.planId || !plan?.id || link.planId === plan.id;
    
    if (isPlanMatch) {
      // Direct dayId match
      if (link.dayId && link.dayId === day.id) {
        // If session has explicit date that conflicts with day's date, ensure they don't contradict
        if (!session.date || !effectiveDayDate || session.date.trim() === effectiveDayDate.trim()) {
          return true;
        }
      }
      // weekId + dayName match
      if (link.weekId && link.weekId === week.id && link.dayName && day.dayName) {
        if (link.dayName.trim().toLowerCase() === day.dayName.trim().toLowerCase()) {
          if (!session.date || !effectiveDayDate || session.date.trim() === effectiveDayDate.trim()) {
            return true;
          }
        }
      }
      // weekNumber + dayName match
      if (link.weekNumber && link.weekNumber === week.weekNumber && link.dayName && day.dayName) {
        if (link.dayName.trim().toLowerCase() === day.dayName.trim().toLowerCase()) {
          if (!session.date || !effectiveDayDate || session.date.trim() === effectiveDayDate.trim()) {
            return true;
          }
        }
      }
    }
  }

  // 4. Exact Date match
  if (session.date && effectiveDayDate && session.date.trim() === effectiveDayDate.trim()) {
    return true;
  }

  return false;
}

// --- Wochen-Daten: eine Woche = Montag bis Sonntag einer echten Kalenderwoche ---

const toIsoUtc = (d: Date) =>
  `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;

/** Datum + n Tage (YYYY-MM-DD). */
export function addDaysIso(dateStr: string, n: number): string {
  const p = parseDateParts(dateStr);
  if (!p) return "";
  return toIsoUtc(new Date(Date.UTC(p.year, p.month - 1, p.day + n, 12, 0, 0)));
}

/** Montag der Kalenderwoche, in der das Datum liegt. */
export function getMondayIso(dateStr?: string | null): string {
  const p = parseDateParts(dateStr);
  if (!p) return "";
  const d = new Date(Date.UTC(p.year, p.month - 1, p.day, 12, 0, 0));
  const dow = d.getUTCDay() || 7;
  return addDaysIso(toIsoUtc(d), -(dow - 1));
}

/** Wochentag-Index (0 = Montag … 6 = Sonntag) zu einem deutschen Tagesnamen, sonst -1. */
export function weekdayOffset(dayName?: string | null): number {
  const n = (dayName || "").trim().toLowerCase();
  if (!n) return -1;
  for (const [key, val] of Object.entries(GERMAN_WEEKDAYS)) {
    if (n.startsWith(key)) return val;
  }
  return -1;
}

/** Montag zu ISO-Kalenderwoche + ISO-Jahr. */
export function getMondayOfIsoWeek(kw: number, isoYear: number): string {
  const jan4 = new Date(Date.UTC(isoYear, 0, 4, 12, 0, 0));
  const dow = jan4.getUTCDay() || 7;
  const week1Monday = new Date(jan4.getTime() - (dow - 1) * 86400000);
  return toIsoUtc(new Date(week1Monday.getTime() + (kw - 1) * 7 * 86400000));
}

type WeekLike = { calendarWeek?: number | string; weekNumber?: number; trainingDays?: WeeklyTrainingDay[] };

/** Tages-Versatz in der Woche: nach Tagesname; bei doppelten Namen in einer 7-Tage-Woche nach Position. */
function dayOffsets(days: WeeklyTrainingDay[]): number[] {
  const byName = days.map((d) => weekdayOffset(d.dayName));
  const valid = byName.filter((o) => o >= 0);
  const unique = new Set(valid).size === valid.length;
  if (unique) return byName;
  return days.length === 7 ? days.map((_, i) => i) : byName;
}

/**
 * Montag (YYYY-MM-DD) einer Planwoche – die eine Wahrheit für alle Datumsangaben der Woche.
 * 1. Mehrheit der Tagesdaten (nur Tage, deren Datum zum Wochentag passt), bevorzugt passend zur gespeicherten KW
 * 2. gespeicherte KW (calendarWeek), Jahr passend zum Planstart
 * 3. Planstart + (Wochennummer - 1) Wochen
 */
export function getWeekMondayIso(
  week: WeekLike | null | undefined,
  planStartDate?: string | null,
  taken?: Set<string>
): string {
  if (!week) return "";
  const days = week.trainingDays || [];
  const offsets = dayOffsets(days);
  const votes = new Map<string, number>();
  days.forEach((d, i) => {
    if (!d.date || offsets[i] < 0) return;
    const monday = getMondayIso(d.date);
    if (!monday || addDaysIso(monday, offsets[i]) !== d.date) return; // Datum passt nicht zum Wochentag
    votes.set(monday, (votes.get(monday) || 0) + 1);
  });
  const storedKw = week.calendarWeek !== undefined && week.calendarWeek !== null && week.calendarWeek !== ""
    ? parseInt(String(week.calendarWeek), 10)
    : NaN;
  // `taken`: Montage, die im Plan schon einer anderen Woche gehören
  const ranked = Array.from(votes.entries())
    .filter(([m]) => !taken || !taken.has(m))
    .sort((a, b) => b[1] - a[1]);
  if (ranked.length) {
    // Gespeicherte KW bevorzugen, wenn mindestens halb so viele Tage zu ihr passen wie zur häufigsten Woche
    const matching = !isNaN(storedKw) ? ranked.find(([m]) => getISOWeekNumber(m) === storedKw) : undefined;
    if (matching && matching[1] * 2 >= ranked[0][1]) return matching[0];
    return ranked[0][0];
  }
  const startMonday = getMondayIso(planStartDate);
  if (!isNaN(storedKw) && storedKw >= 1 && storedKw <= 53) {
    // ISO-Jahr so wählen, dass die Woche am nächsten am erwarteten Termin liegt
    const p = parseDateParts(startMonday);
    const expected = startMonday && week.weekNumber ? addDaysIso(startMonday, (week.weekNumber - 1) * 7) : startMonday;
    const baseYear = p ? p.year : new Date().getFullYear();
    let best = "";
    let bestDiff = Infinity;
    for (const y of [baseYear - 1, baseYear, baseYear + 1]) {
      const m = getMondayOfIsoWeek(storedKw, y);
      const e = parseDateParts(expected || m);
      const mp = parseDateParts(m);
      if (!e || !mp) continue;
      const diff = Math.abs(Date.UTC(mp.year, mp.month - 1, mp.day) - Date.UTC(e.year, e.month - 1, e.day));
      if (diff < bestDiff) {
        bestDiff = diff;
        best = m;
      }
    }
    if (best) return best;
  }
  if (startMonday && week.weekNumber) return addDaysIso(startMonday, (Math.max(1, week.weekNumber) - 1) * 7);
  return "";
}

/**
 * Bringt die Daten einer Woche in Ordnung: jeder Tag bekommt das Datum seines Wochentags
 * in der Kalenderwoche der Planwoche, die KW und der Zeitraum werden passend gesetzt.
 */
export function normalizeWeekDates<W extends WeekLike & { dateRange?: string }>(
  week: W,
  planStartDate?: string | null,
  mondayOverride?: string
): W {
  const monday = mondayOverride || getWeekMondayIso(week, planStartDate);
  if (!monday) return week;
  const days = week.trainingDays || [];
  const offsets = dayOffsets(days);
  let changed = false;
  const fixedDays = days.map((d, i) => {
    const off = offsets[i];
    if (off < 0) return d;
    const date = addDaysIso(monday, off);
    const dayName = GERMAN_WEEKDAY_NAMES[off];
    if (d.date === date && d.dayName === dayName) return d;
    changed = true;
    return { ...d, date, dayName };
  });
  const kw = getISOWeekNumber(monday) || undefined;
  const range = `${formatDateGerman(monday)} - ${formatDateGerman(addDaysIso(monday, 6))}`;
  const kwChanged = kw !== undefined && String(week.calendarWeek ?? "") !== String(kw);
  const rangeChanged = !!week.dateRange && /\d{2}\.\d{2}\.\d{4}/.test(week.dateRange) && week.dateRange !== range;
  if (!changed && !kwChanged && !rangeChanged) return week;
  return {
    ...week,
    trainingDays: fixedDays,
    ...(kw !== undefined ? { calendarWeek: kw } : {}),
    ...(rangeChanged ? { dateRange: range } : {}),
  };
}

/** Alle Wochen eines Plans in Ordnung bringen (ändert nichts, wenn schon alles stimmt). */
export function normalizePlanDates<P extends { startDate?: string; weeks?: any[] }>(plan: P): P {
  if (!plan || !Array.isArray(plan.weeks)) return plan;
  // Erst jede Woche für sich, dann Doppelungen auflösen: Die Woche mit mehr passenden Tagen behält ihren Montag.
  const mondays = plan.weeks.map((w) => getWeekMondayIso(w, plan.startDate));
  const support = plan.weeks.map((w, i) =>
    (w.trainingDays || []).filter((d: WeeklyTrainingDay) => d.date && getMondayIso(d.date) === mondays[i]).length
  );
  const order = plan.weeks.map((_, i) => i).sort((a, b) => support[b] - support[a]);
  const taken = new Set<string>();
  for (const i of order) {
    if (mondays[i] && taken.has(mondays[i])) {
      const alt = getWeekMondayIso(plan.weeks[i], plan.startDate, taken);
      if (alt && !taken.has(alt)) mondays[i] = alt;
    }
    if (mondays[i]) taken.add(mondays[i]);
  }
  let changed = false;
  const weeks = plan.weeks.map((w, i) => {
    const n = normalizeWeekDates(w, plan.startDate, mondays[i]);
    if (n !== w) changed = true;
    return n;
  });
  return changed ? { ...plan, weeks } : plan;
}

/** Echte Kalenderwoche einer Planwoche (aus dem Montag der Woche). */
export function getEffectiveWeekKw(
  week: WeekLike | null | undefined,
  planStartDate?: string | null
): number {
  if (!week) return 1;
  const monday = getWeekMondayIso(week, planStartDate);
  return (monday && getISOWeekNumber(monday)) || week.weekNumber || 1;
}

/**
 * Generates a deterministic canonical document ID for a team's single periodization plan.
 * E.g. "U14" -> "plan-u14", "NLZ U17" -> "plan-nlz-u17"
 */
// Zwei Vereine können gleich benannte Mannschaften haben („U13“). Außer beim Stammverein steht der Verein deshalb mit im Namen.
let planClubSuffix = "";
export const setPlanClub = (clubId?: string | null) => {
  planClubSuffix = clubId && clubId !== HOME_CLUB_ID ? `--${clubId}` : "";
};

export function getCanonicalPlanIdForTeam(teamName?: string | null): string {
  const clean = (teamName || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-");
  return `plan-${clean || "standard"}${planClubSuffix}`;
}
