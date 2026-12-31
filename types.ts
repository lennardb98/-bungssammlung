export interface ExerciseFrame {
  /** Nur bei hochgeladenen Bildern. Zeichnungen entstehen aus canvasState. */
  image?: string;
  imageCropped?: string;
  canvasState?: string;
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
  gamePhase?: string;
  principle: string | string[];
  methods: string;
  organization?: string;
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
  clubId?: string;
  /** Ausnahme von der Einstellung im Profil. Fehlt sie, gilt das Profil. */
  sharing?: ExerciseSharing;
  /** Wer die geteilte Übung sieht: „club“ alle im eigenen Verein, „global“ auch andere Vereine. Fehlt es, wird nicht geteilt. */
  scope?: 'private' | 'club' | 'global';
  /** Übungspaket für Abo-Kunden, vom Superuser vergeben. Fehlt es, ist die Übung nur intern. */
  level?: ExerciseLevel;
  /** Probe-Übung: sehen Kunden auch nach dem Ende ihres Abos, vom Superuser vergeben */
  teaser?: boolean;
}

export type ExerciseLevel = 'basis' | 'plus';

/** Mit wem ein Trainer Übungen teilt: mit niemandem, im eigenen Verein, mit allen Trainern */
export type ShareLevel = 'none' | 'club' | 'all';
export type ExerciseSharing = 'default' | ShareLevel;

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

export interface SessionReflection {
  positive?: string;
  improvement?: string;
  takeaway?: string;
}

export interface TrainingSession {
  id: string;
  title?: string;
  date: string;
  team?: string;
  password?: string;
  gamePhase?: string;
  notes: string;
  athleticNotes?: string;
  goalkeeperNotes?: string;
  categoryDurations?: CategoryDurations;
  /** Rückblick des Trainers nach dem Training, getrennt von den geplanten Notizen */
  reflection?: SessionReflection;
  exerciseIds: (string | string[])[];
  exerciseNotes?: Record<string, string>;
  exerciseDurations?: Record<string, number>;
  exerciseSelectedFrames?: Record<string, number | 'all'>;
  exerciseCategories?: Record<string, string>;
  exerciseSketches?: Record<string, string>;
  exerciseCanvasStates?: Record<string, string>;
  exerciseCoaching?: Record<string, string>;
  exerciseProcedure?: Record<string, string>;
  createdBy?: string;
  createdAt: number;
  lastEditedBy?: string;
  lastEditedByName?: string;
  updatedAt?: number;
  // Wochendramaturgie-Felder (Synchronisation mit Periodisierungsplan)
  type?: "training" | "match" | "rest" | "other" | string;
  weeklyGoal?: string;
  dayFunction?: string;
  learningGoal?: string;
  principle?: string;
  methodology?: string;
  individualization?: string;
  specialistInput?: string;
  intensity?: "Low" | "Medium" | "High" | "Recovery" | string;
  cognitiveLoad?: string;
  videoInput?: string;
  coachTeam?: string;
  athletics?: string;
  goalkeeper?: string;
  playerCount?: string | number;
  pitch?: string;
  /** Beginn als „18:00“, für die Uhrzeiten in der Zeitleiste */
  startTime?: string;
  durationMinutes?: number | string;
  periodizationLink?: {
    planId: string;
    weekId: string;
    dayId?: string;
    weekNumber: number;
    dayName?: string;
    calendarWeek?: string;
    weeklyGoal?: string;
  };
}

export interface Team {
  id: string;
  name: string;
  password?: string;
  createdAt: number;
  clubId?: string;
  trainerUids?: string[]; // Trainer mit Zugriff auf Kader & Spielzeit-Archiv der Mannschaft
}

export type UserRole = 'superuser' | 'admin' | 'vereinsadmin' | 'cheftrainer' | 'trainer' | 'standard_abo' | 'neuanmeldung';

