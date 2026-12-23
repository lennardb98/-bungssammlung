/**
 * Spielzeit-Tracker: Kader und Spiel-Archiv pro Trainer in Firestore.
 *
 *   spielzeit/{uid}                – Kader { players, size, at }
 *   spielzeit/{uid}/spiele/{id}    – gespeicherte Spiele
 *
 * Benötigt in den Firestore-Regeln:
 *   match /spielzeit/{userId} { allow read, write: if request.auth != null && request.auth.uid == userId; }
 *   match /spielzeit/{userId}/spiele/{gameId} { allow read, write: if request.auth != null && request.auth.uid == userId; }
 */
import { collection, deleteDoc, doc, getDoc, onSnapshot, orderBy, query, setDoc } from 'firebase/firestore';
import { db } from './firebase';

const COLLECTION = 'spielzeit';

export interface SpielzeitPlayer {
  id: string;
  n: string;
  name: string;
  start: boolean;
}

export interface SpielzeitKader {
  players: SpielzeitPlayer[];
  size: number;
  at: number;
}

export interface ArchivedGame {
  id: string;
  date: string;
  opp: string;
  dur: number;
  size: number;
  savedAt: number;
  players: { id: string; n: string; name: string; ms: number; start: boolean; ins: number; outs: number }[];
  log: { t: number; in: string; out: string }[];
}

// Firestore akzeptiert kein `undefined` – per JSON-Rundreise entfernen.
const clean = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

export async function loadKader(uid: string): Promise<SpielzeitKader | null> {
  const snap = await getDoc(doc(db, COLLECTION, uid));
  return snap.exists() ? (snap.data() as SpielzeitKader) : null;
}

export async function saveKader(uid: string, kader: SpielzeitKader): Promise<void> {
  await setDoc(doc(db, COLLECTION, uid), clean(kader), { merge: true });
}

export function subscribeGames(
  uid: string,
  onData: (games: ArchivedGame[]) => void,
  onError: (err: unknown) => void
): () => void {
  const q = query(collection(db, COLLECTION, uid, 'spiele'), orderBy('savedAt', 'desc'));
  return onSnapshot(
    q,
    (qs) => onData(qs.docs.map((d) => ({ ...(d.data() as Omit<ArchivedGame, 'id'>), id: d.id }))),
    onError
  );
}

export async function saveGame(uid: string, id: string, game: Omit<ArchivedGame, 'id'>): Promise<void> {
  await setDoc(doc(db, COLLECTION, uid, 'spiele', id), clean(game));
}

export async function deleteGame(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(db, COLLECTION, uid, 'spiele', id));
}
