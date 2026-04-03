import { collection, addDoc, deleteDoc, doc, onSnapshot, query, orderBy, getDocs } from 'firebase/firestore';
import { db } from './firebase';
import { Exercise } from '../types';

const COLLECTION_NAME = 'exercises';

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
