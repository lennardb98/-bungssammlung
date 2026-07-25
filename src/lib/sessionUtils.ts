import { Exercise, TrainingSession, CategoryDurations } from "@/types";

export function calculateCategoryDurationsFromExercises(
  exerciseIds: (string | string[])[] = [],
  exerciseDurations: Record<string, number> = {},
  exercises: Exercise[] = [],
  exerciseCategories: Record<string, string> = {}
): CategoryDurations {
  const result: CategoryDurations = { aufwaermen: 0, athletik: 0, spielen: 0, ueben: 0 };

  exerciseIds.forEach(item => {
    let targetEx: Exercise | undefined;
    let dur = 0;
    let customCat: string | undefined;

    if (Array.isArray(item)) {
      let maxDur = 0;
      let targetSubId = "";
      item.forEach(subId => {
        const d = Number(exerciseDurations[subId] || 0);
        if (d >= maxDur) {
          maxDur = d;
          targetSubId = subId;
          targetEx = exercises.find(e => e.id === subId);
        }
      });
      dur = maxDur;
      customCat = exerciseCategories[targetSubId];
    } else {
      dur = Number(exerciseDurations[item] || 0);
      targetEx = exercises.find(e => e.id === item);
      customCat = exerciseCategories[item];
    }

    if (dur <= 0) return;

    if (customCat === "aufwaermen") {
      result.aufwaermen = (result.aufwaermen || 0) + dur;
      return;
    } else if (customCat === "athletik") {
      result.athletik = (result.athletik || 0) + dur;
      return;
    } else if (customCat === "spielen") {
      result.spielen = (result.spielen || 0) + dur;
      return;
    } else if (customCat === "ueben") {
      result.ueben = (result.ueben || 0) + dur;
      return;
    }

    if (!targetEx) {
      result.ueben = (result.ueben || 0) + dur;
      return;
    }

    const phase = (targetEx.phase || "").toLowerCase();
    const type = (targetEx.type || "").toLowerCase();
    const name = (targetEx.name || "").toLowerCase();
    const goalStr = Array.isArray(targetEx.goal) ? targetEx.goal.join(" ").toLowerCase() : (targetEx.goal || "").toLowerCase();

    if (phase === "aufwärmen" || phase.includes("aufwärm") || type.includes("aufwärm") || name.includes("aufwärm") || goalStr.includes("aufwärm")) {
      result.aufwaermen = (result.aufwaermen || 0) + dur;
    } else if (
      type.includes("athletik") || name.includes("athletik") || goalStr.includes("athletik") ||
      type.includes("fitness") || type.includes("kondition") || goalStr.includes("kondition") ||
      type.includes("stabil") || type.includes("schnelligkeit") || goalStr.includes("schnelligkeit") ||
      goalStr.includes("ausdauer") || goalStr.includes("kraft")
    ) {
      result.athletik = (result.athletik || 0) + dur;
    } else if (
      type.includes("spiel") || name.includes("spiel") || goalStr.includes("spielform") || goalStr.includes("wettkampf")
    ) {
      result.spielen = (result.spielen || 0) + dur;
    } else {
      result.ueben = (result.ueben || 0) + dur;
    }
  });

  return result;
}

export function getCategoryDurations(
  session: Partial<TrainingSession>,
  exercises: Exercise[] = []
): CategoryDurations {
  if (session.categoryDurations) {
    const cd = session.categoryDurations;
    if (cd.aufwaermen !== undefined || cd.athletik !== undefined || cd.spielen !== undefined || cd.ueben !== undefined) {
      return {
        aufwaermen: Number(cd.aufwaermen || 0),
        athletik: Number(cd.athletik || 0),
        spielen: Number(cd.spielen || 0),
        ueben: Number(cd.ueben || 0)
      };
    }
  }
  return calculateCategoryDurationsFromExercises(session.exerciseIds, session.exerciseDurations, exercises, session.exerciseCategories);
}

export function getCategoryLabel(cat?: string): string {
  switch (cat) {
    case "aufwaermen": return "🔥 Aufwärmen";
    case "athletik": return "🏃 Athletik";
    case "spielen": return "⚽ Spielen";
    case "ueben": return "🎯 Üben";
    default: return "";
  }
}
