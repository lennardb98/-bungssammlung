import { Exercise } from '../types';

const STORAGE_KEY = 'exercises_db';

export const getExercises = (): Exercise[] => {
  const data = localStorage.getItem(STORAGE_KEY);
  return data ? JSON.parse(data) : [];
};

export const saveExercise = (exercise: Omit<Exercise, 'id' | 'createdAt'>): Exercise => {
  const exercises = getExercises();
  const newExercise: Exercise = {
    ...exercise,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
  };
  exercises.push(newExercise);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(exercises));
  return newExercise;
};

export const deleteExercise = (id: string) => {
  const exercises = getExercises().filter(e => e.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(exercises));
};
