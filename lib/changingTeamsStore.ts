/**
 * Changing-Teams: Turnierstand und Spieler-Vorlagen pro Trainer in Firestore.
 *
 * Ein Dokument pro Nutzer: changing_teams/{uid}
 *   - tournament: aktueller Turnierstand (Spieler, Runde, Einstellungen, laufende Runde)
 *   - templates:  eigene Spielerlisten-Vorlagen
 *   - updatedAt:  Zeitstempel (ms) für den Abgleich mit dem lokalen Stand
 *
 * Benötigt in den Firestore-Regeln:
 *   match /changing_teams/{userId} { allow read, write: if request.auth != null && request.auth.uid == userId; }
 */
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';

const COLLECTION = 'changing_teams';

export interface ChangingTeamsTemplate {
  id: string;
  name: string;
  players: { name: string; isGK: boolean }[];
}

export interface ChangingTeamsRemoteData {
  tournament?: any;
  tournamentUpdatedAt?: number;
  templates?: ChangingTeamsTemplate[];
}

// Firestore akzeptiert kein `undefined` – per JSON-Rundreise entfernen.
const clean = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

export async function loadChangingTeamsData(uid: string): Promise<ChangingTeamsRemoteData | null> {
  const snap = await getDoc(doc(db, COLLECTION, uid));
  return snap.exists() ? (snap.data() as ChangingTeamsRemoteData) : null;
}

export async function saveChangingTeamsTournament(uid: string, tournament: any, updatedAt: number): Promise<void> {
  await setDoc(
    doc(db, COLLECTION, uid),
    { tournament: clean(tournament), tournamentUpdatedAt: updatedAt },
    { merge: true }
  );
}

export async function saveChangingTeamsTemplates(uid: string, templates: ChangingTeamsTemplate[]): Promise<void> {
  await setDoc(doc(db, COLLECTION, uid), { templates: clean(templates) }, { merge: true });
}
