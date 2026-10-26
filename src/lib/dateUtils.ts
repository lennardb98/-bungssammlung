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

  // 2. Direct session link on the day
  if (day.sessionIds && day.sessionIds.includes(session.id)) {
    return true;
  }
  if ((day as any).linkedSessionIds && (day as any).linkedSessionIds.includes(session.id)) {
    return true;
  }

  // Calculate effective day date
  const effectiveDayDate = day.date || (plan?.startDate && week.weekNumber ? getCalculatedDateForDay(plan.startDate, week.weekNumber, day.dayName) : "");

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

/**
 * Returns the true effective ISO Calendar Week (KW) for a MesoWeek.
 * Checks ground truth in order of reliability:
 * 1. Actual date from training days (e.g. date: "2026-10-20" -> KW 43)
 * 2. Explicit calendarWeek field on the week (e.g. 43)
 * 3. Fallback: planStartDate + (weekNumber - 1) * 7 days
 */
export function getEffectiveWeekKw(
  week: { calendarWeek?: number | string; weekNumber?: number; trainingDays?: WeeklyTrainingDay[] } | null | undefined,
  planStartDate?: string | null
): number {
  if (!week) return 1;

  // 1. Direct date on training days (ground truth)
  const daysWithDate = (week.trainingDays || []).filter(d => Boolean(d.date));
  if (daysWithDate.length > 0) {
    const mondayDay = daysWithDate.find(d => d.dayName?.toLowerCase().startsWith("mo"));
    const firstDate = mondayDay?.date || daysWithDate[0].date;
    const kwFromDate = getISOWeekNumber(firstDate);
    if (kwFromDate) return kwFromDate;
  }

  // 2. Explicit calendarWeek property on week
  if (week.calendarWeek !== undefined && week.calendarWeek !== null && week.calendarWeek !== "") {
    const kwNum = typeof week.calendarWeek === "number" ? week.calendarWeek : parseInt(String(week.calendarWeek), 10);
    if (!isNaN(kwNum) && kwNum >= 1 && kwNum <= 53) {
      return kwNum;
    }
  }

  // 3. Fallback to planStartDate + weekNumber
  if (planStartDate && week.weekNumber) {
    const mondayDate = getCalculatedDateForDay(planStartDate, week.weekNumber, "Montag");
    const kwFromStart = getISOWeekNumber(mondayDate);
    if (kwFromStart) return kwFromStart;
  }

  return week.weekNumber || 1;
}

/**
 * Generates a deterministic canonical document ID for a team's single periodization plan.
 * E.g. "U14" -> "plan-u14", "NLZ U17" -> "plan-nlz-u17"
 */
export function getCanonicalPlanIdForTeam(teamName?: string | null): string {
  const clean = (teamName || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "-").replace(/-+/g, "-");
  return `plan-${clean || "standard"}`;
}
