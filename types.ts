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
  ratings?: ExerciseRating[];
}

export interface ExerciseRating {
  id: string;
  userId: string;
  userName: string;
  rating: number; // 1 to 5
  text?: string;
  createdAt: number;
}

export interface CategoryDurations {
  aufwaermen?: number;
  athletik?: number;
  spielen?: number;
  ueben?: number;
}

export interface TrainingSession {
  id: string;
  title: string;
  date: string;
  team?: string;
  notes: string;
  athleticNotes?: string;
  goalkeeperNotes?: string;
  categoryDurations?: CategoryDurations;
  exerciseIds: (string | string[])[];
  exerciseNotes?: Record<string, string>;
  exerciseDurations?: Record<string, number>;
  exerciseSelectedFrames?: Record<string, number | 'all'>;
  exerciseCategories?: Record<string, string>;
  exerciseSketches?: Record<string, string>;
  exerciseCanvasStates?: Record<string, string>;
  createdBy?: string;
  createdAt: number;
}

export interface Team {
  id: string;
  name: string;
  password?: string;
  createdAt: number;
}

export type UserRole = 'superuser' | 'admin' | 'cheftrainer' | 'trainer' | 'neuanmeldung';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  visibleTrainers?: string[];
  visibleExerciseCreators?: string[];
  visibleSessionCreators?: string[];
  visibleSessionTeams?: string[];
  canSeeAllExercises?: boolean;
  canSeeAllSessions?: boolean;
  canSeeAllPeriodizations?: boolean;
  visiblePeriodizationCreators?: string[];
  visiblePeriodizationTeams?: string[];
  createdAt: number;
  license?: string;
  phone?: string;
  specialization?: string;
  notes?: string;
  verein?: string;
  lastLogin?: number;
}

export interface Invitation {
  id: string;
  email: string;
  role: UserRole;
  invitedBy: string;
  createdAt: number;
  status: 'pending' | 'accepted';
}

export interface MacroPhase {
  id: string;
  name: string;
  tacticalTheme: string;
  startWeek: number; // 1-based index
  endWeek: number; // 1-based index
  goals: string;
  color: string;
}

export interface WeeklyTrainingDay {
  id: string;
  dayName: string;
  type: "training" | "match" | "rest" | "other";
  focus: string;
  learningGoal?: string;
  gamePhase?: string;
  principle?: string;
  methodology?: string;
  individualization?: string;
  intensity: "Low" | "Medium" | "High" | "Recovery";
  notes?: string;
  date?: string;
  sessionIds?: string[];
}

export interface MesoWeek {
  id: string;
  weekNumber: number;
  phaseId: string;
  tacticalFocus: string;
  technicalFocus: string;
  learningGoal?: string;
  gamePhase?: string;
  principle?: string;
  methodology?: string;
  individualization?: string;
  physicalLoad: "Low" | "Medium" | "High";
  notes: string;
  exerciseIds: string[];
  sessionIds: string[];
  trainingDays?: WeeklyTrainingDay[];
}

export interface PeriodizationPlan {
  id: string;
  title: string;
  team: string;
  startDate: string;
  endDate: string;
  description: string;
  phases: MacroPhase[];
  weeks: MesoWeek[];
  defaultWeeklyTemplate?: WeeklyTrainingDay[];
  createdAt: number;
  createdBy?: string;
  updatedAt?: number;
}

