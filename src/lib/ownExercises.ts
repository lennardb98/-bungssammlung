/**
 * Übungen eines alten eigenen Kontos dem aktuellen Konto zuordnen (zwei Profile mit derselben E-Mail).
 * Das alte Konto und alles andere, was daran hängt, bleibt unverändert.
 */
import type { ExerciseSharing, ShareLevel, UserProfile } from "../../types";
import { scopeFor, type Row, type StoredData } from "./clubs";

const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();

/** Diese Felder ändern sich beim Übertragen. Ihr alter Stand steht danach in `movedFrom` an der Übung. */
const FIELDS = ["createdBy", "trainerId", "sharing", "scope"] as const;
type Fields = Partial<Record<(typeof FIELDS)[number], string>>;
/** `null` heißt: Das Feld wird entfernt. */
export type ExerciseChange = { id: string; data: Record<string, unknown> };

/** Andere Profile mit derselben E-Mail wie das angemeldete Konto */
export const oldAccountsOf = (users: UserProfile[], current: { uid: string; email?: string | null } | null | undefined) =>
  current && norm(current.email) ? users.filter((u) => u.uid !== current.uid && norm(u.email) === norm(current.email)) : [];

/**
 * Welche Übungen wechseln das Konto? Der Verein bleibt immer. Geteilt wird weiter genau wie bisher, außer
 * `followProfile` ist gesetzt: Dann gilt die Einstellung im Profil, eigene Ausnahmen an der Übung bleiben.
 */
export function planMove(exercises: Row[], from: string[], to: { uid: string; shareExercises?: ShareLevel }, followProfile: boolean): ExerciseChange[] {
  const old = new Set(from.filter((uid) => uid && uid !== to.uid));
  return exercises.filter((e) => old.has(e.createdBy) || old.has(e.trainerId)).map((e) => {
    const data: Fields = {};
    if (old.has(e.createdBy)) data.createdBy = to.uid;
    if (old.has(e.trainerId)) data.trainerId = to.uid;
    const newOwner = data.trainerId || (!e.trainerId && data.createdBy);
    const hasException = e.sharing && e.sharing !== "default";
    if (newOwner && !hasException) {
      const sharing: ExerciseSharing = followProfile ? "default" : e.scope === "global" ? "all" : e.scope === "club" ? "club" : "none";
      data.sharing = sharing;
      data.scope = scopeFor(sharing, to.shareExercises);
    }
    const before = Object.fromEntries(FIELDS.filter((f) => f in data).map((f) => [f, e[f] ?? null]));
    return { id: e.id, data: { ...data, movedFrom: { id: e.id, to: to.uid, before } } };
  });
}

/** Übertragene Übungen des aktuellen Kontos. Kopien tragen eine fremde `id` und zählen nicht. */
export const movedExercises = (exercises: Row[], uid: string) =>
  exercises.filter((e) => e.movedFrom?.id === e.id && e.movedFrom.to === uid);

/** Setzt nur Felder zurück, die seit dem Übertragen niemand geändert hat. */
export function planUndo(exercises: Row[], to: { uid: string; shareExercises?: ShareLevel }): ExerciseChange[] {
  return movedExercises(exercises, to.uid).map((e) => {
    const before = e.movedFrom.before as Record<string, string | null>;
    const back = Object.entries(before).filter(([f]) => (f === "createdBy" || f === "trainerId") && e[f] === to.uid);
    const ownerIsBack = back.some(([f]) => f === (e.trainerId ? "trainerId" : "createdBy"));
    const sharing = ownerIsBack ? Object.entries(before).filter(([f]) => f === "sharing" || f === "scope") : [];
    return { id: e.id, data: { ...Object.fromEntries([...back, ...sharing]), movedFrom: null } };
  });
}

/** Was sonst noch am alten Konto hängt. Wird nur angezeigt, nicht geändert. */
export function otherDataOf(data: StoredData, from: string[], to: string) {
  const old = new Set(from);
  const by = (rows: Row[]) => rows.filter((r) => old.has(r.createdBy)).length;
  return {
    sessions: by(data.sessions),
    plans: by(data.periodization_plans),
    matchdays: by(data.matchday_plans),
    teams: data.teams.filter((t) => (t.trainerUids || []).some((uid: string) => old.has(uid))).map((t) => String(t.name)),
    /** Trainer, die die Übungen nur durch eine Freigabe für das alte Konto sehen */
    viewers: data.users.filter((u) => {
      const list: string[] = (u.visibleExerciseCreators || u.visibleTrainers || []).map((x: unknown) => String(x).trim());
      return !old.has(u.id) && u.id !== to && u.role !== "superuser" && u.canSeeAllExercises !== true &&
        list.some((uid) => old.has(uid)) && !list.includes(to);
    }).map((u) => String(u.displayName || u.email || u.id)),
  };
}
