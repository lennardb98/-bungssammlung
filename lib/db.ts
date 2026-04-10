import { collection, addDoc, deleteDoc, doc, onSnapshot, query, orderBy, getDocs, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { Exercise, TrainingSession, Team } from '../types';

const COLLECTION_NAME = 'exercises';
const SESSIONS_COLLECTION = 'sessions';
const TEAMS_COLLECTION = 'teams';

export const subscribeToTeams = (callback: (teams: Team[]) => void) => {
  try {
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
  } catch (error) {
    console.error("Firebase error in subscribeToTeams:", error);
    return () => {};
  }
};

export const saveTeam = async (team: Omit<Team, 'id' | 'createdAt'>): Promise<string> => {
  const docRef = await addDoc(collection(db, TEAMS_COLLECTION), {
    ...team,
    createdAt: Date.now(),
  });
  return docRef.id;
};

export const subscribeToExercises = (callback: (exercises: Exercise[]) => void) => {
  try {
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
  } catch (error) {
    console.error("Firebase error in subscribeToExercises:", error);
    return () => {};
  }
};

export const getExercisesAsync = async (): Promise<Exercise[]> => {
  try {
    const q = query(collection(db, COLLECTION_NAME), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    const exercises: Exercise[] = [];
    snapshot.forEach((doc) => {
      exercises.push({ id: doc.id, ...doc.data() } as Exercise);
    });
    return exercises;
  } catch (error) {
    console.error("Firebase error in getExercisesAsync:", error);
    return [];
  }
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
  try {
    const q = query(collection(db, SESSIONS_COLLECTION), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snapshot) => {
      const sessions: TrainingSession[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        let exerciseIds = data.exerciseIds || [];
        if (typeof exerciseIds === 'string') {
          try {
            const parsed = JSON.parse(exerciseIds);
            // If it was double-stringified, parse again or wrap in array
            if (typeof parsed === 'string') {
              try {
                exerciseIds = JSON.parse(parsed);
              } catch (e) {
                exerciseIds = [];
              }
            } else {
              exerciseIds = parsed;
            }
          } catch (e) {
            exerciseIds = [];
          }
        }
        if (!Array.isArray(exerciseIds)) {
          exerciseIds = [];
        }
        sessions.push({ id: doc.id, ...data, exerciseIds } as TrainingSession);
      });
      callback(sessions);
    }, (error) => {
      console.error("Error fetching sessions:", error);
    });
  } catch (error) {
    console.error("Firebase error in subscribeToSessions:", error);
    return () => {};
  }
};

export const saveSession = async (session: Omit<TrainingSession, 'id' | 'createdAt'>): Promise<string> => {
  const dataToSave = {
    ...session,
    exerciseIds: JSON.stringify(session.exerciseIds),
    createdAt: Date.now(),
  };
  const docRef = await addDoc(collection(db, SESSIONS_COLLECTION), dataToSave);
  return docRef.id;
};

export const updateSession = async (id: string, session: Partial<Omit<TrainingSession, 'id' | 'createdAt'>>): Promise<void> => {
  const dataToUpdate: any = { ...session };
  if (session.exerciseIds) {
    dataToUpdate.exerciseIds = JSON.stringify(session.exerciseIds);
  }
  await updateDoc(doc(db, SESSIONS_COLLECTION, id), dataToUpdate);
};

export const deleteSession = async (id: string): Promise<void> => {
  await deleteDoc(doc(db, SESSIONS_COLLECTION, id));
};
