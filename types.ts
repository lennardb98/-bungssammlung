export interface ExerciseFrame {
  image: string;
  imageCropped?: string;
  canvasState: string;
}

export interface Exercise {
  id: string;
  name: string;
  trainer?: string;
  goal: string;
  type: string;
  players: string;
  phase: string;
  principle: string;
  methods: string;
  procedure: string;
  variations?: string;
  coaching: string;
  image: string;
  imageCropped?: string;
  canvasState?: string;
  frames?: ExerciseFrame[];
  createdAt: number;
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
  createdAt: number;
}

export interface Team {
  id: string;
  name: string;
  password?: string;
  createdAt: number;
}
