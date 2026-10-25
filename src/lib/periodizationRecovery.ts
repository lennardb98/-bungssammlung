import { TrainingSession, PeriodizationPlan, MesoWeek, WeeklyTrainingDay, MacroPhase } from "@/types";
import { parseDateParts, getISOWeekNumber, formatDateGerman, GERMAN_WEEKDAY_NAMES, getEffectiveWeekKw } from "./dateUtils";
import { savePeriodizationPlan, updateSession } from "@/lib/db";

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
      const isWeekendRest = i === 0 || i === 6; // Montag oder Sonntag als typischer Ruhetag wenn leer
      resultDays.push({
        id: `day-${dayIso}-${i}`,
        dayName,
        date: dayIso,
        sessionIds: [],
        type: templateDay?.type || (isWeekendRest ? "rest" : "other"),
        dayFunction: templateDay?.dayFunction || (isWeekendRest ? "Regeneration / Ruhetag" : "Trainingsfrei"),
        focus: templateDay?.focus || (isWeekendRest ? "Regeneration & Erholung" : "-"),
        learningGoal: templateDay?.learningGoal || "",
        gamePhase: templateDay?.gamePhase || "",
        principle: templateDay?.principle || "",
        methodology: templateDay?.methodology || "",
        intensity: templateDay?.intensity || (isWeekendRest ? "Low" : "Low"),
        cognitiveLoad: templateDay?.cognitiveLoad || "Niedrig",
        durationMinutes: templateDay?.durationMinutes || 0,
        notes: templateDay?.notes || ""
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
      id: `plan-${teamName.toLowerCase().replace(/[^a-z0-9]/g, "_")}_${Date.now()}`,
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

  const teamGrouped = groupSessionsByTeamAndWeek(sessions);
  let restoredTeamCount = 0;
  let updatedPlanCount = 0;
  let totalWeeksSynchronized = 0;
  const details: string[] = [];

  for (const [teamName, weeksMap] of teamGrouped.entries()) {
    const reconstructedWeeks = Array.from(weeksMap.values());
    if (reconstructedWeeks.length === 0) continue;

    // Find existing plan for this team
    const matchingPlan = existingPlans.find(
      p => (p.team || "").trim().toLowerCase() === teamName.trim().toLowerCase()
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
