import { TrainingSession, PeriodizationPlan, MesoWeek, WeeklyTrainingDay, MacroPhase } from "@/types";
import { parseDateParts, getISOWeekNumber, formatDateGerman, GERMAN_WEEKDAY_NAMES, getEffectiveWeekKw, getCanonicalPlanIdForTeam, getTodayIsoDate } from "./dateUtils";
import { savePeriodizationPlan, updateSession, deletePeriodizationPlan } from "@/lib/db";

export interface ReconstructedWeekData {
  calendarWeek: number;
  isoYear: number;
  mondayIso: string;
  sundayIso: string;
  dateRangeFormatted: string;
  weeklyGoal: string;
  principles: string[];
  tacticalFocus: string;
  technicalFocus: string;
  gamePhase?: string;
  sessions: TrainingSession[];
  trainingDays: WeeklyTrainingDay[];
}

/**
 * Calculates the Monday and Sunday ISO dates (YYYY-MM-DD) for a given date in ISO-8601 calendar week.
 */
export function getIsoWeekBoundaries(dateStr: string): {
  calendarWeek: number;
  isoYear: number;
  mondayIso: string;
  sundayIso: string;
  dateRangeFormatted: string;
  daysIso: string[];
} | null {
  const parsed = parseDateParts(dateStr);
  if (!parsed) return null;

  // Use UTC noon to prevent DST issues
  const d = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12, 0, 0));
  if (isNaN(d.getTime())) return null;

  // ISO day: 1 = Mon, ..., 7 = Sun
  const dayOfWeek = d.getUTCDay() || 7;
  const mondayUtc = new Date(d.getTime() - (dayOfWeek - 1) * 86400000);
  const sundayUtc = new Date(mondayUtc.getTime() + 6 * 86400000);

  // Thursday determines ISO year and week number
  const thursdayUtc = new Date(mondayUtc.getTime() + 3 * 86400000);
  const isoYear = thursdayUtc.getUTCFullYear();
  const calendarWeek = getISOWeekNumber(dateStr) || 1;

  const toIso = (dateObj: Date) => {
    const yyyy = dateObj.getUTCFullYear();
    const mm = String(dateObj.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(dateObj.getUTCDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

  const mondayIso = toIso(mondayUtc);
  const sundayIso = toIso(sundayUtc);
  const dateRangeFormatted = `${formatDateGerman(mondayIso)} - ${formatDateGerman(sundayIso)}`;

  const daysIso: string[] = [];
  for (let i = 0; i < 7; i++) {
    const dayObj = new Date(mondayUtc.getTime() + i * 86400000);
    daysIso.push(toIso(dayObj));
  }

  return {
    calendarWeek,
    isoYear,
    mondayIso,
    sundayIso,
    dateRangeFormatted,
    daysIso
  };
}

/**
 * Calculates the exact consecutive ISO calendar week boundaries for a newly added week in a plan.
 * Guarantees that the new week directly follows the chronologically last week in the plan
 * (e.g. after KW 43, it calculates Monday of KW 44, not a past or template week).
 */
export function calculateNextWeekBoundaries(plan: PeriodizationPlan): {
  calendarWeek: number;
  isoYear: number;
  mondayIso: string;
  sundayIso: string;
  dateRangeFormatted: string;
  daysIso: string[];
} {
  if (plan.weeks && plan.weeks.length > 0) {
    // Sort weeks chronologically to find the true last week
    const sorted = [...plan.weeks].sort((a, b) => {
      const lastDateA = a.trainingDays?.slice().reverse().find(d => Boolean(d.date))?.date;
      const lastDateB = b.trainingDays?.slice().reverse().find(d => Boolean(d.date))?.date;
      if (lastDateA && lastDateB) {
        return lastDateA.localeCompare(lastDateB);
      }
      return getEffectiveWeekKw(a, plan.startDate) - getEffectiveWeekKw(b, plan.startDate);
    });

    const lastWeek = sorted[sorted.length - 1];

    // Check if last week has training day dates
    const daysWithDate = (lastWeek.trainingDays || []).filter(d => Boolean(d.date));
    if (daysWithDate.length > 0) {
      const sundayDay = daysWithDate.find(d => d.dayName?.toLowerCase().startsWith("so"));
      const lastDateStr = sundayDay?.date || daysWithDate[daysWithDate.length - 1].date;
      if (lastDateStr) {
        const lastBoundaries = getIsoWeekBoundaries(lastDateStr);
        if (lastBoundaries) {
          const sunParts = parseDateParts(lastBoundaries.sundayIso);
          if (sunParts) {
            // Next Monday is 1 day after Sunday (using safe UTC noon)
            const sunUtc = new Date(Date.UTC(sunParts.year, sunParts.month - 1, sunParts.day, 12, 0, 0));
            const nextMonUtc = new Date(sunUtc.getTime() + 86400000);
            const toIso = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
            const nextMonIso = toIso(nextMonUtc);
            const nextBoundaries = getIsoWeekBoundaries(nextMonIso);
            if (nextBoundaries) {
              return nextBoundaries;
            }
          }
        }
      }
    }

    // If no explicit dates on last week, but effective KW is known:
    const lastKw = getEffectiveWeekKw(lastWeek, plan.startDate);
    const nextKw = lastKw >= 52 ? 1 : lastKw + 1;
    const year = 2026;
    const approxJan4 = new Date(Date.UTC(year, 0, 4, 12, 0, 0));
    const dayOffset = (approxJan4.getUTCDay() || 7) - 1;
    const firstMon = new Date(approxJan4.getTime() - dayOffset * 86400000);
    const targetMon = new Date(firstMon.getTime() + (nextKw - 1) * 7 * 86400000);
    const toIso = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
    const targetMonIso = toIso(targetMon);
    const boundaries = getIsoWeekBoundaries(targetMonIso);
    if (boundaries) return boundaries;
  }

  // Fallback: start from plan startDate or today
  const baseDate = plan.startDate || getTodayIsoDate();
  const b = getIsoWeekBoundaries(baseDate);
  if (b) return b;

  return {
    calendarWeek: 1,
    isoYear: 2026,
    mondayIso: "2026-01-05",
    sundayIso: "2026-01-11",
    dateRangeFormatted: "05.01.2026 - 11.01.2026",
    daysIso: ["2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08", "2026-01-09", "2026-01-10", "2026-01-11"]
  };
}

/**
 * Extracts and synthesizes a single primary weekly goal from all sessions belonging to the week.
 */
export function extractWeeklyGoalFromSessions(sessions: TrainingSession[]): {
  weeklyGoal: string;
  principles: string[];
  gamePhase?: string;
  tacticalFocus: string;
} {
  // Collect all explicit weekly goals
  const explicitGoals = sessions
    .map(s => (s.weeklyGoal || s.periodizationLink?.weeklyGoal || "").trim())
    .filter(Boolean);

  // Pick the most detailed goal, or default fallback
  let weeklyGoal = "";
  if (explicitGoals.length > 0) {
    // Sort by length to pick the most informative formulation
    const sorted = [...explicitGoals].sort((a, b) => b.length - a.length);
    weeklyGoal = sorted[0];
  }

  // Collect unique principles
  const principlesSet = new Set<string>();
  sessions.forEach(s => {
    if (s.principle && typeof s.principle === "string" && s.principle.trim()) {
      principlesSet.add(s.principle.trim());
    }
  });
  const principles = Array.from(principlesSet);

  // If still no weeklyGoal, formulate one from principles or learning goals
  if (!weeklyGoal) {
    const learningGoals = sessions
      .map(s => (s.learningGoal || s.title || "").trim())
      .filter(Boolean);
    if (principles.length > 0) {
      weeklyGoal = `Schwerpunkt: ${principles.slice(0, 2).join(" & ")}`;
    } else if (learningGoals.length > 0) {
      weeklyGoal = learningGoals[0];
    } else {
      weeklyGoal = "Trainings- und Entwicklungsschwerpunkt der Woche";
    }
  }

  // Find game phase if available
  const gamePhase = sessions.find(s => s.gamePhase?.trim())?.gamePhase?.trim() || "";

  // Tactical focus
  const tacticalFocus = principles[0] || sessions.find(s => s.learningGoal?.trim())?.learningGoal?.trim() || weeklyGoal;

  return {
    weeklyGoal,
    principles,
    gamePhase,
    tacticalFocus
  };
}

/**
 * Synthesizes the 7 WeeklyTrainingDay entries for Monday to Sunday based on sessions in the week.
 */
export function reconstructTrainingDaysForWeek(
  weekBoundaries: { daysIso: string[] },
  sessionsInWeek: TrainingSession[],
  defaultTemplate?: WeeklyTrainingDay[]
): WeeklyTrainingDay[] {
  const resultDays: WeeklyTrainingDay[] = [];

  for (let i = 0; i < 7; i++) {
    const dayIso = weekBoundaries.daysIso[i];
    const dayName = GERMAN_WEEKDAY_NAMES[i]; // Montag, Dienstag, ..., Sonntag

    // Check if one or more sessions took place on this day
    const matchingSessions = sessionsInWeek.filter(s => s.date === dayIso);

    // Fallback template day if available
    const templateDay = defaultTemplate?.find(td => td.dayName.toLowerCase().startsWith(dayName.toLowerCase().slice(0, 2)));

    if (matchingSessions.length > 0) {
      // Pick the primary session (e.g. highest intensity or first one)
      const primary = matchingSessions[0];
      const sessionIds = matchingSessions.map(s => s.id);

      // Determine type: check if it's a match/spiel
      const titleLower = `${primary.title || ""} ${primary.learningGoal || ""} ${primary.notes || ""}`.toLowerCase();
      const isMatch = titleLower.includes("spiel") || titleLower.includes("match") || titleLower.includes("testspiel") || titleLower.includes("punktspiel");

      // Combine notes from multiple sessions if needed
      const combinedNotes = matchingSessions
        .map(s => s.notes?.trim())
        .filter(Boolean)
        .join("\n---\n");

      resultDays.push({
        id: `day-${dayIso}-${i}`,
        dayName,
        date: dayIso,
        sessionIds,
        type: isMatch ? "match" : "training",
        dayFunction: primary.dayFunction || (isMatch ? "Matchday (Wettkampf)" : templateDay?.dayFunction || "Entwickeln (Schwerpunkt)"),
        focus: primary.learningGoal || primary.title || templateDay?.focus || "Schwerpunkttraining",
        learningGoal: primary.learningGoal || primary.title || templateDay?.learningGoal || "",
        dailyGoal: primary.learningGoal || "",
        gamePhase: primary.gamePhase || templateDay?.gamePhase || "",
        principle: primary.principle || templateDay?.principle || "",
        methodology: primary.methodology || templateDay?.methodology || "Spielform (Positionsspiel / Rondo)",
        intensity: (primary.intensity as any) || templateDay?.intensity || "Medium",
        cognitiveLoad: primary.cognitiveLoad || templateDay?.cognitiveLoad || "Mittel",
        videoInput: primary.videoInput || templateDay?.videoInput || "",
        coachTeam: primary.coachTeam || templateDay?.coachTeam || "",
        athletics: primary.athletics || primary.athleticNotes || templateDay?.athletics || "",
        goalkeeper: primary.goalkeeper || primary.goalkeeperNotes || templateDay?.goalkeeper || "",
        playerCount: primary.playerCount || templateDay?.playerCount || "",
        pitch: primary.pitch || templateDay?.pitch || "",
        durationMinutes: primary.durationMinutes ? Number(primary.durationMinutes) : (templateDay?.durationMinutes || 90),
        notes: combinedNotes || primary.notes || templateDay?.notes || ""
      });
    } else {
      // No session on this day
      // CRITICAL: If templateDay already has an explicit user-defined type or goals, PRESERVE IT!
      // Do NOT arbitrarily wipe user-planned days into rest/Trainingsfrei.
      const isWeekendRest = i === 0 || i === 6;
      const preservedType = templateDay?.type || (isWeekendRest ? "rest" : "training");
      const preservedDayFunction = templateDay?.dayFunction || (preservedType === "rest" ? "Regeneration / Ruhetag" : (preservedType === "match" ? "Matchday (Wettkampf)" : "Entwickeln (Schwerpunkt)"));
      const preservedFocus = templateDay?.focus || templateDay?.learningGoal || (preservedType === "rest" ? "Regeneration & Erholung" : "");

      resultDays.push({
        id: templateDay?.id || `day-${dayIso}-${i}`,
        dayName,
        date: dayIso,
        sessionIds: templateDay?.sessionIds || [],
        type: preservedType,
        dayFunction: preservedDayFunction,
        focus: preservedFocus,
        learningGoal: templateDay?.learningGoal || "",
        dailyGoal: templateDay?.dailyGoal || templateDay?.learningGoal || "",
        gamePhase: templateDay?.gamePhase || "",
        principle: templateDay?.principle || "",
        methodology: templateDay?.methodology || "",
        individualization: templateDay?.individualization || "",
        intensity: templateDay?.intensity || (preservedType === "rest" ? "Low" : "Medium"),
        cognitiveLoad: templateDay?.cognitiveLoad || (preservedType === "rest" ? "Niedrig" : "Mittel"),
        durationMinutes: templateDay?.durationMinutes !== undefined ? templateDay.durationMinutes : (preservedType === "rest" ? 0 : 90),
        notes: templateDay?.notes || "",
        athletics: templateDay?.athletics || "",
        goalkeeper: templateDay?.goalkeeper || "",
        videoInput: templateDay?.videoInput || "",
        coachTeam: templateDay?.coachTeam || "",
        pitch: templateDay?.pitch || "",
        playerCount: templateDay?.playerCount || ""
      });
    }
  }

  return resultDays;
}

/**
 * Group all sessions by normalized team and ISO calendar week.
 */
export function groupSessionsByTeamAndWeek(sessions: TrainingSession[]): Map<string, Map<string, ReconstructedWeekData>> {
  const teamMap = new Map<string, Map<string, ReconstructedWeekData>>();

  sessions.forEach(session => {
    if (!session.date) return;
    const teamClean = (session.team || "Standard-Team").trim();
    if (!teamClean) return;

    const boundaries = getIsoWeekBoundaries(session.date);
    if (!boundaries) return;

    const weekKey = `${boundaries.isoYear}-W${String(boundaries.calendarWeek).padStart(2, "0")}`;

    if (!teamMap.has(teamClean)) {
      teamMap.set(teamClean, new Map());
    }
    const weeksMap = teamMap.get(teamClean)!;

    if (!weeksMap.has(weekKey)) {
      weeksMap.set(weekKey, {
        calendarWeek: boundaries.calendarWeek,
        isoYear: boundaries.isoYear,
        mondayIso: boundaries.mondayIso,
        sundayIso: boundaries.sundayIso,
        dateRangeFormatted: boundaries.dateRangeFormatted,
        weeklyGoal: "",
        principles: [],
        tacticalFocus: "",
        technicalFocus: "",
        sessions: [],
        trainingDays: []
      });
    }

    weeksMap.get(weekKey)!.sessions.push(session);
  });

  // Now process each week to extract goal and days
  teamMap.forEach((weeksMap) => {
    weeksMap.forEach((weekData) => {
      const { weeklyGoal, principles, gamePhase, tacticalFocus } = extractWeeklyGoalFromSessions(weekData.sessions);
      weekData.weeklyGoal = weeklyGoal;
      weekData.principles = principles;
      weekData.gamePhase = gamePhase;
      weekData.tacticalFocus = tacticalFocus;

      const boundaries = getIsoWeekBoundaries(weekData.mondayIso);
      if (boundaries) {
        weekData.trainingDays = reconstructTrainingDaysForWeek(boundaries, weekData.sessions);
      }
    });
  });

  return teamMap;
}

/**
 * Merges reconstructed weeks into an existing or new PeriodizationPlan for a team.
 * Returns the updated PeriodizationPlan and whether any meaningful changes were made.
 */
export function mergeReconstructedWeeksIntoPlan(
  teamName: string,
  reconstructedWeeks: ReconstructedWeekData[],
  existingPlan?: PeriodizationPlan | null
): { plan: PeriodizationPlan; changed: boolean } {
  // Sort reconstructed weeks chronologically
  const sortedReconstructed = [...reconstructedWeeks].sort((a, b) => {
    return a.mondayIso.localeCompare(b.mondayIso);
  });

  if (sortedReconstructed.length === 0) {
    if (existingPlan) return { plan: existingPlan, changed: false };
    throw new Error(`Keine rekonstruierbaren Einheiten für Team ${teamName} gefunden.`);
  }

  const defaultPhase: MacroPhase = {
    id: "phase-restored-1",
    name: "Saisonverlauf & Entwicklung",
    tacticalTheme: "Ganzheitliche Spielphilosophie & Prinzipienentwicklung",
    startWeek: 1,
    endWeek: Math.max(sortedReconstructed.length, 12),
    goals: "Kontinuierliche Entwicklung der Spielkompetenzen und Leitprinzipien anhand der wöchentlichen NLZ-Trainingsziele.",
    color: "bg-blue-50 text-blue-700 border-blue-200"
  };

  const earliestDate = sortedReconstructed[0].mondayIso;
  const latestDate = sortedReconstructed[sortedReconstructed.length - 1].sundayIso;

  if (!existingPlan) {
    // Create new plan
    const mesoWeeks: MesoWeek[] = sortedReconstructed.map((rw, index) => {
      const weekNumber = index + 1;
      return {
        id: `week-${rw.isoYear}-KW${rw.calendarWeek}-${teamName.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
        weekNumber,
        phaseId: defaultPhase.id,
        calendarWeek: rw.calendarWeek,
        dateRange: rw.dateRangeFormatted,
        learningGoal: rw.weeklyGoal,
        tacticalFocus: rw.tacticalFocus,
        technicalFocus: rw.principles.slice(0, 3).join(", ") || "Technik- & Handlungsschnelligkeit",
        gamePhase: rw.gamePhase || "",
        principle: rw.principles.join(", "),
        physicalLoad: "Medium",
        notes: `Automatisch wiederhergestellt aus ${rw.sessions.length} Trainingseinheit(en).`,
        exerciseIds: [],
        sessionIds: rw.sessions.map(s => s.id),
        weeklyGoalDetails: {
          goalDescription: rw.weeklyGoal,
          gamePhase: rw.gamePhase,
          principles: rw.principles
        },
        trainingDays: rw.trainingDays
      };
    });

    const newPlan: PeriodizationPlan = {
      id: getCanonicalPlanIdForTeam(teamName),
      title: `Saisonperiodisierung – ${teamName}`,
      team: teamName,
      startDate: earliestDate,
      endDate: latestDate,
      description: `Vollständiger Periodisierungsplan für ${teamName}, automatisch wiederhergestellt aus den erfassten Trainingseinheiten inkl. Wochendramaturgie-Tabelle und Wochenzielen.`,
      phases: [
        {
          ...defaultPhase,
          endWeek: mesoWeeks.length
        }
      ],
      weeks: mesoWeeks,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    return { plan: newPlan, changed: true };
  }

  // Plan already exists -> intelligently merge weeks without destroying custom manual phases or existing data
  let changed = false;
  const currentWeeks = [...(existingPlan.weeks || [])];
  const mergedWeeks: MesoWeek[] = [];
  const usedExistingWeekIds = new Set<string>();

  // Merge each reconstructed week
  sortedReconstructed.forEach((rw) => {
    // Find matching existing week with intelligent fallback:
    // 1. By calendarWeek number
    // 2. OR by sessionIds in week or days
    // 3. OR by date overlap in trainingDays
    // 4. OR if there's only 1 existing week and only 1 reconstructed week
    const existingWeek = currentWeeks.find(w => {
      if (usedExistingWeekIds.has(w.id)) return false;
      const kwNum = typeof w.calendarWeek === "number" ? w.calendarWeek : parseInt(String(w.calendarWeek), 10);
      if (!isNaN(kwNum) && kwNum === rw.calendarWeek) return true;

      // Check session link match
      const rwSessionIds = new Set(rw.sessions.map(s => s.id));
      if (w.sessionIds && w.sessionIds.some(id => rwSessionIds.has(id))) return true;
      if (w.trainingDays && w.trainingDays.some(d => d.sessionIds && d.sessionIds.some(id => rwSessionIds.has(id)))) return true;

      // Check dates on days
      if (w.trainingDays && w.trainingDays.some(d => d.date && d.date >= rw.mondayIso && d.date <= rw.sundayIso)) return true;

      // If existingPlan has only 1 week and it was a placeholder/template week with no other sessions
      if (currentWeeks.length === 1 && sortedReconstructed.length === 1) return true;

      return false;
    });

    if (!existingWeek) {
      // Add missing week entirely
      changed = true;
      mergedWeeks.push({
        id: `week-${rw.isoYear}-KW${rw.calendarWeek}-${teamName.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
        weekNumber: mergedWeeks.length + 1,
        phaseId: existingPlan.phases?.[0]?.id || defaultPhase.id,
        calendarWeek: rw.calendarWeek,
        dateRange: rw.dateRangeFormatted,
        learningGoal: rw.weeklyGoal,
        tacticalFocus: rw.tacticalFocus,
        technicalFocus: rw.principles.slice(0, 3).join(", ") || "Technik- & Handlungsschnelligkeit",
        gamePhase: rw.gamePhase || "",
        principle: rw.principles.join(", "),
        physicalLoad: "Medium",
        notes: `Automatisch wiederhergestellt aus ${rw.sessions.length} Trainingseinheit(en).`,
        exerciseIds: [],
        sessionIds: rw.sessions.map(s => s.id),
        weeklyGoalDetails: {
          goalDescription: rw.weeklyGoal,
          gamePhase: rw.gamePhase,
          principles: rw.principles
        },
        trainingDays: rw.trainingDays
      });
    } else {
      usedExistingWeekIds.add(existingWeek.id);
      let weekChanged = false;

      // CRITICAL: Ensure calendarWeek matches rw.calendarWeek (e.g. 43 instead of 36)
      if (Number(existingWeek.calendarWeek) !== rw.calendarWeek) {
        weekChanged = true;
      }

      // Check dateRange
      if (existingWeek.dateRange !== rw.dateRangeFormatted) {
        weekChanged = true;
      }

      const currentGoal = existingWeek.weeklyGoalDetails?.goalDescription || existingWeek.learningGoal;
      let updatedGoalDetails = existingWeek.weeklyGoalDetails;

      if (!currentGoal || currentGoal.startsWith("KW ") || currentGoal.startsWith("Woche ") || !currentGoal.trim()) {
        if (rw.weeklyGoal) {
          updatedGoalDetails = {
            ...(existingWeek.weeklyGoalDetails || {}),
            goalDescription: rw.weeklyGoal,
            principles: Array.from(new Set([...(existingWeek.weeklyGoalDetails?.principles || []), ...rw.principles]))
          };
          weekChanged = true;
        }
      }

      // Merge trainingDays
      const existingDays = existingWeek.trainingDays || [];
      const updatedDays: WeeklyTrainingDay[] = [];

      for (let i = 0; i < 7; i++) {
        const rwDay = rw.trainingDays[i];
        const dayName = GERMAN_WEEKDAY_NAMES[i];
        const existingDay = existingDays.find(d =>
          d.dayName?.toLowerCase().startsWith(dayName.toLowerCase().slice(0, 2)) ||
          d.date === rwDay.date
        );

        if (!existingDay) {
          updatedDays.push(rwDay);
          weekChanged = true;
        } else {
          // If existing day has no sessions linked, but rwDay has sessions, link and copy dramaturgy fields
          const existingSessionIds = existingDay.sessionIds || [];
          const rwSessionIds = rwDay.sessionIds || [];
          const combinedSessionIds = Array.from(new Set([...existingSessionIds, ...rwSessionIds]));

          const isDayEmpty = !existingDay.learningGoal && (!existingDay.dayFunction || existingDay.dayFunction.includes("Ruhetag"));
          const shouldUpdateFields = isDayEmpty && rwSessionIds.length > 0;

          // Ensure exact date on day is set to rwDay.date
          const dateNeedsUpdate = existingDay.date !== rwDay.date;

          if (combinedSessionIds.length !== existingSessionIds.length || shouldUpdateFields || dateNeedsUpdate) {
            weekChanged = true;
            updatedDays.push({
              ...existingDay,
              date: rwDay.date,
              sessionIds: combinedSessionIds,
              dayFunction: shouldUpdateFields ? rwDay.dayFunction : existingDay.dayFunction,
              learningGoal: shouldUpdateFields ? rwDay.learningGoal : existingDay.learningGoal,
              focus: shouldUpdateFields ? rwDay.focus : existingDay.focus,
              principle: shouldUpdateFields ? rwDay.principle : existingDay.principle,
              intensity: shouldUpdateFields ? rwDay.intensity : existingDay.intensity,
              cognitiveLoad: shouldUpdateFields ? rwDay.cognitiveLoad : existingDay.cognitiveLoad,
              videoInput: shouldUpdateFields ? rwDay.videoInput : existingDay.videoInput,
              athletics: shouldUpdateFields ? rwDay.athletics : existingDay.athletics,
              goalkeeper: shouldUpdateFields ? rwDay.goalkeeper : existingDay.goalkeeper,
              durationMinutes: shouldUpdateFields ? rwDay.durationMinutes : existingDay.durationMinutes,
              notes: existingDay.notes || rwDay.notes
            });
          } else {
            updatedDays.push(existingDay);
          }
        }
      }

      // Merge sessionIds on week
      const currentSessionIds = existingWeek.sessionIds || [];
      const combinedWeekSessionIds = Array.from(new Set([...currentSessionIds, ...rw.sessions.map(s => s.id)]));
      if (combinedWeekSessionIds.length !== currentSessionIds.length) {
        weekChanged = true;
      }

      if (weekChanged) {
        changed = true;
        mergedWeeks.push({
          ...existingWeek,
          calendarWeek: rw.calendarWeek,
          dateRange: rw.dateRangeFormatted,
          learningGoal: updatedGoalDetails?.goalDescription || existingWeek.learningGoal || rw.weeklyGoal,
          weeklyGoalDetails: updatedGoalDetails,
          trainingDays: updatedDays,
          sessionIds: combinedWeekSessionIds
        });
      } else {
        mergedWeeks.push({
          ...existingWeek,
          calendarWeek: rw.calendarWeek,
          dateRange: rw.dateRangeFormatted
        });
      }
    }
  });

  // Also include any currentWeeks that weren't in sortedReconstructed (e.g. future manual weeks)
  // ONLY if they have valid content or were explicitly created (not empty placeholder weeks)
  currentWeeks.forEach(w => {
    if (!usedExistingWeekIds.has(w.id)) {
      const hasContent = (w.sessionIds && w.sessionIds.length > 0) ||
        (w.exerciseIds && w.exerciseIds.length > 0) ||
        (w.trainingDays && w.trainingDays.some(d => (d.sessionIds && d.sessionIds.length > 0) || (d.learningGoal && d.learningGoal.trim()))) ||
        (w.notes && w.notes.trim() && !w.notes.includes("Automatisch wiederhergestellt") && !w.notes.includes("Aus Einheitenplanung")) ||
        (w.learningGoal && !w.learningGoal.startsWith("KW ") && !w.learningGoal.startsWith("Woche "));
      if (hasContent) {
        mergedWeeks.push(w);
      }
    }
  });

  // Sort weeks by effective calendar week
  mergedWeeks.sort((a, b) => getEffectiveWeekKw(a) - getEffectiveWeekKw(b));

  // Re-number weeks chronologically
  const finalWeeks = mergedWeeks.map((w, idx) => ({
    ...w,
    weekNumber: idx + 1
  }));

  // Update phases if necessary to cover all weeks
  const phases = [...(existingPlan.phases || [defaultPhase])];
  if (phases.length > 0) {
    const lastPhase = phases[phases.length - 1];
    if (lastPhase.endWeek < finalWeeks.length) {
      phases[phases.length - 1] = {
        ...lastPhase,
        endWeek: finalWeeks.length
      };
      changed = true;
    }
  }

  // Update plan start & end date to match actual training days
  const actualEarliestDate = finalWeeks[0]?.trainingDays?.find(d => d.date)?.date || earliestDate;
  const actualLatestDate = finalWeeks[finalWeeks.length - 1]?.trainingDays?.slice().reverse().find(d => d.date)?.date || latestDate;

  if (existingPlan.startDate !== actualEarliestDate) {
    changed = true;
  }

  const updatedPlan: PeriodizationPlan = {
    ...existingPlan,
    phases,
    weeks: finalWeeks,
    startDate: actualEarliestDate,
    endDate: actualLatestDate,
    updatedAt: changed ? Date.now() : existingPlan.updatedAt
  };

  return { plan: updatedPlan, changed };
}

/**
 * Consolidates all existing PeriodizationPlans for each team into strictly ONE canonical plan per team.
 *
 * MERGE & CONFLICT RESOLUTION RULES:
 * 1. For each team, all weeks across all of that team's plans are aggregated by ISO calendar week (KW).
 * 2. PRIORITY TO TRAINING SESSIONS: When resolving overlapping or duplicate days/weeks, data from
 *    actual training sessions (TrainingSession) has absolute priority over plan drafts.
 *    The day's function, learning goal, game phase, principles, methodology, intensity, cognitive load,
 *    video input, athletics, goalkeeper, duration, and notes are set from the session.
 * 3. The canonical document ID is always `plan-${slug}` (via getCanonicalPlanIdForTeam(team)).
 * 4. All obsolete duplicate plan documents for that team are deleted from Firestore.
 * 5. All training sessions for that team have their periodizationLink updated to reference the canonical plan.
 */
export async function consolidateAllTeamPlansAsync(
  plans: PeriodizationPlan[],
  sessions: TrainingSession[]
): Promise<{
  consolidatedCount: number;
  deletedCount: number;
  details: string[];
}> {
  if (!plans || plans.length === 0) {
    return { consolidatedCount: 0, deletedCount: 0, details: [] };
  }

  const normalizeTeam = (t?: string) => (t || "").trim().toLowerCase();
  const teamMap = new Map<string, PeriodizationPlan[]>();

  for (const plan of plans) {
    const norm = normalizeTeam(plan.team);
    if (!norm) continue;
    if (!teamMap.has(norm)) {
      teamMap.set(norm, []);
    }
    teamMap.get(norm)!.push(plan);
  }

  let consolidatedCount = 0;
  let deletedCount = 0;
  const details: string[] = [];

  for (const [normTeam, teamPlans] of teamMap.entries()) {
    const canonicalTeam =
      teamPlans.find(p => p.team?.trim())?.team?.trim() ||
      sessions.find(s => normalizeTeam(s.team) === normTeam)?.team?.trim() ||
      normTeam;
    const canonicalId = getCanonicalPlanIdForTeam(canonicalTeam);
    const teamSessions = (sessions || []).filter(s => normalizeTeam(s.team) === normTeam);

    const hasMultiplePlans = teamPlans.length > 1;
    const needsCanonicalId = teamPlans.length === 1 && teamPlans[0].id !== canonicalId;

    const allWeeksFromPlans: MesoWeek[] = [];
    teamPlans.forEach(p => {
      (p.weeks || []).forEach(w => allWeeksFromPlans.push(w));
    });

    const kwCountMap = new Map<number, number>();
    allWeeksFromPlans.forEach(w => {
      const kw = getEffectiveWeekKw(w);
      kwCountMap.set(kw, (kwCountMap.get(kw) || 0) + 1);
    });
    const hasDuplicateKws = Array.from(kwCountMap.values()).some(cnt => cnt > 1);

    if (!hasMultiplePlans && !needsCanonicalId && !hasDuplicateKws) {
      continue;
    }

    const weekGroupsByKw = new Map<number, MesoWeek[]>();
    for (const w of allWeeksFromPlans) {
      const kw = getEffectiveWeekKw(w);
      if (!weekGroupsByKw.has(kw)) {
        weekGroupsByKw.set(kw, []);
      }
      weekGroupsByKw.get(kw)!.push(w);
    }

    for (const s of teamSessions) {
      if (!s.date) continue;
      const boundaries = getIsoWeekBoundaries(s.date);
      if (boundaries && !weekGroupsByKw.has(boundaries.calendarWeek)) {
        weekGroupsByKw.set(boundaries.calendarWeek, []);
      }
    }

    const sortedKws = Array.from(weekGroupsByKw.keys()).sort((a, b) => a - b);
    const mergedWeeks: MesoWeek[] = [];

    for (let idx = 0; idx < sortedKws.length; idx++) {
      const kw = sortedKws[idx];
      const candidatePlanWeeks = weekGroupsByKw.get(kw) || [];

      const sessionsInThisKw = teamSessions.filter(s => {
        if (!s.date) return false;
        const b = getIsoWeekBoundaries(s.date);
        return b?.calendarWeek === kw;
      });

      let boundaries: ReturnType<typeof getIsoWeekBoundaries> = null;
      if (sessionsInThisKw.length > 0 && sessionsInThisKw[0].date) {
        boundaries = getIsoWeekBoundaries(sessionsInThisKw[0].date);
      } else {
        for (const pw of candidatePlanWeeks) {
          const dayWithDate = pw.trainingDays?.find(d => d.date);
          if (dayWithDate?.date) {
            boundaries = getIsoWeekBoundaries(dayWithDate.date);
            if (boundaries) break;
          }
        }
      }

      if (!boundaries) {
        const approxJan4 = new Date(Date.UTC(2026, 0, 4, 12, 0, 0));
        const dayOffset = (approxJan4.getUTCDay() || 7) - 1;
        const firstMon = new Date(approxJan4.getTime() - dayOffset * 86400000);
        const targetMon = new Date(firstMon.getTime() + (kw - 1) * 7 * 86400000);
        const y = targetMon.getUTCFullYear();
        const m = String(targetMon.getUTCMonth() + 1).padStart(2, "0");
        const d = String(targetMon.getUTCDate()).padStart(2, "0");
        boundaries = getIsoWeekBoundaries(`${y}-${m}-${d}`);
      }

      // PRIORITY TO TRAINING SESSIONS FOR WEEKLY GOAL & DRAMATURGY
      let weeklyGoal = "";
      let principles: string[] = [];
      let gamePhase = "";
      let tacticalFocus = "";

      if (sessionsInThisKw.length > 0) {
        const extracted = extractWeeklyGoalFromSessions(sessionsInThisKw);
        weeklyGoal = extracted.weeklyGoal;
        principles = extracted.principles;
        gamePhase = extracted.gamePhase || "";
        tacticalFocus = extracted.tacticalFocus;
      }

      if (!weeklyGoal) {
        const planGoals = candidatePlanWeeks
          .map(w => (w.weeklyGoalDetails?.goalDescription || w.learningGoal || w.tacticalFocus || "").trim())
          .filter(g => g && !g.startsWith("KW ") && !g.startsWith("Woche "));
        if (planGoals.length > 0) {
          weeklyGoal = planGoals.sort((a, b) => b.length - a.length)[0];
        } else {
          weeklyGoal = `KW ${kw}`;
        }
      }

      const days: WeeklyTrainingDay[] = [];
      for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
        const dayIso = boundaries ? boundaries.daysIso[dayIdx] : "";
        const dayName = GERMAN_WEEKDAY_NAMES[dayIdx];

        // 1. Sessions on this day take absolute priority!
        const matchingSessions = sessionsInThisKw.filter(s => s.date === dayIso);

        const candidateDays = candidatePlanWeeks
          .map(w => w.trainingDays?.find(d => d.date === dayIso || d.dayName?.toLowerCase().startsWith(dayName.toLowerCase().slice(0, 2))))
          .filter(Boolean) as WeeklyTrainingDay[];

        const bestCandidateDay = candidateDays.find(d => (d.learningGoal || d.focus) && d.type !== "rest") || candidateDays[0];

        if (matchingSessions.length > 0) {
          const primary = matchingSessions[0];
          const sessionIds = matchingSessions.map(s => s.id);
          const titleLower = `${primary.title || ""} ${primary.learningGoal || ""} ${primary.notes || ""}`.toLowerCase();
          const isMatch = titleLower.includes("spiel") || titleLower.includes("match") || titleLower.includes("testspiel") || titleLower.includes("punktspiel");

          const combinedNotes = matchingSessions
            .map(s => s.notes?.trim())
            .filter(Boolean)
            .join("\n---\n");

          days.push({
            id: `day-${dayIso || kw}-${dayIdx}`,
            dayName,
            date: dayIso || primary.date,
            sessionIds,
            type: isMatch ? "match" : "training",
            dayFunction: primary.dayFunction || (isMatch ? "Matchday (Wettkampf)" : bestCandidateDay?.dayFunction || "Entwickeln (Schwerpunkt)"),
            mdType: primary.dayFunction || (isMatch ? "Matchday (Wettkampf)" : bestCandidateDay?.dayFunction || "Entwickeln (Schwerpunkt)"),
            focus: primary.learningGoal || primary.title || bestCandidateDay?.focus || "Schwerpunkttraining",
            learningGoal: primary.learningGoal || primary.title || bestCandidateDay?.learningGoal || "",
            dailyGoal: primary.learningGoal || primary.title || bestCandidateDay?.learningGoal || "",
            gamePhase: primary.gamePhase || bestCandidateDay?.gamePhase || "",
            principle: primary.principle || bestCandidateDay?.principle || "",
            methodology: primary.methodology || bestCandidateDay?.methodology || "Spielform (Positionsspiel / Rondo)",
            intensity: (primary.intensity as any) || bestCandidateDay?.intensity || "Medium",
            cognitiveLoad: primary.cognitiveLoad || bestCandidateDay?.cognitiveLoad || "Mittel",
            videoInput: primary.videoInput || bestCandidateDay?.videoInput || "",
            coachTeam: primary.coachTeam || bestCandidateDay?.coachTeam || "",
            athletics: primary.athletics || primary.athleticNotes || bestCandidateDay?.athletics || "",
            goalkeeper: primary.goalkeeper || primary.goalkeeperNotes || bestCandidateDay?.goalkeeper || "",
            playerCount: primary.playerCount || bestCandidateDay?.playerCount || "",
            pitch: primary.pitch || bestCandidateDay?.pitch || "",
            durationMinutes: primary.durationMinutes ? Number(primary.durationMinutes) : (bestCandidateDay?.durationMinutes || 90),
            notes: combinedNotes || primary.notes || bestCandidateDay?.notes || ""
          });
        } else if (bestCandidateDay) {
          days.push({
            ...bestCandidateDay,
            id: `day-${dayIso || kw}-${dayIdx}`,
            dayName,
            date: dayIso || bestCandidateDay.date,
            sessionIds: bestCandidateDay.sessionIds || []
          });
        } else {
          const isWeekendRest = dayIdx === 0 || dayIdx === 6;
          days.push({
            id: `day-${dayIso || kw}-${dayIdx}`,
            dayName,
            date: dayIso,
            sessionIds: [],
            type: isWeekendRest ? "rest" : "other",
            dayFunction: isWeekendRest ? "Regeneration / Ruhetag" : "Trainingsfrei",
            focus: isWeekendRest ? "Regeneration & Erholung" : "-",
            learningGoal: "",
            gamePhase: "",
            principle: "",
            methodology: "",
            intensity: "Low",
            cognitiveLoad: "Niedrig",
            durationMinutes: 0,
            notes: ""
          });
        }
      }

      const allWeekSessionIds = Array.from(new Set([
        ...sessionsInThisKw.map(s => s.id),
        ...candidatePlanWeeks.flatMap(w => w.sessionIds || [])
      ]));

      const primaryPhaseId = candidatePlanWeeks[0]?.phaseId || "phase-1";

      mergedWeeks.push({
        id: `week-${boundaries?.isoYear || 2026}-KW${kw}-${canonicalTeam.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
        weekNumber: idx + 1,
        phaseId: primaryPhaseId,
        calendarWeek: kw,
        dateRange: boundaries ? boundaries.dateRangeFormatted : `KW ${kw}`,
        learningGoal: weeklyGoal,
        tacticalFocus: tacticalFocus || weeklyGoal,
        technicalFocus: principles.slice(0, 3).join(", ") || candidatePlanWeeks[0]?.technicalFocus || "Technik- & Handlungsschnelligkeit",
        gamePhase: gamePhase || candidatePlanWeeks[0]?.gamePhase || "",
        principle: principles.join(", ") || candidatePlanWeeks[0]?.principle || "",
        physicalLoad: candidatePlanWeeks[0]?.physicalLoad || "Medium",
        notes: candidatePlanWeeks.map(w => w.notes).filter(Boolean).join("\n") || `Zentral konsolidierte Trainingswoche KW ${kw}`,
        exerciseIds: Array.from(new Set(candidatePlanWeeks.flatMap(w => w.exerciseIds || []))),
        sessionIds: allWeekSessionIds,
        weeklyGoalDetails: {
          goalDescription: weeklyGoal,
          gamePhase,
          principles
        },
        trainingDays: days
      });
    }

    const earliestDate = mergedWeeks[0]?.trainingDays?.find(d => d.date)?.date || mergedWeeks[0]?.dateRange?.split(" - ")[0] || "2026-08-01";
    const latestDate = mergedWeeks[mergedWeeks.length - 1]?.trainingDays?.slice().reverse().find(d => d.date)?.date || "2026-11-30";

    const defaultPhase: MacroPhase = {
      id: "phase-restored-1",
      name: "Saisonverlauf & Entwicklung",
      tacticalTheme: "Ganzheitliche Spielphilosophie & Prinzipienentwicklung",
      startWeek: 1,
      endWeek: Math.max(mergedWeeks.length, 1),
      goals: "Kontinuierliche Entwicklung der Spielkompetenzen und Leitprinzipien.",
      color: "bg-blue-50 text-blue-700 border-blue-200"
    };

    let phases = teamPlans[0]?.phases && teamPlans[0].phases.length > 0 ? teamPlans[0].phases : [defaultPhase];
    if (phases.length > 0) {
      phases = phases.map((p, pIdx) => {
        if (pIdx === phases.length - 1) {
          return { ...p, endWeek: Math.max(p.endWeek, mergedWeeks.length) };
        }
        return p;
      });
    }

    const consolidatedPlan: PeriodizationPlan = {
      id: canonicalId,
      title: `Saisonperiodisierung – ${canonicalTeam}`,
      team: canonicalTeam,
      startDate: earliestDate,
      endDate: latestDate,
      description: `Zentraler Periodisierungsplan für ${canonicalTeam} (konsolidiert aus ${teamPlans.length} Plänen und allen Einheiten).`,
      phases,
      weeks: mergedWeeks,
      defaultWeeklyTemplate: teamPlans.find(p => p.defaultWeeklyTemplate)?.defaultWeeklyTemplate,
      createdAt: Math.min(...teamPlans.map(p => p.createdAt || Date.now())),
      updatedAt: Date.now()
    };

    try {
      await savePeriodizationPlan(consolidatedPlan);
      consolidatedCount++;
      details.push(`Plan für "${canonicalTeam}" erfolgreich konsolidiert (${mergedWeeks.length} Wochen).`);
    } catch (err: any) {
      console.error(`Fehler beim Speichern des konsolidierten Plans für ${canonicalTeam}:`, err);
      continue;
    }

    for (const oldPlan of teamPlans) {
      if (oldPlan.id !== canonicalId) {
        try {
          await deletePeriodizationPlan(oldPlan.id);
          deletedCount++;
          details.push(`Duplikat-Plan "${oldPlan.id}" (${oldPlan.title}) gelöscht.`);
        } catch (err) {
          console.warn(`Konnte Duplikat-Plan ${oldPlan.id} nicht löschen:`, err);
        }
      }
    }

    for (const w of mergedWeeks) {
      for (const d of w.trainingDays || []) {
        if (d.sessionIds && d.sessionIds.length > 0) {
          for (const sid of d.sessionIds) {
            const sess = teamSessions.find(s => s.id === sid);
            if (sess) {
              const needsUpdate = !sess.periodizationLink ||
                sess.periodizationLink.planId !== canonicalId ||
                sess.periodizationLink.weekId !== w.id ||
                sess.periodizationLink.dayId !== d.id;
              if (needsUpdate) {
                try {
                  await updateSession(sid, {
                    periodizationLink: {
                      planId: canonicalId,
                      weekId: w.id,
                      dayId: d.id,
                      weekNumber: w.weekNumber,
                      calendarWeek: String(w.calendarWeek),
                      dayName: d.dayName,
                      weeklyGoal: w.learningGoal || w.tacticalFocus || ""
                    }
                  });
                } catch (e) {
                  // ignore
                }
              }
            }
          }
        }
      }
    }
  }

  return { consolidatedCount, deletedCount, details };
}

/**
 * High-level automatic restoration runner.
 * Takes all sessions and existing plans, computes the restored plans for all teams,
 * and automatically saves any newly created or updated plans to Firestore.
 */
export async function autoRestoreAllTeamPeriodizationPlans(
  sessions: TrainingSession[],
  existingPlans: PeriodizationPlan[]
): Promise<{
  restoredTeamCount: number;
  updatedPlanCount: number;
  totalWeeksSynchronized: number;
  details: string[];
}> {
  if (!sessions || sessions.length === 0) {
    return {
      restoredTeamCount: 0,
      updatedPlanCount: 0,
      totalWeeksSynchronized: 0,
      details: ["Keine Trainingseinheiten zum Wiederherstellen vorhanden."]
    };
  }

  // 1. Run multi-plan consolidation first to collapse duplicate plans into 1 canonical plan per team
  try {
    const consolRes = await consolidateAllTeamPlansAsync(existingPlans, sessions);
    if (consolRes.consolidatedCount > 0 || consolRes.deletedCount > 0) {
      // Refresh existing plans references if needed
    }
  } catch (cErr) {
    console.warn("Fehler bei Plan-Konsolidierung:", cErr);
  }

  const teamGrouped = groupSessionsByTeamAndWeek(sessions);
  let restoredTeamCount = 0;
  let updatedPlanCount = 0;
  let totalWeeksSynchronized = 0;
  const details: string[] = [];

  for (const [teamName, weeksMap] of teamGrouped.entries()) {
    const reconstructedWeeks = Array.from(weeksMap.values());
    if (reconstructedWeeks.length === 0) continue;

    const canonicalId = getCanonicalPlanIdForTeam(teamName);

    // Find existing plan for this team (by canonical ID or normalized team name)
    const matchingPlan = existingPlans.find(
      p => p.id === canonicalId || (p.team || "").trim().toLowerCase() === teamName.trim().toLowerCase()
    );

    const { plan: targetPlan, changed } = mergeReconstructedWeeksIntoPlan(
      teamName,
      reconstructedWeeks,
      matchingPlan
    );

    if (changed) {
      try {
        await savePeriodizationPlan(targetPlan);
        if (!matchingPlan) {
          restoredTeamCount++;
          details.push(`Neuer Periodisierungsplan für "${teamName}" mit ${targetPlan.weeks.length} Wochen angelegt.`);
        } else {
          updatedPlanCount++;
          details.push(`Periodisierungsplan für "${teamName}" aktualisiert (${targetPlan.weeks.length} Wochen synchronisiert).`);
        }
        totalWeeksSynchronized += targetPlan.weeks.length;
      } catch (err: any) {
        console.error(`Fehler beim automatischen Speichern des Plans für ${teamName}:`, err);
        details.push(`Fehler bei "${teamName}": ${err?.message || "Unbekannter Fehler"}`);
      }
    }

    // Ensure all training sessions have their periodizationLink.calendarWeek aligned with targetPlan
    for (const w of targetPlan.weeks) {
      for (const d of w.trainingDays || []) {
        if (d.sessionIds && d.sessionIds.length > 0) {
          for (const sId of d.sessionIds) {
            const sess = sessions.find(s => s.id === sId);
            if (sess) {
              const currentLinkKw = sess.periodizationLink?.calendarWeek;
              const targetKw = String(w.calendarWeek);
              const needsUpdate = !sess.periodizationLink ||
                currentLinkKw !== targetKw ||
                sess.periodizationLink.planId !== targetPlan.id ||
                sess.periodizationLink.weekId !== w.id ||
                sess.periodizationLink.dayId !== d.id;

              if (needsUpdate) {
                try {
                  await updateSession(sId, {
                    periodizationLink: {
                      planId: targetPlan.id,
                      weekId: w.id,
                      dayId: d.id,
                      weekNumber: w.weekNumber,
                      calendarWeek: targetKw,
                      dayName: d.dayName,
                      weeklyGoal: w.learningGoal || w.tacticalFocus || ""
                    }
                  });
                } catch (e) {
                  console.warn(`[Auto-Recovery] Konnte periodizationLink für Session ${sId} nicht aktualisieren:`, e);
                }
              }
            }
          }
        }
      }
    }
  }

  return {
    restoredTeamCount,
    updatedPlanCount,
    totalWeeksSynchronized,
    details
  };
}
