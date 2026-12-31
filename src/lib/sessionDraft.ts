import type { TrainingSession } from "../../types";

/** Angefangene, noch nicht gespeicherte Einheit aus dem Kalender. SessionsTab schreibt und liest sie unter demselben Schlüssel. */
export const DRAFT_KEY = "training_unit_draft";

export interface SessionDraft {
  isCreating?: boolean;
  editId?: string | null;
  /** Hat der Trainer etwas eingegeben? Fehlt es (alter Entwurf), gilt er als geändert. */
  changed?: boolean;
  date?: string;
  team?: string;
  learningGoal?: string;
  selectedExerciseIds?: TrainingSession["exerciseIds"];
}

export function readDraft(): SessionDraft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    return draft?.isCreating ? draft : null;
  } catch {
    return null;
  }
}

export const hasExercise = (ids: TrainingSession["exerciseIds"] | undefined, id: string) => (ids || []).flat().includes(id);

/** Übung hinten anhängen oder wieder entfernen. Gruppen-Splits bleiben unberührt. */
export function withExercise(ids: TrainingSession["exerciseIds"] | undefined, id: string, add: boolean): TrainingSession["exerciseIds"] {
  const list = ids || [];
  if (!add) return list.filter((item) => item !== id);
  return hasExercise(list, id) ? list : [...list, id];
}

/** Legt die Übung in die angefangene Einheit. Wirft, wenn der Browser nicht speichern kann. */
export function setExerciseInDraft(id: string, add: boolean) {
  const draft = readDraft();
  if (!draft) throw new Error("Keine angefangene Einheit");
  localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, changed: true, selectedExerciseIds: withExercise(draft.selectedExerciseIds, id, add) }));
}
