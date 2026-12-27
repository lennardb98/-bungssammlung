import type { Exercise, TrainingSession } from "../../types";
import { isSameTeam } from "./nextTraining";

export interface FeedbackPrompt {
  session: TrainingSession;
  /** Tag des Trainings (YYYY-MM-DD), wird als „schon gefragt“ gemerkt. */
  date: string;
  exercises: Exercise[];
  /** Erste Übung, die der Trainer noch nicht bewertet hat. */
  unratedId: string;
}

interface FeedbackPromptInput {
  sessions: TrainingSession[];
  exercises: Exercise[];
  uid: string;
  teams: string[];
  todayIso: string;
  /** Tag des letzten Trainings, zu dem schon gefragt wurde. */
  promptedUntil: string | null;
}

const sessionDay = (s: TrainingSession) => (s.date || "").slice(0, 10);

/**
 * Welches Training soll das Feedback-Fenster ansprechen?
 * Nur das letzte Training vor heute und nur, wenn dazu noch nicht gefragt wurde.
 * Ältere Trainings werden nie nachgeholt.
 */
export function findFeedbackPrompt({ sessions, exercises, uid, teams, todayIso, promptedUntil }: FeedbackPromptInput): FeedbackPrompt | null {
  const past = sessions.filter(
    (s) =>
      sessionDay(s) &&
      sessionDay(s) < todayIso &&
      s.type !== "rest" &&
      s.type !== "match" &&
      (s.createdBy === uid || (!!s.team?.trim() && teams.some((t) => isSameTeam(t, s.team))))
  );
  const date = past.reduce((latest, s) => (sessionDay(s) > latest ? sessionDay(s) : latest), "");
  if (!date || (promptedUntil && date <= promptedUntil)) return null;

  const byId = new Map(exercises.map((e) => [e.id, e]));
  for (const session of past.filter((s) => sessionDay(s) === date)) {
    const used = (session.exerciseIds || [])
      .flat()
      .map((id) => byId.get(id) || byId.get(id.split("-split-")[0]))
      .filter((ex): ex is Exercise => !!ex);
    const unique = [...new Set(used)];
    const unrated = unique.find((ex) => !ex.ratings?.some((r) => r.userId === uid));
    if (unrated) return { session, date, exercises: unique, unratedId: unrated.id };
  }
  return null;
}
