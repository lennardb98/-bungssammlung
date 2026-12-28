/**
 * Abos: „Planung“ (Kalender, Übungen, Zeichnen) und „Komplett“ (alle Bereiche).
 * Ohne Abo bleibt alles wie im Verein üblich. Dieselben Grenzen stehen in `firestore.rules`, Tests: npm run test:rules
 */
import type { Exercise, ExerciseLevel, UserProfile } from "../../types";
import { HOME_CLUB_ID } from "./clubs";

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

/** Gehört die Übung zum Paket des Kunden? Nach dem Ablauf zählen nur noch die Probe-Übungen. */
export const isInPackage = (ex: Pick<Exercise, "level" | "teaser">, profile: Partial<PlanProfile> | null | undefined) =>
  planStatus(profile) === "expired" ? !!ex.teaser : !!ex.level && planLevels(profile).includes(ex.level);

/** Vorschlag für die Probe-Übungen, übernommen wird er unter „Übungen freigeben“ */
export const SUGGESTED_TEASERS = [
  "9NcU0Lef8QCPXyA1tg38", // 1vs1, 2vs2, 3vs3 mit schnellem Wechsel
  "SAgcqnGzT18ZRAllvY9r", // 1vs1 nach Freilaufen im Rücken
  "BGIkr5ykAz6FbcmAn3cn", // Aus dem 3vs2 zur Flanke
  "qlEgL0qcXeOqCap0BPll", // 3vs2 nach Steil-Klatsch
  "akc7KMYrEMu2nDguzbKl", // Intensity-Game
  "zOyiQINuRsO0qyXIEDSF", // 3+3 vs 3+3 zum Ausbruch nach Ballgewinn ins 1vs1
  "uYzYFcGLVMqISt4JF7WF", // 4vs2 in 2 Feldern
  "JI7B8LI3KnHhAAoc80xo", // 4vs4 +5N auf 4 Tore
  "NuAHQktLuCKaKN0nx4AQ", // Dribbling Torschuss
  "yFCckpsJQy5951QB8kT4", // Blitzfußball
];

/** Welche Bereiche der App gehören zum Abo? Welche Rolle was sieht, regelt die App daneben wie bisher. */
export function canOpenTab(profile: Partial<PlanProfile> | null | undefined, tab: string, now = Date.now()): boolean {
  if (!profile || profile.role === "superuser") return tab !== "abo";
  // Nach dem Ablauf bleibt alles lesbar, gezeichnet und gespeichert wird nicht mehr
  if (tab === "designer" && planStatus(profile, now) === "expired") return false;
  if (profile.plan === "planung") return ["sessions", "browse", "designer", "abo"].includes(tab);
  if (!profile.plan && profile.role === "standard_abo") return ["browse", "periodization", "designer"].includes(tab);
  return tab !== "abo" || !!profile.plan;
}

type SoloProfile = Pick<UserProfile, "uid" | "role" | "clubId" | "canSeeAllPeriodizations">;

/**
 * „Komplett“ für Einzeltrainer: Wer allein in einem eigenen Verein ist, verwaltet ihn selbst. Sonst bleiben
 * Kader und Wochenplanung gesperrt. Liefert, was am Profil noch fehlt. In Vereinen mit mehreren Trainern nie etwas.
 */
export function soloSetup(user: SoloProfile, users: SoloProfile[]): Partial<Pick<UserProfile, "role" | "canSeeAllPeriodizations">> | null {
  if (!user.clubId || user.clubId === HOME_CLUB_ID || user.role === "superuser" || user.role === "neuanmeldung") return null;
  if (users.some((u) => u.uid !== user.uid && u.clubId === user.clubId)) return null;
  const missing = {
    ...(user.role === "admin" || user.role === "vereinsadmin" ? {} : { role: "vereinsadmin" as const }),
    ...(user.canSeeAllPeriodizations === true ? {} : { canSeeAllPeriodizations: true }),
  };
  return Object.keys(missing).length ? missing : null;
}

/** Darf die erste Mannschaft direkt im Kader und in der Wochenplanung anlegen */
export const mayAddFirstTeam = (profile: Partial<PlanProfile> | null | undefined, now = Date.now()) =>
  profile?.plan === "komplett" && planStatus(profile, now) !== "expired" && (profile.role === "admin" || profile.role === "vereinsadmin");

/** Erster Bereich nach dem Anmelden */
export const homeTab = (profile: Partial<PlanProfile> | null | undefined): string =>
  ["overview", "sessions", "browse"].find((tab) => canOpenTab(profile, tab))!;
