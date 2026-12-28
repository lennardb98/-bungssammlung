/**
 * Abos: „Planung“ (Kalender, Übungen, Zeichnen) und „Komplett“ (alle Bereiche).
 * Ohne Abo bleibt alles wie im Verein üblich. Dieselben Grenzen stehen in `firestore.rules`, Tests: npm run test:rules
 */
import type { Exercise, ExerciseLevel, UserProfile } from "../../types";

type PlanProfile = Pick<UserProfile, "role" | "plan" | "exercisePackage" | "planEndsAt">;

export const PLAN_LABELS = { planung: "Planung", komplett: "Komplett" } as const;
export const PACKAGE_LABELS = { basis: "Basis", plus: "Basis und Plus" } as const;
export const LEVEL_LABELS: Record<"intern" | ExerciseLevel, string> = { intern: "Nur intern", basis: "Basis", plus: "Plus" };

const DAY = 86_400_000;

/** Letzter Tag des Abos als „JJJJ-MM-TT“ und zurück. Gespeichert wird der letzte Moment dieses Tages. */
export const planEndFromDate = (iso: string): number | null => {
  const [y, m, d] = iso.split("-").map(Number);
  return y > 2000 && m && d ? new Date(y, m - 1, d, 23, 59, 59, 999).getTime() : null;
};
export const planEndToDate = (endsAt?: number | null): string => {
  if (!endsAt) return "";
  const d = new Date(endsAt);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export type PlanStatus = "none" | "active" | "ending" | "expired";

export function planStatus(profile: Partial<PlanProfile> | null | undefined, now = Date.now()): PlanStatus {
  if (!profile?.plan || profile.role === "superuser") return "none";
  if (!profile.planEndsAt) return "active";
  if (profile.planEndsAt < now) return "expired";
  return profile.planEndsAt - now < 30 * DAY ? "ending" : "active";
}

/** Übungsstufen, die im Abo enthalten sind */
export function planLevels(profile: Partial<PlanProfile> | null | undefined, now = Date.now()): ExerciseLevel[] {
  const status = planStatus(profile, now);
  if (status === "none" || status === "expired") return [];
  return profile!.plan === "komplett" || profile!.exercisePackage === "plus" ? ["basis", "plus"] : ["basis"];
}

export const isInPackage = (ex: Pick<Exercise, "level">, profile: Partial<PlanProfile> | null | undefined) =>
  !!ex.level && planLevels(profile).includes(ex.level);

/** Welche Bereiche der App gehören zum Abo? Welche Rolle was sieht, regelt die App daneben wie bisher. */
export function canOpenTab(profile: Partial<PlanProfile> | null | undefined, tab: string, now = Date.now()): boolean {
  if (!profile || profile.role === "superuser") return tab !== "abo";
  // Nach dem Ablauf bleibt alles lesbar, gezeichnet und gespeichert wird nicht mehr
  if (tab === "designer" && planStatus(profile, now) === "expired") return false;
  if (profile.plan === "planung") return ["sessions", "browse", "designer", "abo"].includes(tab);
  if (!profile.plan && profile.role === "standard_abo") return ["browse", "periodization", "designer"].includes(tab);
  return tab !== "abo" || !!profile.plan;
}

/** Erster Bereich nach dem Anmelden */
export const homeTab = (profile: Partial<PlanProfile> | null | undefined): string =>
  ["overview", "sessions", "browse"].find((tab) => canOpenTab(profile, tab))!;
