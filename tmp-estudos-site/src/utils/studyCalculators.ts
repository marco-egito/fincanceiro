import { DEFAULT_REVIEW_INTERVALS, ReadingItem, StudySession } from '../types/study';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const formatMinutes = (minutes: number) => {
  const safeMinutes = Number.isFinite(minutes) ? Math.max(0, Math.round(minutes)) : 0;
  const hours = Math.floor(safeMinutes / 60);
  const remainingMinutes = safeMinutes % 60;

  if (hours === 0) return `${remainingMinutes}min`;
  if (remainingMinutes === 0) return `${hours}h`;
  return `${hours}h ${remainingMinutes}min`;
};

export const formatDateBR = (value?: string) => {
  if (!value) return '-';
  return new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR');
};

export const calculateAccuracyRate = (exercisesResolved: number, correctAnswers: number) => {
  if (exercisesResolved <= 0) return 0;
  return Math.max(0, Math.min(1, correctAnswers / exercisesResolved));
};

export const generateReviewDates = (sessionDate: string, intervals: readonly number[] = DEFAULT_REVIEW_INTERVALS) => {
  const baseDate = new Date(`${sessionDate}T12:00:00`);

  return intervals.map((interval) => {
    const nextDate = new Date(baseDate);
    nextDate.setDate(nextDate.getDate() + interval);
    return nextDate.toISOString().slice(0, 10);
  });
};

export const calculateStudyDays = (startDate: string, endDate: string) => {
  const start = new Date(`${startDate}T12:00:00`);
  const end = new Date(`${endDate}T12:00:00`);
  return Math.max(0, Math.floor((end.getTime() - start.getTime()) / MS_PER_DAY));
};

export const calculateReadingProgress = (item: ReadingItem, referenceDate = new Date()) => {
  const totalPages = Math.max(item.paginaFinal - item.paginaInicial + 1, 0);
  const remainingPages = Math.max(0, item.paginaFinal - item.paginaAtual + 1);
  const pagesRead = Math.max(0, totalPages - remainingPages);
  const progressPercent = totalPages === 0 ? 0 : Math.max(0, Math.min(1, pagesRead / totalPages));

  let pagesPerDayNeeded = 0;
  if (item.prazo) {
    const dueDate = new Date(`${item.prazo}T12:00:00`);
    const diffDays = Math.ceil((dueDate.getTime() - referenceDate.getTime()) / MS_PER_DAY);
    pagesPerDayNeeded = diffDays > 0 ? Math.ceil(remainingPages / diffDays) : remainingPages;
  }

  return {
    totalPages,
    remainingPages,
    pagesRead,
    progressPercent,
    pagesPerDayNeeded,
  };
};

export const normalizeIntervals = (value: string) =>
  value
    .split(',')
    .map((item) => Number(item.trim()))
    .filter((item, index, array) => Number.isFinite(item) && item > 0 && array.indexOf(item) === index)
    .sort((a, b) => a - b);

export const filterSessionsByPeriod = (
  sessions: StudySession[],
  year: string,
  month: string
) =>
  sessions.filter((session) => {
    const [sessionYear, sessionMonth] = session.dataSessao.split('-');
    if (sessionYear !== year) return false;
    if (month === 'all') return true;
    return sessionMonth === month;
  });
