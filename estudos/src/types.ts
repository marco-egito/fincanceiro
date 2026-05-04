export const DEFAULT_REVIEW_INTERVALS = [7, 15, 20, 25, 30, 90, 120, 150, 180] as const;

export type StudySubjectType = 'curso' | 'materia' | 'leitura' | 'outro';

export type StudyStatus = 'em_andamento' | 'concluido' | 'pausado' | 'cancelado';

export type ReadingStatus = 'em_andamento' | 'concluido' | 'pausado';

export type RecordSource = 'manual' | 'importacao_planilha';

export interface StudySubject {
  id: string;
  name: string;
  type: StudySubjectType;
  provider?: string;
  locationLabel?: string;
  locationUrl?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudyPlan {
  id: string;
  subjectId: string;
  startDate: string;
  endDate: string;
  status: StudyStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudySession {
  id: string;
  subjectId: string;
  sessionDate: string;
  startTime?: string;
  durationMinutes: number;
  notes?: string;
  exercisesResolved: number;
  correctAnswers: number;
  reviewDates: string[];
  source: RecordSource;
  createdAt: string;
  updatedAt: string;
}

export interface ReadingItem {
  id: string;
  title: string;
  author?: string;
  startPage: number;
  endPage: number;
  currentPage: number;
  startDate?: string;
  dueDate?: string;
  dailyGoalPages?: number;
  notes?: string;
  status: ReadingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StudySettings {
  reviewIntervalsDays: number[];
  defaultStudyGoalMinutes?: number;
  defaultReadingGoalPages?: number;
  weekStartsOn?: 0 | 1;
  updatedAt: string;
}

export interface ReadingMetrics {
  totalPages: number;
  remainingPages: number;
  progressPercent: number;
  pagesPerDayNeeded: number;
}

export interface StudyTotals {
  dailyMinutes: number;
  weeklyMinutes: number;
  totalMinutes: number;
  exercisesResolved: number;
  correctAnswers: number;
  accuracyRate: number;
}
