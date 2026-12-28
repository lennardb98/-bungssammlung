/**
 * Vereine: Jeder Trainer und alle Daten gehören zu genau einem Verein (Feld `clubId`).
 * Dieselbe Trennung steht in `firestore.rules`, Tests: npm run test:rules
 *
 * Solange `clubId` überall fehlt, ist noch nichts zugeordnet und die App verhält sich wie vor der Trennung.
 */
import type { Exercise, ExerciseSharing, ShareLevel, UserProfile } from "../../types";

/** Verein, dem die Daten aus der Zeit vor der Trennung gehören. Seine Wochenpläne behalten ihre alten Dokument-Namen. */
export const HOME_CLUB_ID = "stammverein";

export const clubIdFromName = (name: string) =>
  name.trim().toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// --- Übungen teilen ---

export const SHARE_LABELS: Record<ShareLevel, string> = {
  none: "Nicht teilen",
  club: "Nur mit Trainern in meinem Verein",
  all: "Mit allen Trainern, auch in anderen Vereinen",
};

/** Hat der Trainer die Übung für jemanden aus diesem Verein geteilt? */
export const isSharedWith = (ex: Pick<Exercise, "scope" | "clubId">, clubId: string | null | undefined) =>
  ex.scope === "global" || (ex.scope === "club" && !!clubId && ex.clubId === clubId);

/** `scope` ist das, was die Datenbank prüft: Ausnahme an der Übung, sonst Einstellung im Profil. */
export const scopeFor = (sharing: ExerciseSharing | undefined, profile: ShareLevel | undefined): NonNullable<Exercise["scope"]> => {
  const level = sharing && sharing !== "default" ? sharing : profile;
  return level === "all" ? "global" : level === "club" ? "club" : "private";
};

/** Wem gehört die Übung? Dem eingetragenen Trainer, sonst dem Ersteller. Nur diese Person entscheidet über das Teilen. */
export const exerciseOwner = (ex: Pick<Exercise, "trainerId" | "createdBy">) => ex.trainerId || ex.createdBy || "";

// --- Vorhandene Daten einmalig zuordnen ---

export type Row = Record<string, any> & { id: string };
export interface StoredData {
  users: Row[];
  teams: Row[];
  exercises: Row[];
  sessions: Row[];
  periodization_plans: Row[];
  matchday_plans: Row[];
}
/** users: uid -> clubId, teams: Mannschafts-ID -> clubId */
export interface ClubChoice {
  users: Record<string, string>;
  teams: Record<string, string>;
}

const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();

/** Eine Mannschaft gehört nur dann zu einem anderen Verein, wenn alle Beteiligten dort sind. Sonst zum Stammverein. */
export function suggestTeamClub(team: Row, data: StoredData, users: Record<string, string>): string {
  const name = norm(team.name);
  const people = new Set<string>([
    ...(team.trainerUids || []),
    ...data.users.filter((u) => norm(u.team) === name).map((u) => u.id),
    ...[...data.sessions, ...data.periodization_plans].filter((d) => norm(d.team) === name && d.createdBy).map((d) => d.createdBy),
  ]);
  const clubs = new Set(Array.from(people, (uid) => users[uid] || HOME_CLUB_ID));
  return clubs.size === 1 ? Array.from(clubs)[0] : HOME_CLUB_ID;
}

/** Welches Dokument bekommt welchen Verein? Nur Dokumente, die noch keinen haben. */
export function planClubAssignment(data: StoredData, choice: ClubChoice) {
  const ofUser = (uid?: string) => (uid && choice.users[uid]) || undefined;
  const ofTeam = (name: unknown) => {
    if (!norm(name)) return undefined;
    const clubs = new Set(data.teams.filter((t) => norm(t.name) === norm(name)).map((t) => t.clubId || choice.teams[t.id] || HOME_CLUB_ID));
    return clubs.size === 1 ? Array.from(clubs)[0] : undefined;
  };
  const open = (rows: Row[], club: (row: Row) => string | undefined) =>
    rows.filter((r) => !r.clubId).map((r) => ({ id: r.id, clubId: club(r) || HOME_CLUB_ID }));
  const byTeam = (r: Row) => ofTeam(r.team) || ofUser(r.createdBy);
  return {
    teams: open(data.teams, (t) => choice.teams[t.id]),
    exercises: open(data.exercises, (e) => ofUser(e.trainerId) || ofUser(e.createdBy)),
    sessions: open(data.sessions, byTeam),
    periodization_plans: open(data.periodization_plans, byTeam),
    matchday_plans: open(data.matchday_plans, byTeam),
    // Neuanmeldungen bekommen ihren Verein erst bei der Freischaltung
    users: open(data.users.filter((u) => u.role !== "neuanmeldung"), (u) => ofUser(u.id)),
  };
}

