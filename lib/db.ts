import { collection, addDoc, deleteDoc, doc, onSnapshot, query, orderBy, getDocs, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { Exercise, TrainingSession, Team } from '../types';

const COLLECTION_NAME = 'exercises';
const SESSIONS_COLLECTION = 'sessions';
const TEAMS_COLLECTION = 'teams';

export const subscribeToTeams = (callback: (teams: Team[]) => void) => {
  const q = query(collection(db, TEAMS_COLLECTION), orderBy('createdAt', 'desc'));
  return onSnapshot(q, (snapshot) => {
    const teams: Team[] = [];
    snapshot.forEach((doc) => {
      teams.push({ id: doc.id, ...doc.data() } as Team);
    });
    callback(teams);
  }, (error) => {
    console.error("Error fetching teams:", error);
  });
};

export const saveTeam = async (team: Omit<Team, 'id' | 'createdAt'>): Promise<string> => {
  const docRef = await addDoc(collection(db, TEAMS_COLLECTION), {
    ...team,
    createdAt: Date.now(),
  });
  return docRef.id;
};

export const subscribeToExercises = (callback: (exercises: Exercise[]) => void) => {
  const q = query(collection(db, COLLECTION_NAME), orderBy('createdAt', 'desc'));
  return onSnapshot(q, (snapshot) => {
    const exercises: Exercise[] = [];
    snapshot.forEach((doc) => {
      exercises.push({ id: doc.id, ...doc.data() } as Exercise);
    });
    callback(exercises);
  }, (error) => {
    console.error("Error fetching exercises:", error);
  });
};

export const getExercisesAsync = async (): Promise<Exercise[]> => {
  const q = query(collection(db, COLLECTION_NAME), orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);
  const exercises: Exercise[] = [];
  snapshot.forEach((doc) => {
    exercises.push({ id: doc.id, ...doc.data() } as Exercise);
  });
  return exercises;
};

export const saveExercise = async (exercise: Omit<Exercise, 'id' | 'createdAt'>): Promise<string> => {
  const docRef = await addDoc(collection(db, COLLECTION_NAME), {
    ...exercise,
    createdAt: Date.now(),
  });
  return docRef.id;
};

export const deleteExercise = async (id: string): Promise<void> => {
  await deleteDoc(doc(db, COLLECTION_NAME, id));
};

export const updateExercise = async (id: string, exercise: Partial<Omit<Exercise, 'id' | 'createdAt'>>): Promise<void> => {
  await updateDoc(doc(db, COLLECTION_NAME, id), exercise);
};

export const subscribeToSessions = (callback: (sessions: TrainingSession[]) => void) => {
  const q = query(collection(db, SESSIONS_COLLECTION), orderBy('createdAt', 'desc'));
  return onSnapshot(q, (snapshot) => {
    const sessions: TrainingSession[] = [];
    snapshot.forEach((doc) => {
      sessions.push({ id: doc.id, ...doc.data() } as TrainingSession);
    });
    callback(sessions);
  }, (error) => {
    console.error("Error fetching sessions:", error);
  });
};

export const saveSession = async (session: Omit<TrainingSession, 'id' | 'createdAt'>): Promise<string> => {
  const docRef = await addDoc(collection(db, SESSIONS_COLLECTION), {
    ...session,
    createdAt: Date.now(),
  });
  return docRef.id;
};

export const updateSession = async (id: string, session: Partial<Omit<TrainingSession, 'id' | 'createdAt'>>): Promise<void> => {
  await updateDoc(doc(db, SESSIONS_COLLECTION, id), session);
};

export const deleteSession = async (id: string): Promise<void> => {
  await deleteDoc(doc(db, SESSIONS_COLLECTION, id));
};