export interface RoleDefaultPermissions {
  role: UserRole;
  canSeeAllExercises: boolean;
  canSeeAllSessions: boolean;
  canSeeAllPeriodizations: boolean;
  visibleExerciseCreators?: string[];
  visibleSessionCreators?: string[];
  visibleSessionTeams?: string[];
  visiblePeriodizationCreators?: string[];
  visiblePeriodizationTeams?: string[];
  updatedAt?: number;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  team?: string;
  assignedTeams?: string[];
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
  /** Tag des letzten Trainings (YYYY-MM-DD), zu dem das Feedback-Fenster schon gezeigt wurde. */
  feedbackPromptedUntil?: string;
  /** Verein, festgelegt in der Nutzerverwaltung. `verein` ist nur der selbst eingetragene Text. */
  clubId?: string;
  /** Mit wem die eigenen Übungen geteilt werden. Fehlt es, mit niemandem. */
  shareExercises?: ShareLevel;
  /** Gebuchtes Abo, vergeben in der Nutzerverwaltung. Fehlt es: Verein ohne Abo, alles wie bisher. */
  plan?: 'planung' | 'komplett';
  /** Übungspaket im Abo „Planung“. „Komplett“ enthält immer beide. */
  exercisePackage?: ExerciseLevel;
  /** Ende des Abos in Millisekunden. Fehlt es, läuft das Abo unbegrenzt. */
  planEndsAt?: number;
  /** Wunsch des Kunden von der Seite „Mein Abo“ */
  planRequest?: 'komplett' | 'plus' | 'verlaengern' | '';
}

export interface Club {
  id: string;
  name: string;
}

export interface ClubSetting {
  id: string;
  verein: string;
  backgroundImage?: string;
  overlayOpacity?: number; // 0 to 1, default e.g. 0.35
  logoUrl?: string;
  themeColor?: string;
  updatedBy?: string;
  updatedAt: number;
}

export interface Invitation {
  id: string;
  email: string;
  role: UserRole;
  invitedBy: string;
  createdAt: number;
  status: 'pending' | 'accepted';
  clubId?: string;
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
  dailyGoal?: string;
  gamePhase?: string;
  principle?: string;
  methodology?: string;
  individualization?: string;
  intensity: "Low" | "Medium" | "High" | "Recovery";
  notes?: string;
  date?: string;
  sessionIds?: string[];
  // Einheit (sessions/{id}), der dieser Tag gehört. Ist sie gesetzt, ist die Einheit die einzige
  // Quelle für die Tagesinhalte; die Felder hier sind nur eine Kopie (z. B. für Teilen-Links).
  unitId?: string;
  // NLZ Wochenplan extensions for daily dramaturgy
  dayFunction?: string; // e.g. "Individualisieren / Aktivieren", "Entwickeln", "Vertiefen / Belasten", "Stabilisieren / Vorbereiten"
  mdType?: string; // e.g. "MD-3", "MD-2", "MD-1", "MD", "MD+1"
  cognitiveLoad?: "Low" | "Medium" | "High" | "Niedrig" | "Mittel" | "Hoch" | "Sehr hoch" | string;
  videoInput?: string; // e.g. "Clip-Impuls (5 Min.)", "Video-Input (10 Min.)"
  specialistInput?: string; // e.g. "TW: Technik-Block (20 Min.), Athletik: Schnelligkeit"
  specialistCoach?: string; // e.g. "Athletik", "Torwart", "Reha / Physio"
  coachTeam?: string; // Trainerteam e.g. "Cheftrainer, Co-Trainer"
  athletics?: string; // Athletik e.g. "15 Min. Schnelligkeit"
  goalkeeper?: string; // Torwart e.g. "TW-Trainer 20 Min."
  playerCount?: string | number; // Spieleranzahl e.g. "18 + 2 TW"
  pitch?: string; // Platz e.g. "Platz 1 (Rasen)"
  durationMinutes?: number | string; // e.g. 90
}

