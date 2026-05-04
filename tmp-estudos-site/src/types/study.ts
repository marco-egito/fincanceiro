export type FirestoreTimestamp = any;

export const DEFAULT_REVIEW_INTERVALS = [7, 15, 20, 25, 30, 90, 120, 150, 180] as const;

export type StudySubjectType = 'curso' | 'materia' | 'trilha' | 'outro';
export type StudyStatus = 'em_andamento' | 'concluido' | 'pausado' | 'cancelado';
export type ReadingStatus = 'em_andamento' | 'concluido' | 'pausado';
export type StudyRecordSource = 'manual' | 'importacao_planilha';

export interface StudySubject {
  id?: string;
  userId: string;
  nome: string;
  tipo: StudySubjectType;
  provedor?: string;
  localLabel?: string;
  localUrl?: string;
  ativo: boolean;
  createdAt?: FirestoreTimestamp;
  updatedAt?: FirestoreTimestamp;
}

export interface StudyPlan {
  id?: string;
  userId: string;
  subjectId: string;
  dataInicio: string;
  dataFim: string;
  status: StudyStatus;
  observacoes?: string;
  createdAt?: FirestoreTimestamp;
  updatedAt?: FirestoreTimestamp;
}

export interface StudySession {
  id?: string;
  userId: string;
  subjectId: string;
  dataSessao: string;
  horaInicio?: string;
  duracaoMinutos: number;
  observacoes?: string;
  exerciciosResolvidos: number;
  acertos: number;
  datasRevisao: string[];
  source: StudyRecordSource;
  createdAt?: FirestoreTimestamp;
  updatedAt?: FirestoreTimestamp;
}

export interface ReadingItem {
  id?: string;
  userId: string;
  titulo: string;
  autor?: string;
  paginaInicial: number;
  paginaFinal: number;
  paginaAtual: number;
  dataInicio?: string;
  prazo?: string;
  metaDiariaPaginas?: number;
  observacoes?: string;
  status: ReadingStatus;
  createdAt?: FirestoreTimestamp;
  updatedAt?: FirestoreTimestamp;
}

export interface StudySettings {
  uid: string;
  reviewIntervalsDays: number[];
  defaultStudyGoalMinutes: number;
  defaultReadingGoalPages: number;
  weekStartsOn: 0 | 1;
  updatedAt?: FirestoreTimestamp;
}
