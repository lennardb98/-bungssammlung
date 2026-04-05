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
  coaching: string;
  image: string;
  createdAt: number;
}

export interface TrainingSession {
  id: string;
  title: string;
  date: string;
  notes: string;
  exerciseIds: string[];
  createdAt: number;
}