// --- Trainer in einen anderen Verein umstellen ---

const sameRowClub = (a: Row, b: Row) => (a.clubId || null) === (b.clubId || null);

/** Mannschaften des alten Vereins, mit denen der Trainer zu tun hat, und wer dort sonst noch eingetragen ist */
export function teamsOfTrainer(data: StoredData, uid: string) {
  const user = data.users.find((u) => u.id === uid);
  const names = (u: Row) => [u.team, ...(u.assignedTeams || []), ...(u.visibleSessionTeams || []), ...(u.visiblePeriodizationTeams || [])].map(norm);
  const uses = (u: Row, team: Row) => sameRowClub(u, team) && (names(u).includes(norm(team.name)) || !!team.trainerUids?.includes(u.id));
  return !user ? [] : data.teams.filter((t) => uses(user, t))
    .map((team) => ({ team, others: data.users.filter((u) => u.id !== uid && uses(u, team)).map((u) => String(u.displayName || u.email || "")) }));
}

/**
 * Was wechselt mit dem Trainer den Verein? Eigene Übungen auf Wunsch, Mannschaften nur mit allem, was zu ihnen gehört.
 * Einheiten anderer Mannschaften bleiben im alten Verein, auch wenn der Trainer sie angelegt hat.
 */
export function planClubMove(data: StoredData, uid: string, target: string, take: { exercises: boolean; teamIds: string[] }) {
  const user = data.users.find((u) => u.id === uid)!;
  const mine = (rows: Row[]) => rows.filter((r) => sameRowClub(r, user));
  const oldTeams = new Set(mine(data.teams).map((t) => norm(t.name)));
  const taken = data.teams.filter((t) => take.teamIds.includes(t.id));
  const takenNames = new Set(taken.map((t) => norm(t.name)));
  // Mannschaft gibt es im alten Verein nicht: Das Dokument gehört nur dem Trainer und geht mit
  const withTeam = (r: Row) => takenNames.has(norm(r.team)) || (r.createdBy === uid && !oldTeams.has(norm(r.team)));
  const ids = (rows: Row[]) => rows.map((r) => ({ id: r.id, clubId: target }));
  const keep = (list?: string[]) => (list || []).filter((name) => takenNames.has(norm(name)));
  return {
    teams: ids(taken),
    /** Kader, die im alten Verein bleiben und die der Trainer nicht mehr sieht */
    leaves: mine(data.teams).filter((t) => !take.teamIds.includes(t.id) && t.trainerUids?.includes(uid)).map((t) => t.id),
    exercises: take.exercises ? ids(mine(data.exercises).filter((e) => (e.trainerId || e.createdBy) === uid)) : [],
    sessions: ids(mine(data.sessions).filter(withTeam)),
    periodization_plans: ids(mine(data.periodization_plans).filter(withTeam)),
    matchday_plans: ids(mine(data.matchday_plans).filter(withTeam)),
    /** Freigaben gelten nur im alten Verein, außer für mitgenommene Mannschaften */
    profile: {
      clubId: target,
      team: takenNames.has(norm(user.team)) ? user.team : "",
      assignedTeams: keep(user.assignedTeams),
      visibleSessionTeams: keep(user.visibleSessionTeams),
      visiblePeriodizationTeams: keep(user.visiblePeriodizationTeams),
      visibleTrainers: [], visibleExerciseCreators: [], visibleSessionCreators: [], visiblePeriodizationCreators: [],
    },
  };
}

export const inSameClub = (a?: Pick<UserProfile, "clubId"> | null, b?: { clubId?: string } | null) => (a?.clubId || null) === (b?.clubId || null);