export interface NLZIndividualInsight {
  id: string;
  playerOrGroup: string;
  observation: string;
  need: string;
  consequence: string;
}

export interface NLZIndividualDevelopment {
  id: string;
  playerOrGroup: string;
  target: string;
  measure: string;
  responsible: string;
  timing: string;
}

export interface NLZSpecialistCoach {
  id: string;
  role: string;
  weeklyGoal: string;
  teamGoalReference: string;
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

  // NLZ Trainingswochenplan Structured Cockpit Metadata
  calendarWeek?: number | string;
  dateRange?: string; // e.g. "24.08. - 30.08.2026"
  headCoach?: string;
  motto?: string; // e.g. "WIR ENTWICKELN PERSÖNLICHKEITEN UND SPIELER."
  clubName?: string; // e.g. "NLZ EMSLAND / SV MEPPEN"

  // Sektion A: Erkenntnisse aus dem zurückliegenden Matchday
  matchdayReview?: {
    lastMatch?: string;
    teamConfirmed?: string;
    teamNeedsImprovement?: string;
    teamActions?: string;
    individualInsights?: NLZIndividualInsight[];
  };

  // Sektion B: Wochenziel (beobachtbares Verhalten & Verankerung)
  weeklyGoalDetails?: {
    goalDescription?: string;
    gamePhase?: string;
    subPhase?: string;
    principles?: string[];
    reasons?: string[];
    customReason?: string;
  };

  // Sektion C: Individualisierung (Wen fördern wir wie?)
  individualDevelopment?: NLZIndividualDevelopment[];

  // Sektion D: Beitrag der Spezialtrainer zur Trainingswoche
  specialistCoaches?: NLZSpecialistCoach[];

  // Sektion F: Transfer zum nächsten Matchday
  nextMatchdayTransfer?: {
    nextMatch?: string;
    matchdayDate?: string;
    transferGoal?: string;
    opponentDemands?: string;
  };

  // Sektion G: Exemplarische Spielform zum Wochenziel
  exemplaryExercise?: {
    exerciseId?: string;
    title?: string;
    goal?: string;
    organization?: string;
    pitchDimensions?: string;
    coachingPoints?: string;
    successCriteria?: string;
    notes?: string;
    imageUrl?: string;
  };

  // Sektion H: Evaluation nach dem Matchday
  matchdayEvaluation?: {
    developedSuccesses?: string;
    matchdayRecognition?: string;
    openTopics?: string;
    notes?: string;
  };
}

export interface CustomWeeklyTemplate {
  id: string;
  name: string;
  description?: string;
  days: WeeklyTrainingDay[];
  createdAt?: number;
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
  customWeeklyTemplates?: CustomWeeklyTemplate[];
  createdAt: number;
  createdBy?: string;
  lastEditedBy?: string;
  lastEditedByName?: string;
  updatedAt?: number;
}

export interface MeetingPhase {
  goal: string;
  method: string;
  notes: string;
  durationMinutes?: number;
}

export interface MatchdayTimelineItem {
  id: string;
  time: string;
  title: string;
  location?: string;
  notes?: string;
}

export interface MatchdayMeetingPlan {
  id: string;
  team: string;
  matchDate: string;
  opponent: string;
  isHomeMatch: boolean;
  meetingDuration?: number;
  meetingStartTime?: string;
  matchKickoffTime?: string;
  location?: string;
  weatherOrPitch?: string;
  
  // Die drei Phasen der Kabinenbesprechung:
  introduction: MeetingPhase;
  mainPart: MeetingPhase;
  conclusion: MeetingPhase;

  // Verknüpfung mit Trainingswoche / Periodisierung:
  linkedPeriodizationPlanId?: string;
  linkedWeeklyTopic?: string;
  linkedPrinciples?: string[];

  // Ablauf-Timeline:
  timeline: MatchdayTimelineItem[];

  createdBy?: string;
  createdAt: number;
  updatedAt?: number;
}

