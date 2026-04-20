export interface ExerciseFrame {
  image: string;
  imageCropped?: string;
  canvasState: string;
}

export interface Exercise {
  id: string;
  name: string;
  trainer?: string;
  trainerId?: string;
  createdBy?: string;
  goal: string | string[];
  type: string;
  players: string;
  phase: string;
  principle: string | string[];
  methods: string;
  procedure: string;
  variations?: string;
  coaching: string;
  image: string;
  imageCropped?: string;
  canvasState?: string;
  frames?: ExerciseFrame[];
  createdAt: number;
  isHidden?: boolean;
}

export interface TrainingSession {
  id: string;
  title: string;
  date: string;
  team?: string;
  notes: string;
  exerciseIds: (string | string[])[];
  exerciseNotes?: Record<string, string>;
  exerciseDurations?: Record<string, number>;
  createdBy?: string;
  createdAt: number;
}

export interface Team {
  id: string;
  name: string;
  password?: string;
  createdAt: number;
}

export type UserRole = 'superuser' | 'admin' | 'trainer';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  visibleTrainers?: string[];
  canSeeAllExercises?: boolean;
  canSeeAllSessions?: boolean;
  createdAt: number;
}

export interface Invitation {
  id: string;
  email: string;
  role: UserRole;
  invitedBy: string;
  createdAt: number;
  status: 'pending' | 'accepted';
}
