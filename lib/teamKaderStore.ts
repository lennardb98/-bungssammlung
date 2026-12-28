/**
 * Kader pro Mannschaft.
 *
 *   team_kader/{teamId}               – { teamName, players, updatedAt, updatedBy, updatedByName }
 *   team_kader/{teamId}/spiele/{id}   – Spielzeit-Archiv der Mannschaft
 *   teams/{teamId}.trainerUids        – Trainer, die Kader und Archiv der Mannschaft sehen/bearbeiten
 *
 * Firestore-Regel (Superuser/Admins + eingetragene Trainer der Mannschaft):
 *   match /team_kader/{teamId}/{document=**} { allow read, write: if ccIsStaff() || ccIsTeamTrainer(teamId); }
 */
import { arrayRemove, arrayUnion, collection, deleteDoc, doc, getDoc, onSnapshot, orderBy, query, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { kaderChanges } from '../src/lib/teamAccess';
import { db } from './firebase';
import type { ArchivedGame } from './spielzeitStore';

const COLLECTION = 'team_kader';

export type KaderPosition = 'TW' | 'Feld';

export interface KaderPlayer {
  id: string;
  n: string; // Rückennummer
  name: string;
  pos: KaderPosition;
  jahrgang?: string;
}

export interface TeamKader {
  teamName: string;
  players: KaderPlayer[];
  updatedAt: number;
  updatedBy?: string;
  updatedByName?: string;
}

// Firestore akzeptiert kein `undefined` – per JSON-Rundreise entfernen.
const clean = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

export function subscribeTeamKader(
  teamId: string,
  onData: (kader: TeamKader | null) => void,
  onError: (err: unknown) => void
): () => void {
  return onSnapshot(
    doc(db, COLLECTION, teamId),
    (snap) => onData(snap.exists() ? (snap.data() as TeamKader) : null),
    onError
  );
}

export async function loadTeamKader(teamId: string): Promise<TeamKader | null> {
  const snap = await getDoc(doc(db, COLLECTION, teamId));
  return snap.exists() ? (snap.data() as TeamKader) : null;
}

export async function saveTeamKader(teamId: string, kader: TeamKader): Promise<void> {
  await setDoc(doc(db, COLLECTION, teamId), clean(kader), { merge: true });
}

export function subscribeTeamGames(
  teamId: string,
  onData: (games: ArchivedGame[]) => void,
  onError: (err: unknown) => void
): () => void {
  const q = query(collection(db, COLLECTION, teamId, 'spiele'), orderBy('savedAt', 'desc'));
  return onSnapshot(
    q,
    (qs) => onData(qs.docs.map((d) => ({ ...(d.data() as Omit<ArchivedGame, 'id'>), id: d.id }))),
    onError
  );
}

export async function saveTeamGame(teamId: string, id: string, game: Omit<ArchivedGame, 'id'>): Promise<void> {
  await setDoc(doc(db, COLLECTION, teamId, 'spiele', id), clean(game));
}

export async function deleteTeamGame(teamId: string, id: string): Promise<void> {
  await deleteDoc(doc(db, COLLECTION, teamId, 'spiele', id));
}

/** Trainer einer Mannschaft festlegen (nur Superuser/Admins). */
export async function setTeamTrainers(teamId: string, trainerUids: string[]): Promise<void> {
  await updateDoc(doc(db, 'teams', teamId), { trainerUids: Array.from(new Set(trainerUids)) });
}

/** Kader-Freigaben eines Trainers festlegen (Nutzerverwaltung). Andere Trainer der Mannschaften bleiben unberührt. */
export async function setTrainerKaderTeams(teams: { id: string; trainerUids?: string[] }[], uid: string, teamIds: string[]): Promise<void> {
  const { add, remove } = kaderChanges(teams, uid, teamIds);
  const batch = writeBatch(db);
  add.forEach((id) => batch.update(doc(db, 'teams', id), { trainerUids: arrayUnion(uid) }));
  remove.forEach((id) => batch.update(doc(db, 'teams', id), { trainerUids: arrayRemove(uid) }));
  await batch.commit();
}

/** Mannschaften, die ein Nutzer sehen darf. */
export function teamsForUser<T extends { id: string; trainerUids?: string[] }>(teams: T[], uid: string | undefined, isStaff: boolean): T[] {
  if (isStaff) return teams;
  if (!uid) return [];
  return teams.filter((t) => Array.isArray(t.trainerUids) && t.trainerUids.includes(uid));
}

// --- Anwesenheit im Training: team_kader/{teamId}/anwesenheit/{sessionId} ---

export type AttendanceStatus = 'da' | 'entschuldigt' | 'fehlt';

// Früher gab es den Status „verletzt“. Aus Datenschutzgründen (Gesundheitsdaten)
// wird er nicht mehr erfasst; alte Einträge werden beim Lesen als „fehlt“ gezeigt
// und beim nächsten Speichern der Einheit überschrieben.
function normalizeAttendance(a: TeamAttendance): TeamAttendance {
  const status: Record<string, AttendanceStatus> = {};
  for (const [pid, st] of Object.entries(a.status || {})) {
    status[pid] = (st as string) === 'verletzt' ? 'fehlt' : st;
  }
  return { ...a, status };
}

export interface TeamAttendance {
  sessionId: string;
  date: string;
  title?: string;
  status: Record<string, AttendanceStatus>; // Spieler-ID -> Status
  updatedAt: number;
  updatedBy?: string;
  updatedByName?: string;
}

export function subscribeAttendance(
  teamId: string,
  sessionId: string,
  onData: (a: TeamAttendance | null) => void,
  onError: (err: unknown) => void
): () => void {
  return onSnapshot(
    doc(db, COLLECTION, teamId, 'anwesenheit', sessionId),
    (snap) => onData(snap.exists() ? normalizeAttendance(snap.data() as TeamAttendance) : null),
    onError
  );
}

export async function saveAttendance(teamId: string, a: TeamAttendance): Promise<void> {
  // ganzes Dokument schreiben, damit entfernte Einträge auch verschwinden
  await setDoc(doc(db, COLLECTION, teamId, 'anwesenheit', a.sessionId), clean(a));
}

export function subscribeTeamAttendance(
  teamId: string,
  onData: (list: TeamAttendance[]) => void,
  onError: (err: unknown) => void
): () => void {
  return onSnapshot(
    collection(db, COLLECTION, teamId, 'anwesenheit'),
    (qs) => onData(qs.docs.map((d) => normalizeAttendance(d.data() as TeamAttendance))),
    onError
  );
}

/** Mannschaft zu einem Mannschaftsnamen (Groß-/Kleinschreibung und Leerzeichen egal). */
export function findTeamByName<T extends { id: string; name?: string }>(teams: T[], name?: string): T | undefined {
  const key = (name || '').trim().toLowerCase();
  if (!key) return undefined;
  return teams.find((t) => (t.name || '').trim().toLowerCase() === key);
}
