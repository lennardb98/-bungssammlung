/**
 * Wer darf auf welche Mannschaft zugreifen?
 *
 * Einheit und Wochenplan einer Mannschaft werden immer zusammen gespeichert. Deshalb gilt für die Datenbank:
 * Wer für eine Mannschaft freigegeben ist (egal ob Einheiten oder Pläne), liest und schreibt beides.
 * Dieselbe Regel steht in `firestore.rules` – Änderungen immer an beiden Stellen, siehe tests/rules/access.test.ts.
 */
import type { ExerciseLevel, UserProfile } from "../../types";

export interface AccessScope {
  /** Zugriff auf alle Mannschaften */
  all: boolean;
  /** Mannschaftsnamen in den Schreibweisen, die abgefragt werden dürfen (mit und ohne Leerzeichen am Ende) */
  teams: string[];
  /** Nur Daten dieses Vereins. Fehlt, solange noch keine Vereine zugeordnet sind. */
  clubId?: string;
  /** Nur Übungen: Pakete aus dem Abo */
  levels?: ExerciseLevel[];
  /** Nur Übungen, nach dem Ende des Abos: eigene und Probe-Übungen, sonst nichts */
  onlyTeasers?: boolean;
}

export const SCOPE_PROFILE_FIELDS = [
  "role", "team", "assignedTeams", "visibleSessionTeams", "visiblePeriodizationTeams", "canSeeAllSessions", "canSeeAllPeriodizations", "clubId",
];

const normTeam = (team?: string | null) => (team || "").trim().toLowerCase();

export function getAccessScope(profile: Partial<UserProfile> | null | undefined): AccessScope {
  if (!profile) return { all: false, teams: [] };
  const { role } = profile;
  const all =
    role === "superuser" || role === "admin" || role === "vereinsadmin" ||
    (profile.canSeeAllSessions ?? role === "cheftrainer") === true ||
    profile.canSeeAllPeriodizations === true;
  const names = [
    profile.team, ...(profile.assignedTeams || []), ...(profile.visibleSessionTeams || []), ...(profile.visiblePeriodizationTeams || []),
  ].map((t) => (t || "").trim()).filter(Boolean);
  return { all, teams: Array.from(new Set(names)).flatMap((t) => [t, `${t} `]), ...(profile.clubId ? { clubId: profile.clubId } : {}) };
}

export const isTeamInScope = (scope: AccessScope, team?: string | null) =>
  normTeam(team) !== "" && scope.teams.some((t) => normTeam(t) === normTeam(team));

/** Welche Mannschaften müssen geändert werden, damit der Trainer genau die Kader aus `teamIds` sieht? */
export function kaderChanges(teams: { id: string; trainerUids?: string[] }[], uid: string, teamIds: string[]) {
  const has = (t: { trainerUids?: string[] }) => !!t.trainerUids?.includes(uid);
  return {
    add: teams.filter((t) => !has(t) && teamIds.includes(t.id)).map((t) => t.id),
    remove: teams.filter((t) => has(t) && !teamIds.includes(t.id)).map((t) => t.id),
  };
}

/**
 * Mannschaftsnamen, die anders geschrieben sind als die angelegte Mannschaft („u15“ statt „U15“).
 * Solche Einheiten findet die Abfrage pro Mannschaft nicht.
 */
export function oddTeamNames(names: (string | undefined)[], teams: { name: string }[]) {
  const counts = new Map<string, number>();
  for (const name of names) {
    if (!name?.trim() || teams.some((t) => name === t.name || name === `${t.name} `)) continue;
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  return Array.from(counts, ([name, count]) => ({ name, count, meant: teams.find((t) => normTeam(t.name) === normTeam(name))?.name }));
}
